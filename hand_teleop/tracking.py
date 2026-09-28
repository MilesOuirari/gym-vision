import threading
import time
import numpy as np
from scipy.spatial.transform import Rotation
from .camera import Latest, deproject_landmarks
from .geometry import PALM, PoseFilter, JointFilter, finger_angles, palm_frame, synthetic_landmarks, depth_supported_palm, depth_finger_angles, StableVectorFilter, StablePoseFilter, HandShapeFilter


class HandEstimator:
    def __init__(self, model, side="Right", tau=.06, arm_model=None, require_arm=True, segmentation_gate=None):
        import mediapipe as mp
        self.mp, self.side = mp, side
        self.require_arm=require_arm
        self.segmentation_gate=segmentation_gate
        self.filter = PoseFilter(tau)
        self.joint_filter = JointFilter(tau,deadband=.018)
        self.wrist_filter = StableVectorFilter(tau)
        from .hand_detection import RecoveringHandDetector
        self.detector=RecoveringHandDetector(mp,model)
        self.orientation_filter=StablePoseFilter(tau)
        self.pose_detector=None
        self.arm_previous=None
        self.tau=tau
        if arm_model:
            options=mp.tasks.vision.PoseLandmarkerOptions(
                base_options=mp.tasks.BaseOptions(model_asset_path=str(arm_model)),
                running_mode=mp.tasks.vision.RunningMode.VIDEO,num_poses=1,
                min_pose_detection_confidence=.5,min_pose_presence_confidence=.5,
                min_tracking_confidence=.5,output_segmentation_masks=False)
            self.pose_detector=mp.tasks.vision.PoseLandmarker.create_from_options(options)
        self.last_ms = -1

    def process(self, frame, hand_result=None, pose_result=None, candidate_indices=None):
        start = time.monotonic()
        gate = getattr(self, 'segmentation_gate', None)
        # Segmentation is a safety gate for arm pose only; hands and fingers
        # still get processed when a background object invalidates the arm.
        if gate is not None:
            frame_segmentation = gate.update(frame["rgb"])
        else:
            frame_segmentation = {}
        ms = max(self.last_ms+1, int(frame["received_monotonic"]*1000))
        self.last_ms = ms
        result = hand_result if hand_result is not None else self.detector.detect_for_video(
            self.mp.Image(image_format=self.mp.ImageFormat.SRGB, data=frame["rgb"]), ms)
        sample = {k: frame[k] for k in ("source_timestamp_ms", "depth_timestamp_ms", "timestamp_domain",
                                       "received_monotonic", "source_frame")}
        sample.update(valid=False, fingers_valid=False, reason="selected hand not detected", side=self.side,
                      input_kind="live_realsense", landmark_confidence=None)
        sample.update({k:v for k,v in frame_segmentation.items() if k.startswith("segmentation_")})
        # Same-side duplicates are ambiguous; never silently switch between them.
        candidates = candidate_indices if candidate_indices is not None else [i for i, h in enumerate(result.handedness) if h[0].category_name == self.side]
        if len(candidates) == 1:
            i = candidates[0]
            h, w = frame["rgb"].shape[:2]
            uv = np.array([[l.x*w, l.y*h] for l in result.hand_landmarks[i]])
            model_points = np.array([[l.x,l.y,l.z] for l in result.hand_world_landmarks[i]])
            metric, valid = deproject_landmarks(uv, frame["depth"], frame["intrinsics"], frame["depth_scale"])
            intr = frame["intrinsics"]
            sample.update(landmarks_uv=uv, landmarks_model_m=model_points,
                          landmarks_camera_m=metric, depth_valid=valid,
                          handedness_score=result.handedness[i][0].score,
                          intrinsics={"fx": intr.fx, "fy": intr.fy, "ppx": intr.ppx,
                                      "ppy": intr.ppy, "width": intr.width, "height": intr.height,
                                      "model": str(intr.model), "coeffs": list(intr.coeffs)},
                          depth_scale_m=frame["depth_scale"])
            try:
                if abs(frame["source_timestamp_ms"]-frame["depth_timestamp_ms"]) > 35:
                    raise ValueError("RGB/depth timestamp mismatch")
                # Finger inference is independent of successful metric palm pose.
                # A fist can hide wrist/MCP depth while its finger landmarks remain valid.
                finger_angles(model_points)  # Validate geometry before accepting any control.
                if not hasattr(self,'shape_filter'):
                    self.shape_filter=HandShapeFilter(self.joint_filter.tau)
                control_points=self.shape_filter.update(frame['source_timestamp_ms']/1000,model_points)
                sample['landmarks_control_m']=control_points
                _,model_rotation=palm_frame(model_points)
                # MediaPipe world landmarks are useful when depth is missing,
                # but their wrist frame can drift relative to the RGB-D optical
                # frame.  Prefer the same palm frame reconstructed from the
                # measured depth anchors whenever the geometry passes the
                # consistency checks below.
                orientation_rotation=model_rotation
                orientation_source='model_landmarks'
                translation=None
                try:
                    p,depth_rotation,pose_source,translation=depth_supported_palm(model_points,metric,valid)
                    if pose_source=='measured_depth_palm':
                        orientation_rotation=depth_rotation
                        orientation_source='depth_palm_frame'
                    sample.update(valid=True,palm_pose_source=pose_source)
                except ValueError as exc:
                    sample['reason']=str(exc)+'; fingers remain model tracked'
                    if valid[0]:
                        # A visible, measured wrist is enough to translate the
                        # arm even when an edge-on palm or fist hides its MCPs.
                        # Other landmarks remain explicitly model inferred.
                        translation=metric[0]-model_points[0]
                        p=model_points[PALM].mean(axis=0)+translation
                        sample.update(valid=True,palm_pose_source='wrist_depth_anchored_model')
                if not hasattr(self,'orientation_filter'):
                    self.orientation_filter=StablePoseFilter(self.joint_filter.tau)
                _,filtered_rotation,_,_,angular,_=self.orientation_filter.update(
                    frame['source_timestamp_ms']/1000,np.zeros(3),orientation_rotation,np.zeros(1))
                sample.update(orientation_valid=True,palm_quaternion_xyzw=filtered_rotation.as_quat(),
                              palm_rpy_deg=filtered_rotation.as_euler('xyz',degrees=True),
                              angular_velocity_rad_s=angular,palm_orientation_source=orientation_source)
                # Use the filtered segment geometry for control angles.  Raw
                # landmarks are still retained in the sample for diagnostics,
                # but feeding them directly to the robot makes every tiny
                # detector wobble visible in the fingers.
                angle_points = model_points if self.joint_filter.tau == 0 else control_points
                joints,depth_used=depth_finger_angles(angle_points,metric,valid,translation)
                joints,jv=self.joint_filter.update(frame['source_timestamp_ms']/1000,joints)
                sample.update(fingers_valid=True,human_joints_rad=joints,human_joint_velocity_rad_s=jv,
                              finger_depth_used=depth_used,finger_estimation='depth-assisted geometry; model inference for occluded joints')
                if sample['valid']:
                    p,_,_,linear,_,_=self.filter.update(frame['source_timestamp_ms']/1000,p,filtered_rotation,joints)
                    r=filtered_rotation
                    # Anchor arm translation at the human wrist, so wrist rotation
                    # does not incorrectly demand rotation around the palm center.
                    wrist=model_points[0]+translation
                    wrist_source='depth_anchored_model'
                    if valid[0] and np.linalg.norm(metric[0]-wrist)<.025:
                        wrist=metric[0]
                        wrist_source='measured_depth'
                    if not hasattr(self,'wrist_filter'):
                        self.wrist_filter=StableVectorFilter(self.joint_filter.tau)
                    wrist,wrist_velocity=self.wrist_filter.update(frame['source_timestamp_ms']/1000,wrist)
                    sample.update(reason='Depth-supported palm and articulated fingers tracked',
                                  palm_position_m=p,palm_quaternion_xyzw=r.as_quat(),
                                  palm_rpy_deg=r.as_euler('xyz',degrees=True),
                                  wrist_position_m=wrist,wrist_position_source=wrist_source,
                                  wrist_velocity_m_s=wrist_velocity,
                                  linear_velocity_m_s=linear,angular_velocity_rad_s=angular)
            except ValueError as exc:
                sample.update(valid=False,fingers_valid=False)
                sample["reason"] = str(exc)
        elif len(candidates) > 1:
            sample["reason"] = "ambiguous hand identity"
        sample['palm_valid']=sample['valid']
        if self.pose_detector is not None:
            self.process_arm(frame,sample,ms,pose_result)
            if self.require_arm and not sample.get('arm_valid'):
                sample['valid']=False
                sample['reason']=sample.get('arm_reason','Full arm unavailable')
        if not self.require_arm:
            sample["tracking_mode"]="hands"
            if sample["valid"] and not sample.get("arm_valid"):
                sample["reason"]="Hand tracked; full arm unavailable"
        if not sample["valid"]:
            self.filter.reset()
        if not sample["fingers_valid"]:
            # Hold for a brief missing detection without throwing away the
            # smoothing history. Each filter resets on its own >250 ms gap.
            sample["orientation_valid"]=False
        sample["processed_monotonic"] = time.monotonic()
        sample["processing_ms"] = 1000*(sample["processed_monotonic"]-start)
        sample["received_to_processed_ms"] = 1000*(sample["processed_monotonic"]-frame["received_monotonic"])
        return sample

    def process_arm(self,frame,sample,ms,pose_result=None):
        result=pose_result if pose_result is not None else self.pose_detector.detect_for_video(
            self.mp.Image(image_format=self.mp.ImageFormat.SRGB,data=frame['rgb']),ms)
        sample.update(arm_valid=False,shoulder_valid=False,elbow_valid=False,forearm_valid=False,
                      arm_reason='Show shoulder, elbow, wrist and hand',
                      arm_landmark_names=['shoulder','elbow','wrist'])
        if not result.pose_landmarks:
            self.arm_previous=None
            return
        ids=[12,14,16] if self.side=='Right' else [11,13,15]
        h,w=frame['rgb'].shape[:2]
        pose=result.pose_landmarks[0]
        uv=np.array([[pose[i].x*w,pose[i].y*h] for i in ids])
        visibility=np.array([pose[i].visibility for i in ids])
        presence=np.array([pose[i].presence for i in ids])
        points,valid=deproject_landmarks(uv,frame['depth'],frame['intrinsics'],frame['depth_scale'])
        sample.update(arm_landmarks_uv=uv,arm_depth_valid=valid,arm_visibility=visibility,
                      arm_presence=presence,arm_camera_m=points)
        # Pose landmarks are only trusted when a person mask agrees with them.
        # This blocks keyboard edges and held objects from becoming a fake arm.
        gate=getattr(self, 'segmentation_gate', None)
        segmentation_ok=True
        if gate is not None and gate.enabled:
            segmentation_ok=gate.accepts(uv,frame['rgb'].shape)
            sample['segmentation_arm_valid']=segmentation_ok
            if not segmentation_ok:
                sample['arm_reason']='Arm landmarks outside person mask; holding arm'
        # A head camera may see elbow + wrist while the shoulder is offscreen.
        # Preserve those measured joints independently of whole-arm validity.
        matched=('landmarks_uv' in sample and
                 np.linalg.norm(uv[2]-sample['landmarks_uv'][0])<=max(45,w*.09))
        wrist=np.asarray(sample.get('wrist_position_m',points[2]),float)
        wrist_ok=bool(sample.get('valid') and np.isfinite(wrist).all())
        if segmentation_ok and matched and wrist_ok and valid[0] and visibility[0]>=.5 and presence[0]>=.5:
            sample.update(shoulder_valid=True,shoulder_position_m=points[0].copy())
        if segmentation_ok and valid[1] and min(visibility[1:],default=0)>=.5 and min(presence[1:],default=0)>=.5 and matched and wrist_ok:
            length=np.linalg.norm(wrist-points[1])
            if .10<length<.55:
                if not hasattr(self,'elbow_filter'):
                    self.elbow_filter=StableVectorFilter(self.tau,motion_scale=.02,deadband=.004)
                elbow,_=self.elbow_filter.update(frame['source_timestamp_ms']/1000,points[1])
                direction=wrist-elbow
                sample.update(elbow_valid=True,forearm_valid=True,elbow_position_m=elbow,
                              elbow_position_source='measured_depth',
                              human_forearm_direction=direction/np.linalg.norm(direction))
        if not sample['elbow_valid'] and hasattr(self,'elbow_filter'):
            self.elbow_filter.reset()
        if sample['shoulder_valid'] and sample['elbow_valid']:
            upper_length=np.linalg.norm(points[0]-sample['elbow_position_m'])
            if not .10<upper_length<.55:
                sample['shoulder_valid']=False
        if not segmentation_ok:
            reason='Arm landmarks outside person mask; holding arm'
        elif not valid.all():
            reason='Full arm depth missing: keep shoulder/elbow/wrist in view'
        elif np.min(visibility)<.5 or np.min(presence)<.5:
            reason='Shoulder/elbow/wrist occluded or uncertain'
        else:
            lengths=np.linalg.norm(np.diff(points,axis=0),axis=1)
            if not np.all((lengths>.10)&(lengths<.55)):
                reason='Implausible metric arm segment lengths'
            elif 'landmarks_uv' in sample and np.linalg.norm(uv[2]-sample['landmarks_uv'][0])>max(45,w*.09):
                reason='Pose wrist and selected hand do not match'
        if reason:
            sample['arm_reason']=reason
            self.arm_previous=None
            return
        # Prefer the depth-supported wrist and the filtered elbow over the raw
        # pose detector pixels, then apply one spatial filter to the complete
        # shoulder/elbow/wrist chain.  This keeps the arm mesh still at rest
        # while preserving direction during a deliberate movement.
        if sample.get('elbow_valid'):
            points[1]=sample['elbow_position_m']
        if sample.get('wrist_position_m') is not None and np.isfinite(sample['wrist_position_m']).all():
            points[2]=sample['wrist_position_m']
        t=frame['source_timestamp_ms']/1000
        if not hasattr(self,'arm_filter'):
            self.arm_filter=StableVectorFilter(self.tau,motion_scale=.025,deadband=.004)
        points,velocity=self.arm_filter.update(t,points)
        self.arm_previous=(t,points.copy())
        upper,fore=np.diff(points,axis=0)
        elbow=float(np.arccos(np.clip(upper@fore/(np.linalg.norm(upper)*np.linalg.norm(fore)),-1,1)))
        sample.update(arm_valid=True,arm_reason='Shoulder/elbow/wrist tracked',arm_camera_m=points,
                      arm_linear_velocity_m_s=velocity,human_elbow_flex_rad=elbow,
                      human_upper_arm_direction=upper/np.linalg.norm(upper),
                      human_forearm_direction=fore/np.linalg.norm(fore))
        if sample['palm_valid']:
            sample['reason']='Full arm + palm + fingers tracked'

    def close(self):
        self.detector.close()
        if self.pose_detector:
            self.pose_detector.close()
        if getattr(self, 'segmentation_gate', None) is not None:
            self.segmentation_gate.close()


