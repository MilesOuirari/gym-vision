"""Two independently tracked G1 arms in one MuJoCo world."""
import copy
import xml.etree.ElementTree as ET
import mujoco
import numpy as np
from .g1 import G1Simulation


class BimanualSimulation:
    def __init__(self,scale=.5,path=None,robot_hand='inspire',tracking_mode='hands',motion_profile='imitation'):
        arm_type=G1Simulation
        if robot_hand=='brainco':
            from .brainco import BrainCoSimulation
            arm_type=BrainCoSimulation
        self.arms={side:arm_type(side,scale,path,robot_hand,tracking_mode,motion_profile) for side in ('Left','Right')}
        self.motion_profile=motion_profile
        self.robot_hand,self.side,self.scale=robot_hand,'Both',scale
        self.auto_calibrate=True
        self.backend_id=f'unitree_g1_both_arms_{robot_hand}_v1'
        if robot_hand=='brainco':self.backend_id='brainco_revoarm_revo3_both_v1'
        roots=[]
        for side,arm in self.arms.items():
            root=ET.fromstring(arm.xml)
            root.find(".//site[@name='controlled_palm']").set('name',side.lower()+'_controlled_palm')
            roots.append(root)
        root,other=roots
        root.find('worldbody').append(copy.deepcopy(other.find('worldbody/body')))
        asset_names={(a.tag,a.get('name')) for a in root.find('asset')}
        for asset in other.find('asset'):
            if (asset.tag,asset.get('name')) not in asset_names:
                root.find('asset').append(copy.deepcopy(asset))
        if robot_hand in ('sharpa','brainco'):
            root.find('default').extend(copy.deepcopy(list(other.find('default'))))
            root.set('model','BrainCo RevoArm + Revo3 - both arms' if robot_hand=='brainco' else 'Two G1 arms - Sharpa Wave five-finger hands')
        for section in ('actuator','equality'):
            source=other.find(section)
            if source is not None:
                destination=root.find(section)
                if destination is None:
                    destination=ET.SubElement(root,section)
                destination.extend(copy.deepcopy(list(source)))
        # RGB-D tracked cubes are mocap bodies: the camera can move them
        # without adding actuators or disturbing the arm dynamics.
        world = root.find('worldbody')
        for color, rgba in (('red', '.9 .08 .05 1'), ('blue', '.05 .25 .95 1')):
            body = ET.SubElement(world, 'body', name=f'tracked_cube_{color}',
                                  mocap='true', pos='0 0 -5')
            ET.SubElement(body, 'geom', type='box', size='.035 .035 .035',
                          rgba=rgba, contype='0', conaffinity='0', group='2')
        self.xml=ET.tostring(root,encoding='unicode')
        self.model=mujoco.MjModel.from_xml_string(self.xml)
        self.data=mujoco.MjData(self.model)
        self.object_body_ids={color:self.model.body(f'tracked_cube_{color}').id
                              for color in ('red','blue')}
        self.names=[name for arm in self.arms.values() for name in arm.names]
        for side,arm in self.arms.items():
            previous={arm.model.joint(i).name:arm.data.joint(i).qpos.copy() for i in range(arm.model.njnt)}
            arm.model,arm.data=self.model,self.data
            arm.kinematic=mujoco.MjData(self.model)
            ids=[self.model.joint(name).id for name in arm.names]
            arm.qadr=self.model.jnt_qposadr[ids]
            arm.vadr=self.model.jnt_dofadr[ids]
            arm.aids=np.array([self.model.actuator(name).id for name in arm.names])
            arm.palm_site=self.model.site(side.lower()+'_controlled_palm').id
            if robot_hand=='brainco':
                arm.bind_model()
            else:
                arm.elbow_body=self.model.body(side.lower()+'_elbow_link').id
                arm.shoulder_body=self.model.body(side.lower()+'_shoulder_pitch_link').id
            for name,q in previous.items():
                self.data.joint(name).qpos[:]=q
            self.data.ctrl[arm.aids]=arm.targets
        self.home_qpos=self.data.qpos.copy()
        for arm in self.arms.values():
            arm.home_qpos=self.home_qpos.copy()
        self.qadr=np.concatenate([arm.qadr for arm in self.arms.values()])
        self.limits=np.concatenate([arm.limits for arm in self.arms.values()])
        first=self.arms['Left']
        self.camera_to_base=first.camera_to_base
        self.home=(first.home+self.arms['Right'].home)/2
        self.shoulder_home=(first.shoulder_home+self.arms['Right'].shoulder_home)/2
        self.home_rot=first.home_rot
        self.joint_speed,self.linear_speed,self.angular_speed=first.joint_speed,first.linear_speed,first.angular_speed
        mujoco.mj_forward(self.model,self.data)

    @property
    def targets(self):
        return np.concatenate([arm.targets for arm in self.arms.values()])

    @property
    def command_speeds(self):
        return np.concatenate([arm.command_speeds for arm in self.arms.values()])

    @property
    def neutral(self):
        values={side:arm.neutral for side,arm in self.arms.items()}
        return values if any(values.values()) else None

    @property
    def desired(self):
        return None if all(arm.desired is None for arm in self.arms.values()) else self.targets

    def calibrate(self,sample):
        for side,arm in self.arms.items():
            hand=sample.get('hands',{}).get(side,{})
            if hand.get('valid'):
                arm.calibrate(hand)
        self.align_hand_separation()

    def align_hand_separation(self):
        left,right=self.arms['Left'],self.arms['Right']
        if not all(arm.neutral and 'wrist_position_m' in arm.neutral for arm in (left,right)):
            return
        if self.robot_hand=='brainco':
            # One rigid camera origin preserves actual inter-hand separation;
            # independent offsets/gains distort approach and clapping motions.
            wrist_mean=(np.asarray(left.neutral['wrist_position_m'])+np.asarray(right.neutral['wrist_position_m']))/2
            origin=(left.wrist_home+right.wrist_home)/2-self.scale*self.camera_to_base.apply(wrist_mean)
            for arm in (left,right):arm.tracking_origin=origin.copy()
            return
        width=abs(left.neutral['wrist_position_m'][0]-right.neutral['wrist_position_m'][0])
        # Normalize the initial human hand spacing to the robot shoulder/wrist
        # spacing. Avoid amplifying a calibration with already-overlapping hands.
        gain=np.clip(abs(left.wrist_home[1]-right.wrist_home[1])/width,.25,3.) if width>=.12 else 1.
        for arm in (left,right):
            arm.translation_gain[0]=gain

    def accept(self,sample):
        # Calibrate both newly visible wrists before applying separation gain.
        if self.auto_calibrate and sample.get('valid'):
            for side,arm in self.arms.items():
                hand=sample.get('hands',{}).get(side,{})
                if hand.get('valid') and arm.neutral is None:
                    arm.calibrate(hand)
        self.align_hand_separation()
        for side,arm in self.arms.items():
            hand=sample.get('hands',{}).get(side,{})
            if sample.get('valid') and hand.get('valid'):
                if arm.neutral is None:
                    if not self.auto_calibrate:
                        arm.hold()
                        continue
                    arm.calibrate(hand)
                arm.accept(hand)
            elif sample.get('fingers_valid') and hand.get('fingers_valid') and arm.tracking_mode=='hands':
                arm.accept({**hand,'valid':False})
            else:
                arm.hold()

    def retarget(self,sample):
        if not all(sample.get('hands',{}).get(side,{}).get('valid') for side in self.arms):
            raise ValueError('Both hands must be visible while teaching a two-arm gesture')
        return np.concatenate([arm.retarget(sample['hands'][side]) for side,arm in self.arms.items()])

    def command_joints(self,joints):
        joints=np.asarray(joints,float)
        if joints.shape!=(len(self.names),) or not np.isfinite(joints).all():
            raise ValueError(f'Expected {len(self.names)} finite two-arm commands')
        offset=0
        for arm in self.arms.values():
            arm.command_joints(joints[offset:offset+len(arm.names)])
            offset+=len(arm.names)

    def hold(self):
        for arm in self.arms.values():
            arm.hold()

    def update_tracked_objects(self, objects):
        """Move detected RGB-D cubes into the robot-base frame."""
        left = self.arms['Left']
        if left.neutral:
            anchor = left.neutral.get('wrist_position_m', left.neutral.get('position_m'))
            origin = left.wrist_home-left.scale*left.camera_to_base.apply(np.asarray(anchor,float))
        else:
            origin = self.home-left.scale*left.camera_to_base.apply(np.array([0.,0.,.5]))
        for color, body_id in self.object_body_ids.items():
            mocap_id = int(self.model.body_mocapid[body_id])
            if mocap_id >= 0:
                self.data.mocap_pos[mocap_id] = np.array([0.,0.,-5.])
        for item in objects or ():
            color = item.get('color')
            if color not in self.object_body_ids or not item.get('valid', True):
                continue
            point = np.asarray(item.get('position_m'), float)
            if point.shape != (3,) or not np.isfinite(point).all():
                continue
            body_id = self.object_body_ids[color]
            mocap_id = int(self.model.body_mocapid[body_id])
            if mocap_id < 0:
                continue
            self.data.mocap_pos[mocap_id] = origin + left.scale*left.camera_to_base.apply(point)
            self.data.mocap_quat[mocap_id] = np.array([1.,0.,0.,0.])
        mujoco.mj_forward(self.model, self.data)

    def step(self,dt):
        timestep=self.model.opt.timestep
        steps=max(0,round(min(dt,.05)/timestep))
        for _ in range(steps):
            for arm in self.arms.values():
                if arm.desired is not None:
                    arm.targets+=np.clip(arm.desired-arm.targets,-arm.command_speeds*timestep,arm.command_speeds*timestep)
                self.data.ctrl[arm.aids]=arm.targets
            mujoco.mj_step(self.model,self.data)
        for arm in self.arms.values():
            arm.target_p,arm.target_r=arm._fk(arm.targets)
        return steps*timestep

    def reset(self):
        mujoco.mj_resetData(self.model,self.data)
        self.data.qpos[:]=self.home_qpos
        for arm in self.arms.values():
            arm.targets=self.home_qpos[arm.qadr].copy()
            arm.ik_seed=arm.targets.copy()
            arm.neutral=arm.desired=None
            if self.robot_hand=='brainco':
                arm.tracking_origin=arm.last_wrist_measurement=None
                from scipy.spatial.transform import Rotation
                arm.orientation_offset=Rotation.identity()
                arm.clipped=arm.rotation_limited=False
                arm.ik_reachable=True
                arm.elbow_tracking_source='held_no_hand'
                arm.arm_translation_held=True
                arm.last_recovery_target=None
                arm.recovery_attempted=False
                arm.position_priority_active=False
                arm.pose_rotation_weight=.18
                arm.priority_target=None
            self.data.ctrl[arm.aids]=arm.targets
        mujoco.mj_forward(self.model,self.data)

    def state(self):
        states={side:arm.state() for side,arm in self.arms.items()}
        return dict(robot_joint_names=self.names,robot_target_joints_rad=self.targets,
                    robot_actual_joints_rad=self.data.qpos[self.qadr].copy(),
                    robot_actual_joint_velocity_rad_s=np.concatenate([s['robot_actual_joint_velocity_rad_s'] for s in states.values()]),
                    robot_qpos=self.data.qpos.copy(),robot_qvel=self.data.qvel.copy(),
                    robot_sim_time_s=float(self.data.time),robot_arms=states,
                    ik_reachable=all(s['ik_reachable'] for s in states.values()),
                    target_clipped=any(s['target_clipped'] for s in states.values()))

    def replay_target(self,sample):
        self.command_joints(sample['robot_target_joints_rad'])
