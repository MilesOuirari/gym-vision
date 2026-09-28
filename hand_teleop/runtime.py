import hashlib
import importlib.metadata
import time
from pathlib import Path
import numpy as np
from .geometry import JOINT_NAMES
from .recording import Recorder, Replay, clean
from .simulation import HandSimulation
from .tracking import SyntheticSource, TrackingWorker, HandEstimator, BimanualEstimator, BimanualSyntheticSource
from .object_tracking import CubeTracker

ROOT = Path(__file__).resolve().parents[1]


class Runtime:
    def __init__(self,args):
        self.args = args
        if getattr(args,'backend','floating') in ('g1','brainco','myo'):
            if args.backend=='myo':
                from .myo import MyoBimanualSimulation
                if args.hand!='Both':
                    raise ValueError('The MyoSim prototype currently uses both anatomical arms; select --hand Both')
                self.sim=MyoBimanualSimulation(args.scale,getattr(args,'tracking_mode','hands'),getattr(args,'motion_profile','imitation'))
            else:
                from .g1 import G1Simulation
                if args.hand=='Both':
                    from .bimanual import BimanualSimulation
                    self.sim=BimanualSimulation(args.scale,getattr(args,'g1_model',None),getattr(args,'robot_hand','inspire'),getattr(args,'tracking_mode','hands'),getattr(args,'motion_profile','imitation'))
                else:
                    arm_type=G1Simulation
                    if args.backend=='brainco':
                        from .brainco import BrainCoSimulation
                        arm_type=BrainCoSimulation
                    self.sim = arm_type(args.hand,args.scale,getattr(args,'g1_model',None),getattr(args,'robot_hand','inspire'),getattr(args,'tracking_mode','full-arm'),getattr(args,'motion_profile','imitation'))
        else:
            self.sim = HandSimulation(args.hand,args.scale)
        self.camera = self.worker = self.ros = None
        self.segmentation_gate = None
        if hasattr(self.sim,'arms'):
            self.sim.auto_calibrate=args.auto_calibrate
        self.recorder = self.replay = None
        self.teaching=False
        self.last_teaching_session=None
        self.skill=self.execution=None
        self.skill_path=None
        self.execution_completed=False
        self.sample = {"valid":False,"reason":"waiting for measurement","side":args.hand,"objects":[]}
        self.frame = None
        self.cube_tracker = CubeTracker()
        self.follow = args.follow
        self.control_mode='mirror' if self.follow else 'learned'
        self.tracking = True
        self.last, self.started = time.monotonic(),time.monotonic()
        self.last_publish = 0
        self.last_record = 0
        self.next_record = self.next_publish = time.monotonic()
        self.accumulator, self.sim_elapsed = 0.,0.
        self.count, self.valid_count, self.ticks, self.render_count = 0,0,0,0
        self.arm_count=self.palm_count=0
        self.hand_counts={'Left':0,'Right':0}
        self.finger_counts={'Left':0,'Right':0}
        self.both_hand_count=0
        self.detected_both_count=self.assigned_both_count=0
        self.processing, self.latencies = [],[]
        self.status = "Show the whole arm and hand; first valid pose calibrates live mirroring" if self.follow else "Frame shoulder, elbow, wrist and hand; press T to teach"
        if getattr(args,'tracking_mode',None)=='hands':
            self.status='Show both hands; each visible palm calibrates live mirroring. Camera-relative motion; elbows use IK.'
            if getattr(self.sim,'robot_hand',None) in ('brainco','myo'):
                self.status='Depth-tracked palms drive wrist rotation and fingers; visible elbows enable arm motion.'
        try:
            if getattr(args,'skill',None):
                self.sample.update(input_kind='learned_skill',reason='Camera not required for learned skill execution')
            elif args.replay:
                self.load_replay(args.replay)
            elif args.synthetic:
                references={}
                if getattr(self.sim,'robot_hand',None) in ('sharpa','brainco','myo'):
                    arms=self.sim.arms if args.hand=='Both' else {args.hand:self.sim}
                    references={side:arm.camera_to_base.inv()*arm.home_rot for side,arm in arms.items()}
                self.worker = (BimanualSyntheticSource(args.smoothing,references) if args.hand=='Both' else
                               SyntheticSource(args.hand,args.smoothing,references.get(args.hand)))
            else:
                from .camera import RealSenseCamera
                width,height=map(int,getattr(args,'camera_resolution','1280x720').split('x'))
                self.camera = RealSenseCamera(width,height)
                arm_model=ROOT/'assets/pose_landmarker_lite.task' if (hasattr(self.sim,'retarget') and getattr(args,'tracking_mode','full-arm')=='full-arm') else None
                require_arm=getattr(args,'tracking_mode','full-arm')=='full-arm'
                from .segmentation import PersonSegmentationGate
                segmentation_gate=PersonSegmentationGate(getattr(args,'segmentation','auto'))
                estimator=(BimanualEstimator(ROOT/'assets/hand_landmarker.task',args.smoothing,arm_model,require_arm)
                           if args.hand=='Both' else HandEstimator(ROOT/'assets/hand_landmarker.task',args.hand,args.smoothing,arm_model,require_arm,segmentation_gate))
                if args.hand=='Both':
                    for hand_estimator in estimator.estimators.values():
                        hand_estimator.segmentation_gate=segmentation_gate
                self.segmentation_gate=segmentation_gate
                self.worker = TrackingWorker(self.camera,estimator)
            if not getattr(args,'no_ros',True):
                from .ros_bridge import RosBridge
                self.ros = RosBridge()
            if args.record:
                self.record(args.record)
            if getattr(args,'skill',None):
                self.load_skill(args.skill)
                self.execute_skill()
            elif hasattr(self.sim,'retarget') and not args.synthetic and not args.replay:
                latest=ROOT/'learned_skills'/('latest_'+args.hand.lower()+'.json')
                if latest.exists():
                    try:
                        import json
                        self.load_skill(json.loads(latest.read_text())['path'])
                    except (ValueError,KeyError,OSError) as exc:
                        self.status='Previous skill unavailable; teach a new gesture: '+str(exc)
        except Exception:
            self.close()
            raise

    def metadata(self):
        model = ROOT/"assets/hand_landmarker.task"
        pose_model=ROOT/'assets/pose_landmarker_lite.task'
        return {"configuration":vars(self.args),"joint_names":JOINT_NAMES,"robot_joint_names":self.sim.names,
                "calibration":self.sim.neutral,"robot_model":self.sim.backend_id,
                "robot_model_sha256":hashlib.sha256(self.sim.xml.encode()).hexdigest(),
                "robot_model_xml":self.sim.xml,"camera":self.camera.metadata if self.camera else None,
                "landmarker_sha256":hashlib.sha256(model.read_bytes()).hexdigest() if model.exists() else None,
                "pose_landmarker_sha256":hashlib.sha256(pose_model.read_bytes()).hexdigest() if pose_model.exists() else None,
                "arm_tracking":"metric shoulder/elbow/wrist from aligned depth at MediaPipe Pose Lite image landmarks",
                "arm_landmark_gate":getattr(self,"segmentation_gate",None).status if getattr(self,"segmentation_gate",None) else "disabled",
                "packages":{p:importlib.metadata.version(p) for p in ("numpy","scipy","mujoco","mediapipe","pyrealsense2")},
                "units":{"position":"m","joint":"rad","velocity":"m/s, rad/s","quaternion":"xyzw"},
                "frames":{"camera":"optical: X right, Y down, Z forward",
                          "human_palm":"origin mean wrist/MCP; X little→index; Y orthogonal wrist→middle; Z=X cross Y",
                          "robot_base":"virtual simulation world; no physical camera extrinsic calibration",
                          "robot_hand":"attached articulated palm site" if hasattr(self.sim,'retarget') else "dynamic free palm; X little→index, Y fingers, Z=X cross Y"},
                "mapping":{"camera_to_base_rotation_xyzw":self.sim.camera_to_base.as_quat(),
                           "scale":self.sim.scale,"home_position_m":self.sim.home,
                           "home_quaternion_xyzw":self.sim.home_rot.as_quat(),
                           "joint_limits_rad":self.sim.limits,"joint_speed_limit_rad_s":self.sim.joint_speed,
                           "palm_speed_limit_m_s":self.sim.linear_speed,"palm_speed_limit_rad_s":self.sim.angular_speed},
                "finger_estimation":"model geometry plus checked depth assistance; occluded joints model inferred; fingers independent of palm depth validity",
                "unseen_arm_policy":("fixed shoulder mounts; live palm-only packets drive wrist-position IK with a posture preference; measured elbows add forearm guidance"
                                     if getattr(self.sim,'robot_hand',None) in ('brainco','myo') else "legacy wrist-driven IK"),
                "orientation_mapping":("calibration-relative palm axes; first valid human palm frame maps to robot neutral, then camera_to_base * current human rotation follows relative motion"
                                       if getattr(self.sim,'robot_hand',None) in ('sharpa','brainco','myo') else
                                       "canonical palm axes; robot neutral rotation * inverse human neutral rotation * current human rotation"),
                "joint_command_speed_limits_rad_s":getattr(self.sim,'command_speeds',None),
                "motion_profile":getattr(self.sim,'motion_profile','legacy'),
                "motion_profile_scope":"simulation command caps; not manufacturer velocity specifications; Inspire imitation exceeds its source finger velocity",
                "tracking_filter":{"kind":"adaptive control geometry and wrist/palm filters with soft deadbands; no prediction",
                                   "base_tau_s":self.args.smoothing,"pose_resting_tau_s":2.5*self.args.smoothing,
                                   "shape_resting_tau_s":3.75*self.args.smoothing,"maximum_bandwidth_multiplier":16,
                                   "wrist_deadband_m":.0015,"palm_deadband_rad":.025,
                                   "finger_direction_deadband_rad_approx":.03,"history_gap_s":.25,
                                   "raw_landmarks_retained":True},
                "latency":"host frame receive to processing; excludes exposure, USB and display",
                "replay":"recorded target playback through dynamics; not machine learning"}

    def calibrate(self):
        if self.recorder:
            raise ValueError("Stop recording before changing calibration")
        if self.replay:
            raise ValueError("Exit replay before calibrating live input")
        if not self.sample.get("valid") or self.sample.get("measurement_age_ms",1e9) > 200:
            raise ValueError("Keep shoulder, elbow, wrist and hand visible with valid depth before teaching" if hasattr(self.sim,'retarget') else "A fresh valid palm measurement is required")
        if self.args.hand=='Both' and not self.sample.get('both_hands_valid'):
            raise ValueError('Show both hands with valid depth before teaching')
        self.sim.calibrate(self.sample)
        self.status = "Neutral pose calibrated"

    def record(self,path=None):
        if self.recorder:
            raise ValueError("Already recording")
        path = path or str(ROOT/"sessions"/time.strftime("%Y%m%d-%H%M%S"))
        self.recorder = Recorder(path,self.metadata(),self.args.raw)
        self.status = "Recording to "+str(path)

    def stop_record(self):
        if self.recorder:
            self.recorder.close()
            self.status = "Saved JSONL, metadata and CSV: "+str(self.recorder.path)
            self.recorder = None
        self.teaching=False

    def start_teaching(self):
        if not hasattr(self.sim,'retarget'):
            raise ValueError('Select an articulated arm backend to teach a robot gesture')
        if self.recorder or self.replay or self.execution:
            raise ValueError('Stop recording/replay/execution before teaching')
        self.calibrate()
        self.follow=False
        self.sim.hold()
        self.record()
        self.last_teaching_session=self.recorder.path
        self.teaching=True
        self.control_mode='learned'
        self.skill=self.skill_path=None
        self.status='TEACHING: demonstrate the gesture; robot holds while its desired motion is captured'

    def fit_skill(self):
        if self.teaching:
            self.stop_record()
        if self.last_teaching_session is None:
            raise ValueError('Teach a gesture first, or load a saved learned skill')
        from .learning import fit_teaching_session
        self.skill=fit_teaching_session(self.last_teaching_session)
        path=ROOT/'learned_skills'/(self.last_teaching_session.name+'.json')
        self.skill.save(path)
        self.skill_path=path
        if not self.args.synthetic:
            import json
            (ROOT/'learned_skills'/('latest_'+self.args.hand.lower()+'.json')).write_text(json.dumps({'path':str(path)}))
        error=self.skill.payload['training_reconstruction_rmse_rad']
        self.status=f'Learned motion skill saved: {path.name}; training reconstruction error {np.rad2deg(error):.1f} deg (not a generalization score)'

    def load_skill(self,path):
        from .learning import MotionSkill
        skill=MotionSkill.load(path)
        if skill.payload['model_sha256']!=hashlib.sha256(self.sim.xml.encode()).hexdigest() or skill.names!=self.sim.names:
            raise ValueError('Learned skill belongs to a different robot model or hand side')
        if not hasattr(self.sim,'command_joints'):
            raise ValueError('Learned skill execution requires an articulated arm backend')
        self.skill,self.skill_path=skill,Path(path)
        self.status='Learned skill loaded: '+str(path)

    def execute_skill(self,speed=1.):
        if self.skill is None:
            raise ValueError('Learn a gesture or load a learned skill first')
        if self.teaching or self.recorder:
            raise ValueError('Stop teaching/recording before autonomous execution')
        from .learning import SkillExecution
        self.replay=None
        self.follow=False
        self.control_mode='learned'
        self.execution=SkillExecution(self.skill,speed)
        self.execution_completed=False
        self.status='EXECUTING LEARNED SKILL: moving to start, then running without camera control'

    def stop_execution(self):
        self.execution=None
        self.sim.hold()
        self.status='Learned skill stopped; holding robot'

    def load_replay(self,path):
        replay = Replay(path)
        if replay.metadata.get("robot_model_sha256") != hashlib.sha256(self.sim.xml.encode()).hexdigest():
            raise ValueError("Replay robot model/hand side differs from current model")
        self.stop_record()
        self.execution=None
        self.replay = replay
        self.sim.reset()
        self.follow = False
        self.status = "REPLAY: recorded targets through dynamics"

    def stop_replay(self):
        self.replay = None
        self.sim.hold()
        self.follow = False
        self.status = "Replay stopped; recalibrate before live following"

    def tick(self):
        now = time.monotonic()
        if self.ticks == 0:
            self.startup_s = now-self.started
            self.last = self.started = now
        dt, self.last = now-self.last,now
        self.ticks += 1
        new = False
        if self.replay is not None:
            row = self.replay.advance(dt)
            if row is not None:
                self.sim.replay_target(row)
                self.sample = {**row,"input_kind":"replay","received_monotonic":now,
                               "reason":"REPLAY: original validity retained"}
                self.frame = None
                new = True
            if self.replay.finished:
                self.status = "Replay complete; holding final target"
        elif self.worker:
            item = self.worker.get() if isinstance(self.worker,SyntheticSource) else self.worker.latest.get()
            if item is not None:
                self.sample,self.frame = item
                objects = self.cube_tracker.update(self.frame, self.sample) if self.frame is not None else []
                self.sample['objects'] = objects
                update_objects = getattr(self.sim, 'update_tracked_objects', None)
                if update_objects is not None:
                    update_objects(objects)
                new = True
                self.count += 1
                self.valid_count += bool(self.sample.get("valid"))
                self.arm_count += bool(self.sample.get('arm_valid'))
                self.palm_count += bool(self.sample.get('palm_valid',self.sample.get('valid')))
                for side,hand in self.sample.get('hands',{}).items():
                    self.hand_counts[side]+=bool(hand.get('valid'))
                    self.finger_counts[side]+=bool(hand.get('fingers_valid'))
                self.both_hand_count+=bool(self.sample.get('both_hands_valid'))
                self.detected_both_count+=self.sample.get('hand_detection_count',0)==2
                self.assigned_both_count+=self.sample.get('hand_assignment_count',0)==2
                if "processing_ms" in self.sample:
                    self.processing.append(self.sample["processing_ms"])
                    self.latencies.append(self.sample["received_to_processed_ms"])
                    # Bounded metric history even during multi-hour operation.
                    self.processing = self.processing[-18000:]
                    self.latencies = self.latencies[-18000:]
            error = self.worker.error or (self.camera.error if self.camera else None)
            if error:
                self.sample = {**self.sample,"valid":False,"fingers_valid":False,"arm_valid":False,"palm_valid":False,"reason":error}
            self.sample["measurement_age_ms"] = (now-self.sample.get("received_monotonic",now))*1000
            if self.sample["measurement_age_ms"] > 200:
                self.sample = {**self.sample,"valid":False,"fingers_valid":False,"arm_valid":False,"palm_valid":False,"reason":"stale measurement / tracking lost"}
            if not self.tracking:
                self.sample = {**self.sample,"valid":False,"fingers_valid":False,"reason":"tracking stopped"}
            if new and self.sample.get("valid") and self.args.auto_calibrate and self.sim.neutral is None:
                self.sim.calibrate(self.sample)
            if self.teaching and new and self.sample.get('valid') and (self.args.hand!='Both' or self.sample.get('both_hands_valid')):
                self.sample['teaching_joints_rad']=self.sim.retarget(self.sample)
            finger_only=(getattr(self.args,'tracking_mode','full-arm')=='hands'
                         and self.sample.get('fingers_valid') and hasattr(self.sim,'retarget'))
            if self.follow and self.tracking and (self.sample.get("valid") or finger_only):
                if new:
                    self.sim.accept(self.sample)
            else:
                self.sim.hold()
        if self.execution:
            commands=self.execution.advance(min(dt,.05),self.sim.data.qpos[self.sim.qadr])
            self.sim.command_joints(commands)
            if self.execution.finished:
                self.execution=None
                self.execution_completed=True
                self.sim.hold()
                self.status='Learned gesture completed independently of camera input'
        self.accumulator += min(dt,.05)
        steps = int(self.accumulator/self.sim.model.opt.timestep)
        duration = steps*self.sim.model.opt.timestep
        self.sim_elapsed += self.sim.step(duration)
        self.accumulator -= duration
        self.sample.update(self.sim.state())
        self.sample.update(state_sample_monotonic=time.monotonic(),following=self.follow,
                           robot_mode='learned_skill' if self.execution else 'teaching' if self.teaching else 'live_follow' if self.follow else 'hold',
                           calibrated=self.sim.neutral is not None,calibration=self.sim.neutral,
                           tracking_fps=self.count/max(now-self.started,.001),
                           simulation_rtf=self.sim_elapsed/max(now-self.started,.001))
        if self.recorder and now >= self.next_record:
            self.recorder.write(self.sample,self.frame)
            self.last_record = now
            self.next_record = max(self.next_record+1/30,now)
        if self.ros and now >= self.next_publish:
            self.ros.publish(self.sample)
            self.last_publish = now
            self.next_publish = max(self.next_publish+1/30,now)
        return new

    def report(self):
        elapsed = time.monotonic()-self.started
        return clean({"input":"learned_skill" if getattr(self.args,'skill',None) else "replay" if self.replay else "synthetic" if self.args.synthetic else "live_realsense",
                      "robot_backend":self.sim.backend_id,
                      "tracking_mode":getattr(self.args,"tracking_mode","full-arm"),
                      "learned_skill":str(self.skill_path) if self.skill_path else None,
                      "learned_execution_completed":self.execution_completed,
                      "startup_s":getattr(self,"startup_s",None),
                      "elapsed_s":elapsed,"processed_frames":self.count,"valid_control_frames":self.valid_count,
                      "valid_arm_frames":self.arm_count,"valid_hand_pose_frames":self.palm_count,
                      "valid_frames_by_hand":self.hand_counts,"both_hands_valid_frames":self.both_hand_count,
                      "both_hands_detected_frames":self.detected_both_count,
                      "both_hands_assigned_frames":self.assigned_both_count,
                      "motion_profile":getattr(self.sim,'motion_profile','legacy'),
                      "finger_tracking_frames_by_hand":self.finger_counts,
                      "tracking_hz":self.count/max(elapsed,.001),"simulation_rtf":self.sim_elapsed/max(elapsed,.001),
                      "visualization_fps":self.render_count/max(elapsed,.001),
                      "processing_ms_mean":np.mean(self.processing) if self.processing else None,
                      "processing_ms_p95":np.percentile(self.processing,95) if self.processing else None,
                      "receive_to_processed_ms_p95":np.percentile(self.latencies,95) if self.latencies else None,
                      "camera_frames":self.camera.frames if self.camera else None,
                      "camera_configuration":self.camera.metadata if self.camera else None,
                      "camera_frame_number_gaps":self.camera.hardware_drops if self.camera else None,
                      "capture_mailbox_replacements":self.camera.latest.dropped if self.camera else None,
                      "result_mailbox_replacements":self.worker.latest.dropped if isinstance(self.worker,TrackingWorker) else None,
                      "last_tracking_reason":self.sample.get("reason"),
                      "latency_scope":"exposure/USB/display latency not measured",
                      "ros_enabled":self.ros is not None})

    def close(self):
        self.stop_record()
        if self.worker:
            self.worker.close()
        if self.camera:
            self.camera.close()
        elif self.segmentation_gate:
            # Covers a failed estimator construction before TrackingWorker took
            # ownership of the gate.
            self.segmentation_gate.close()
        if self.ros:
            self.ros.close()