class TrackingWorker:
    def __init__(self, camera, estimator):
        self.camera, self.estimator = camera, estimator
        self.latest, self.stop_event = Latest(), threading.Event()
        self.enabled, self.error, self.frames = True, None, 0
        # Keep capture/display at 30 Hz, but cap detector work at 25 Hz so
        # MediaPipe + segmentation cannot starve the camera UI on a laptop.
        self.min_process_period_s = 1.0 / 25.0
        self.thread = threading.Thread(target=self._run, daemon=True, name="hand-tracker")
        self.thread.start()

    def _run(self):
        try:
            last_processed = 0.0
            while not self.stop_event.is_set():
                frame = self.camera.latest.get(.1)
                if frame is None:
                    continue
                now = time.monotonic()
                if now - last_processed < self.min_process_period_s:
                    continue
                last_processed = now
                if self.enabled:
                    sample = self.estimator.process(frame)
                else:
                    self.estimator.filter.reset()
                    if hasattr(self.estimator,"joint_filter"):
                        self.estimator.joint_filter.reset()
                    sample = {"valid": False, "reason": "tracking stopped", "side": self.estimator.side,
                              "received_monotonic": frame["received_monotonic"],
                              "processed_monotonic": time.monotonic(),
                              "source_timestamp_ms": frame["source_timestamp_ms"], "input_kind": "live_realsense"}
                self.frames += 1
                self.latest.put((sample, frame))
        except Exception as exc:
            self.error = str(exc)

    def close(self):
        self.stop_event.set()
        self.thread.join(timeout=5)
        if not self.thread.is_alive():
            self.estimator.close()


class SyntheticSource:
    def __init__(self, side="Right", tau=.06, palm_reference=None):
        self.start = time.monotonic()
        self.last = 0
        self.next_frame = self.start
        self.frames = 0
        self.filter, self.side = PoseFilter(tau), side
        self.enabled, self.error = True, None
        self.palm_reference=palm_reference

    def get(self):
        now = time.monotonic()
        if now < self.next_frame:
            return None
        self.next_frame = max(self.next_frame+1/30,now)
        self.last = now
        t = now-self.start
        points = synthetic_landmarks(t)
        motion = Rotation.from_euler("xyz", [.35*np.sin(t), .4*np.sin(.7*t), .3*np.sin(.5*t)])
        translation=[.06*np.sin(t), .04*np.cos(t), .5+.07*np.sin(t*.5)]
        if self.palm_reference is not None:
            # Absolute-orientation backends need a reachable, same-side fixture
            # rather than an arbitrary identity palm reset by calibration.
            motion=self.palm_reference*motion*palm_frame(points)[1].inv()
            translation=[.015*np.sin(t),.015*np.cos(t),.5-.025*(1-np.cos(t*.5))]
        metric = motion.apply(points) + translation
        p, r = palm_frame(metric)
        p,r,j,v,a,jv = self.filter.update(now,p,r,finger_angles(points))
        arm=np.array([[0,-.28,.8],[.02+.02*np.sin(.7*t),-.12,.63],metric[0]])
        upper,fore=np.diff(arm,axis=0)
        self.frames += 1
        return ({"valid": self.enabled, "fingers_valid":self.enabled, "reason": "SYNTHETIC input" if self.enabled else "tracking stopped",
                 "input_kind": "synthetic", "side": self.side, "source_timestamp_ms": t*1000,
                 "timestamp_domain": "synthetic_monotonic", "received_monotonic": now,
                 "processed_monotonic": now, "processing_ms": 0., "received_to_processed_ms": 0.,
                 "source_frame": self.frames, "palm_position_m": p, "palm_quaternion_xyzw": r.as_quat(),
                 "wrist_position_m":metric[0].copy(),"wrist_position_source":"synthetic_fixture",
                 "palm_valid":self.enabled,"arm_valid":self.enabled,"arm_camera_m":arm,
                 "arm_landmark_names":['shoulder','elbow','wrist'],
                 "human_elbow_flex_rad":float(np.arccos(np.clip(upper@fore/(np.linalg.norm(upper)*np.linalg.norm(fore)),-1,1))),
                 "palm_rpy_deg": r.as_euler("xyz",degrees=True), "human_joints_rad": j,
                 "linear_velocity_m_s": v, "angular_velocity_rad_s": a, "human_joint_velocity_rad_s": jv,
                 "landmarks_model_m": points, "landmarks_camera_m": metric, "depth_valid": np.ones(21,bool),
                 "landmark_confidence": None}, None)

    def close(self):
        pass


def combine_hands(hands):
    first=next(iter(hands.values()))
    result={k:first[k] for k in ('source_timestamp_ms','received_monotonic','processed_monotonic','input_kind')}
    result.update(side='Both',hands=hands,valid=any(h.get('valid') for h in hands.values()),
                  palm_valid=any(h.get('palm_valid') for h in hands.values()),
                  fingers_valid=any(h.get('fingers_valid') for h in hands.values()),
                  arm_valid=all(h.get('arm_valid') for h in hands.values()),
                  both_hands_valid=all(h.get('valid') for h in hands.values()),
                  reason=' | '.join(f'{side}: {h.get("reason")}' for side,h in hands.items()),
                  processing_ms=max(h.get('processing_ms',0) for h in hands.values()),
                  received_to_processed_ms=max(h.get('received_to_processed_ms',0) for h in hands.values()))
    return result


class BimanualEstimator:
    """One detector pass; separate identity, filtering and validity per hand."""
    side='Both'

    def __init__(self,model,tau=.06,arm_model=None,require_arm=False,segmentation_gate=None):
        import copy
        right=HandEstimator(model,'Right',tau,arm_model,require_arm,segmentation_gate)
        left=copy.copy(right)
        left.side,left.filter,left.arm_previous='Left',PoseFilter(tau),None
        left.joint_filter=JointFilter(tau,deadband=.018)
        left.wrist_filter=StableVectorFilter(tau)
        left.orientation_filter=StablePoseFilter(tau)
        from .hand_detection import HandIdentity
        self.identity=HandIdentity()
        self.estimators={'Left':left,'Right':right}
        self.filter=self
        self.last_ms=-1

    def reset(self):
        for estimator in self.estimators.values():
            estimator.filter.reset()
            estimator.joint_filter.reset()
            estimator.wrist_filter.reset()
            estimator.orientation_filter.reset()
            if hasattr(estimator,'shape_filter'):estimator.shape_filter.reset()
            estimator.arm_previous=None

    def process(self,frame):
        start=time.monotonic()
        estimator=self.estimators['Right']
        ms=max(self.last_ms+1,int(frame['received_monotonic']*1000))
        self.last_ms=ms
        image=estimator.mp.Image(image_format=estimator.mp.ImageFormat.SRGB,data=frame['rgb'])
        hands=estimator.detector.detect_for_video(image,ms)
        pose=estimator.pose_detector.detect_for_video(image,ms) if estimator.pose_detector else None
        pose_wrist_uv=None
        if pose is not None and pose.pose_landmarks:
            landmarks=pose.pose_landmarks[0]
            if len(landmarks)>16:
                visibility=np.array([getattr(landmarks[i],'visibility',0.) for i in (15,16)])
                presence=np.array([getattr(landmarks[i],'presence',0.) for i in (15,16)])
                if np.all(visibility>=.5) and np.all(presence>=.5):
                    # Pose indices 15/16 are anatomical left/right wrists;
                    # using them avoids relying on mirrored screen ordering.
                    pose_wrist_uv=np.array([[landmarks[15].x,landmarks[15].y],
                                            [landmarks[16].x,landmarks[16].y]])
        assignment=self.identity.assign(hands,ms/1000,pose_wrist_uv)
        result=combine_hands({side:e.process(frame,hands,pose,assignment[side]) for side,e in self.estimators.items()})
        assigned={i for indices in assignment.values() for i in indices}
        h,w=frame['rgb'].shape[:2]
        result.update(hand_detection_count=len(hands.hand_landmarks),
                      hand_assignment_count=len(assigned),
                      unassigned_hand_landmarks_uv=[np.array([[p.x*w,p.y*h] for p in landmarks])
                                                   for i,landmarks in enumerate(hands.hand_landmarks) if i not in assigned])
        result.update(processing_ms=1000*(time.monotonic()-start),
                      received_to_processed_ms=1000*(time.monotonic()-frame['received_monotonic']))
        return result

    def close(self):
        self.estimators['Right'].close()


class BimanualSyntheticSource(SyntheticSource):
    def __init__(self,tau=.06,palm_references=None):
        super().__init__('Both',tau)
        self.sources={side:SyntheticSource(side,tau,(palm_references or {}).get(side)) for side in ('Left','Right')}

    def get(self):
        if time.monotonic()<self.next_frame:
            return None
        self.next_frame=max(self.next_frame+1/30,time.monotonic())
        hands={}
        for side,source in self.sources.items():
            source.next_frame=0
            source.enabled=self.enabled
            hand,_=source.get()
            # Distinct translated fixtures and motions, not shared filter state.
            shift=np.array([-.18 if side=='Left' else .18,0,0])
            for key in ('palm_position_m','wrist_position_m','landmarks_camera_m','arm_camera_m'):
                hand[key]=hand[key]+shift
            hands[side]=hand
        self.frames+=1
        return combine_hands(hands),None
