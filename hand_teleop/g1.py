"""Installed Unitree G1 MJCF, fixed base, one 7-DOF arm with selectable articulated hands.

The source XML and meshes are read only; modifications exist in memory.
"""
from pathlib import Path
import copy
import xml.etree.ElementTree as ET
import numpy as np
import mujoco
from scipy.spatial.transform import Rotation
from .simulation import HandSimulation
from .geometry import JOINT_NAMES
from .model import model_xml
from .inspire import attach_ftp

DEFAULT_G1 = Path('/home/ghost/Monster_ws/src/unitree_ros/robots/g1_description/g1_29dof_with_hand.xml')


class G1Simulation(HandSimulation):
    backend_id = 'unitree_g1_single_arm_hand_v2'

    def __init__(self,side='Right',scale=.5,path=None,robot_hand='g1',tracking_mode='full-arm',motion_profile='imitation'):
        if motion_profile not in ('imitation','source'):
            raise ValueError('motion_profile must be imitation or source')
        self.motion_profile=motion_profile
        self.tracking_mode=tracking_mode
        if robot_hand not in ('g1','five','inspire','sharpa'):
            raise ValueError('robot_hand must be g1, five, inspire or sharpa')
        self.robot_hand=robot_hand
        self.backend_id='unitree_g1_single_arm_five_finger_v1' if robot_hand=='five' else type(self).backend_id
        if robot_hand=='inspire':
            self.backend_id='unitree_g1_single_arm_inspire_ftp_v1'
        if robot_hand=='sharpa':
            self.backend_id='unitree_g1_single_arm_sharpa_wave_v1'
        self.hand_mimic=[]
        self.source_path = Path(path or DEFAULT_G1).resolve()
        root = ET.parse(self.source_path).getroot()
        self.side,self.prefix=side,side.lower()
        # Extract exactly one shoulder subtree, preserving its original world
        # transform at zero waist angles. No torso/legs/opposite arm in the model.
        selected=None
        def locate(body,parent_p,parent_r):
            nonlocal selected
            p=parent_p+parent_r.apply(np.fromstring(body.get('pos','0 0 0'),sep=' '))
            quat=np.fromstring(body.get('quat','1 0 0 0'),sep=' ')
            r=parent_r*Rotation.from_quat(quat[[1,2,3,0]])
            if body.get('name')==f'{self.prefix}_shoulder_pitch_link':
                selected=copy.deepcopy(body)
                selected.set('pos',' '.join(map(str,p)))
                selected.set('quat',' '.join(map(str,r.as_quat()[[3,0,1,2]])))
            for child in body.findall('body'):
                locate(child,p,r)
        for body in root.findall('./worldbody/body'):
            locate(body,np.zeros(3),Rotation.identity())
        if selected is None:
            raise ValueError('Selected G1 shoulder subtree is missing')
        for world in list(root.findall('worldbody')):
            root.remove(world)
        ET.SubElement(root,'worldbody').append(selected)
        if robot_hand in ('five','inspire','sharpa'):
            wrist=selected.find(f".//body[@name='{self.prefix}_wrist_yaw_link']")
            for child in list(wrist):
                if child.tag=='body' and '_hand_' in child.get('name',''):
                    wrist.remove(child)
                elif child.tag=='geom' and '_hand_palm_' in child.get('mesh',''):
                    wrist.remove(child)
        if robot_hand=='inspire':
            self.hand_source_path,inspire_names,self.hand_mimic,inspire_speeds=attach_ftp(root,wrist,self.source_path.parent,self.prefix)
        if robot_hand=='sharpa':
            from .sharpa import attach_sharpa,slim_arm_visuals
            self.hand_source_path,sharpa_names,sharpa_actuators,self.sharpa_rest_angles=attach_sharpa(root,wrist,self.prefix)
            slim_arm_visuals(selected)
            root.set('model',f'G1 {side} arm - Sharpa Wave hand')
        if robot_hand=='five':
            palm=ET.fromstring(model_xml(side)).find("./worldbody/body[@name='robot_hand']")
            palm.remove(palm.find('freejoint'))
            palm.set('pos','.075 0 0')
            # Prototype +Y points along G1 wrist +X; +X toward index side (+Z).
            orientation=Rotation.from_matrix([[0,1,0],[0,0,1],[1,0,0]])
            palm.set('quat',' '.join(map(str,orientation.as_quat()[[3,0,1,2]])))
            for body in [palm,*palm.findall('.//body')]:
                body.set('name',f"{self.prefix}_hand_{body.get('name')}")
            for joint in palm.findall('.//joint'):
                joint.set('name',f"{self.prefix}_hand_{joint.get('name')}_joint")
            for geom in palm.findall('.//geom'):
                geom.set('group','1')
                geom.set('density','700')
                if geom.get('rgba') is None:
                    geom.set('rgba','.25 .7 .8 1')
            ET.SubElement(palm,'site',name='controlled_palm',pos='0 0 0',size='.005',rgba='0 .8 .9 1')
            wrist.append(palm)
        used_meshes={g.get('mesh') for g in selected.findall('.//geom') if g.get('mesh')}
        for asset in root.findall('asset'):
            for mesh in list(asset.findall('mesh')):
                if mesh.get('name') not in used_meshes:
                    asset.remove(mesh)
        for sensor in list(root.findall('sensor')):
            root.remove(sensor)
        root.find('compiler').set('meshdir',str(self.source_path.parent/'meshes'))
        root.find('compiler').set('autolimits','true')
        for body in root.findall('.//body'):
            for joint in list(body.findall('joint')):
                if joint.get('type') == 'free':
                    body.remove(joint)
        for geom in root.findall('.//geom'):
            geom.set('contype','0')
            geom.set('conaffinity','0')
        inspire_joints={j for item in self.hand_mimic for j in item[:2]} | (set(inspire_names) if robot_hand=='inspire' else set())
        if robot_hand=='sharpa':
            inspire_joints.update(sharpa_names)
        for joint in root.findall('.//body/joint'):
            if joint.get('name') in inspire_joints:
                continue
            joint.set('damping','.15' if '_hand_' in joint.get('name','') else '2')
            joint.set('armature','.002' if '_hand_' in joint.get('name','') else '.05')
        for old in list(root.findall('option')):
            root.remove(old)
        ET.SubElement(root,'option',timestep='.002',gravity='0 0 0',integrator='implicitfast')
        world=root.find('worldbody')
        ET.SubElement(world,'light',pos='1 -1 3',dir='-1 1 -2',diffuse='.9 .9 .9')
        ET.SubElement(world,'light',pos='-1 1 2',dir='1 -1 -1',diffuse='.6 .6 .6')
        if robot_hand=='sharpa':
            for light in world.findall('light'):
                light.set('castshadow','false')
                light.set('diffuse','.45 .45 .45')
            visual=ET.SubElement(root,'visual')
            ET.SubElement(visual,'headlight',diffuse='.5 .5 .5',ambient='.3 .3 .3',specular='.1 .1 .1')
        ET.SubElement(world,'geom',type='plane',size='2 2 .01',rgba='.13 .17 .22 1',contype='0',conaffinity='0',group='2')
        self.side=side
        self.prefix=side.lower()
        wrist=root.find(f".//body[@name='{self.prefix}_wrist_yaw_link']")
        if robot_hand=='g1':
            ET.SubElement(wrist,'site',name='controlled_palm',pos='.085 0 0',size='.005',rgba='0 .8 .9 1')
        old=root.find('actuator')
        root.remove(old)
        actuator=ET.SubElement(root,'actuator')
        all_joints={j.get('name'):j for j in root.findall('.//body/joint')}
        for motor in old:
            name=motor.get('joint')
            if name not in all_joints:
                continue
            hand='_hand_' in name
            responsive_wrist=motion_profile=='imitation' and '_wrist_' in name
            ET.SubElement(actuator,'position',name=name,joint=name,
                          kp='6' if hand else '240' if responsive_wrist else '120',
                          kv='.3' if hand else '6' if responsive_wrist else '12',
                          ctrlrange=all_joints[name].get('range'),
                          forcerange=all_joints[name].get('actuatorfrcrange','-25 25'))
        if robot_hand=='five':
            for joint_name in JOINT_NAMES:
                name=f'{self.prefix}_hand_{joint_name}_joint'
                ET.SubElement(actuator,'position',name=name,joint=name,kp='8',kv='.35',
                              ctrlrange=all_joints[name].get('range'),forcerange='-1.2 1.2')
        if robot_hand=='inspire':
            for name in inspire_names:
                ET.SubElement(actuator,'position',name=name,joint=name,
                              kp='12' if motion_profile=='imitation' else '8',
                              kv='.18' if motion_profile=='imitation' else '.35',
                              ctrlrange=all_joints[name].get('range'),forcerange='-10 10')
        if robot_hand=='sharpa':
            actuator.extend(sharpa_actuators)
        self.xml=ET.tostring(root,encoding='unicode')
        self.model=mujoco.MjModel.from_xml_string(self.xml)
        self.data=mujoco.MjData(self.model)
        self.kinematic=mujoco.MjData(self.model)
        arm=['shoulder_pitch','shoulder_roll','shoulder_yaw','elbow','wrist_roll','wrist_pitch','wrist_yaw']
        hand=['hand_thumb_0','hand_thumb_1','hand_thumb_2','hand_index_0','hand_index_1','hand_middle_0','hand_middle_1']
        if robot_hand=='five':
            hand=['hand_'+name for name in JOINT_NAMES]
        self.names=[f'{self.prefix}_{n}_joint' for n in arm+hand]
        if robot_hand=='inspire':
            self.names=self.names[:7]+inspire_names
        if robot_hand=='sharpa':
            self.names=self.names[:7]+sharpa_names
        ids=[mujoco.mj_name2id(self.model,mujoco.mjtObj.mjOBJ_JOINT,n) for n in self.names]
        self.qadr=self.model.jnt_qposadr[ids]
        self.vadr=self.model.jnt_dofadr[ids]
        self.aids=np.array([mujoco.mj_name2id(self.model,mujoco.mjtObj.mjOBJ_ACTUATOR,n) for n in self.names])
        self.limits=self.model.jnt_range[ids]
        self.palm_site=mujoco.mj_name2id(self.model,mujoco.mjtObj.mjOBJ_SITE,'controlled_palm')
        self.elbow_body=mujoco.mj_name2id(self.model,mujoco.mjtObj.mjOBJ_BODY,f'{self.prefix}_elbow_link')
        self.shoulder_body=mujoco.mj_name2id(self.model,mujoco.mjtObj.mjOBJ_BODY,f'{self.prefix}_shoulder_pitch_link')
        self.scale,self.joint_speed=scale,1.5
        self.translation_gain=np.ones(3)
        self.command_speeds=np.full(len(self.names),1.5)
        self.command_speeds[4:7]=4.
        if robot_hand=='inspire':
            self.command_speeds[7:]=[inspire_speeds[n] for n in inspire_names]
        self.source_command_speeds=self.command_speeds.copy()
        if motion_profile=='imitation':
            self.command_speeds[:4]=2.5
            self.command_speeds[4:7]=6.
            if robot_hand=='inspire':
                # Visual imitation may exceed the source finger speed of
                # 1 rad/s. This profile must not be used as a hardware limit.
                self.command_speeds[7:]=4.
            if robot_hand=='sharpa':
                self.command_speeds[7:]=4.
        self.linear_speed,self.angular_speed=.2,1.5
        # Sharpa follows the camera pose with a deliberately human-scale slew rate.
        # The previous limits made a valid frame produce an abrupt jump, while
        # invalid frames were held in place and looked like a frozen simulation.
        if robot_hand=='sharpa':
            self.command_speeds[:4]=.9
            self.command_speeds[4:7]=1.4
            self.command_speeds[7:]=1.8
            self.linear_speed,self.angular_speed=.08,.75
        # Camera right→robot -Y, camera down→robot -Z, forward→robot +X.
        self.camera_to_base=Rotation.from_matrix([[0,0,1],[-1,0,0],[0,-1,0]])
        if robot_hand=='sharpa':
            from .sharpa import FIRST_PERSON_ELEVATION
            # Use the same optical axes as the default virtual observer. A
            # tilted view with horizontal control axes can show the opposite
            # surface even when the world-space palm normal was mapped right.
            self.camera_to_base=Rotation.from_euler('y',-FIRST_PERSON_ELEVATION,degrees=True)*self.camera_to_base
        self.reset()

    def _fk(self,q):
        self.kinematic.qpos[:]=self.home_qpos
        self.kinematic.qpos[self.qadr]=q
        for dependent,source,multiplier,offset in self.hand_mimic:
            self.kinematic.joint(dependent).qpos[0]=offset+multiplier*self.kinematic.joint(source).qpos[0]
        mujoco.mj_forward(self.model,self.kinematic)
        return self.kinematic.site_xpos[self.palm_site].copy(),Rotation.from_matrix(
            self.kinematic.site_xmat[self.palm_site].reshape(3,3))

    def reset(self):
        mujoco.mj_resetData(self.model,self.data)
        # Bent elbows keep the initial arm away from a straight-arm singularity.
        for side in (self.prefix,):
            for suffix,value in [('shoulder_pitch',-.3),('shoulder_roll',.15 if side=='left' else -.15),('elbow',1.0)]:
                jid=mujoco.mj_name2id(self.model,mujoco.mjtObj.mjOBJ_JOINT,f'{side}_{suffix}_joint')
                self.data.qpos[self.model.jnt_qposadr[jid]]=value
        if self.robot_hand=='five':
            self.data.qpos[self.qadr[7]]=-.85
        self.home_qpos=self.data.qpos.copy()
        for a in range(self.model.nu):
            jid=self.model.actuator_trnid[a,0]
            self.data.ctrl[a]=self.data.qpos[self.model.jnt_qposadr[jid]]
        self.targets=self.data.qpos[self.qadr].copy()
        self.ik_seed=self.targets.copy()
        self.home,self.home_rot=self._fk(self.targets)
        self.shoulder_home=self.kinematic.xpos[self.shoulder_body].copy()
        self.elbow_home=self.kinematic.xpos[self.elbow_body].copy()
        self.wrist_home=self.kinematic.body(f'{self.prefix}_wrist_yaw_link').xpos.copy()
        self.target_p,self.target_r=self.home.copy(),self.home_rot
        self.workspace_low=self.home-np.array([.22,.22,.22])
        self.workspace_high=self.home+np.array([.22,.22,.22])
        self.neutral,self.desired=None,None
        self.clipped=False
        self.ik_reachable=True
        self.rotation_limited=False
        self.last_wrist_measurement=None
        self.ik_position_error=self.ik_orientation_error=0.
        mujoco.mj_forward(self.model,self.data)

    def finger_targets(self,human,model_points=None):
        h=np.asarray(human,float)
        if h.shape!=(20,) or not np.isfinite(h).all():
            raise ValueError('Expected 20 finite human finger estimates')
        if self.robot_hand=='five':
            return np.clip(h,self.limits[7:,0],self.limits[7:,1])
        if self.robot_hand=='sharpa':
            from .sharpa import finger_targets,refine_thumb
            targets=finger_targets(h,self.prefix,self.names[7:],self.limits[7:],self.sharpa_rest_angles)
            if model_points is not None:
                try:
                    targets=refine_thumb(self,targets,model_points)
                except ValueError:
                    pass
            return targets
        if self.robot_hand=='inspire':
            # Fit each coupled finger to the measured proximal/distal bends.
            thumb_flex=np.dot([1.,.8024,.8024*.9487],h[1:4])/np.dot([1.,.8024,.8024*.9487],[1.,.8024,.8024*.9487])
            values={f'{self.prefix}_thumb_1_joint':np.clip((h[0]+1.2)/1.2,0,1)*1.1641,
                    f'{self.prefix}_thumb_2_joint':thumb_flex}
            for i,finger in enumerate(['index','middle','ring','little'],start=1):
                values[f'{self.prefix}_{finger}_1_joint']=(h[4*i+1]+1.0843*(h[4*i+2]+h[4*i+3]))/(1+1.0843**2)
            return np.clip([values[n] for n in self.names[7:]],self.limits[7:,0],self.limits[7:,1])
        # Ring/little and independent index/middle spread have no G1 counterpart.
        thumb=np.array([np.clip((-h[0]-.5),-1.,1.),-h[1],-.5*(h[2]+h[3])])
        fingers=np.array([h[5],.5*(h[6]+h[7]),h[9],.5*(h[10]+h[11])])
        if self.side=='Left':
            thumb[1:]*=-1
            fingers*=-1
        return np.clip(np.r_[thumb,fingers],self.limits[7:,0],self.limits[7:,1])

    def calibrate(self,sample):
        if self.tracking_mode=='full-arm' and not sample.get('arm_valid'):
            raise ValueError('Show the full shoulder, elbow, wrist and hand before teaching')
        super().calibrate(sample)
        if sample.get('wrist_position_m') is not None:
            self.neutral['wrist_position_m']=np.asarray(sample['wrist_position_m']).tolist()
        if sample.get('arm_valid'):
            self.neutral['arm_camera_m']=np.asarray(sample['arm_camera_m']).tolist()
        self.ik_seed=self.targets.copy()
        self.last_wrist_measurement=None

    def retarget(self,sample):
        if self.tracking_mode=='hands':
            return self.retarget_hand(sample)
        if not sample.get('valid') or not sample.get('arm_valid') or self.neutral is None or sample.get('side')!=self.side:
            raise ValueError('G1 retargeting requires a valid calibrated selected hand')
        arm=np.asarray(sample['arm_camera_m'])
        initial=np.asarray(self.neutral['arm_camera_m'])
        upper,upper0=arm[1]-arm[0],initial[1]-initial[0]
        fore=np.asarray(sample['palm_position_m'])-arm[1]
        fore0=np.asarray(self.neutral['position_m'])-initial[1]
        if (not np.isfinite(arm).all() or not np.isfinite(fore).all()
            or not .10<np.linalg.norm(upper)<.55 or not .07<np.linalg.norm(fore)<.65):
            self.ik_reachable=False
            self.clipped=True
            return self.ik_seed.copy()
        robot_upper=self.elbow_home-self.shoulder_home
        robot_fore=self.home-self.elbow_home
        def relative_direction(base,current,neutral):
            length=np.linalg.norm(base)
            delta=self.camera_to_base.apply(current/np.linalg.norm(current)-neutral/np.linalg.norm(neutral))
            direction=base/length+self.scale*delta
            return direction/max(np.linalg.norm(direction),1e-8)*length
        elbow_target=self.shoulder_home+relative_direction(robot_upper,upper,upper0)
        p=elbow_target+relative_direction(robot_fore,fore,fore0)
        rotation=Rotation.from_quat(sample['palm_quaternion_xyzw'])
        if self.robot_hand=='sharpa':
            # Sharpa's authored palm frame is mounted in a rotated G1 wrist.
            # Map *relative to the calibrated human pose* so the first visible
            # palm is the robot neutral palm instead of applying raw camera
            # axes directly and exposing the back of the hand.
            neutral_base=self.camera_to_base*Rotation.from_quat(self.neutral['quaternion_xyzw'])
            current_base=self.camera_to_base*rotation
            r=self.home_rot*neutral_base.inv()*current_base
        else:
            r=self.camera_to_base*rotation*Rotation.from_quat(
                self.neutral['quaternion_xyzw']).inv()*self.camera_to_base.inv()*self.home_rot
        clipped_p=np.clip(p,self.workspace_low,self.workspace_high)
        self.clipped=bool(np.any(p!=clipped_p))
        q=self.ik_seed.copy()
        jp,jr,je=[np.zeros((3,self.model.nv)) for _ in range(3)]
        for _ in range(18):
            actual,rotation=self._fk(q)
            dp=clipped_p-actual
            dr=(r*rotation.inv()).as_rotvec()
            de=elbow_target-self.kinematic.xpos[self.elbow_body]
            if np.linalg.norm(dp)<.003 and np.linalg.norm(dr)<.04 and np.linalg.norm(de)<.015:
                break
            mujoco.mj_jacSite(self.model,self.kinematic,jp,jr,self.palm_site)
            mujoco.mj_jacBody(self.model,self.kinematic,je,None,self.elbow_body)
            jac=np.vstack([jp[:,self.vadr[:7]],.25*jr[:,self.vadr[:7]],.6*je[:,self.vadr[:7]]])
            error=np.r_[dp,.25*dr,.6*de]
            dq=jac.T@np.linalg.solve(jac@jac.T+.002*np.eye(9),error)
            q[:7]=np.clip(q[:7]+np.clip(dq,-.12,.12),self.limits[:7,0],self.limits[:7,1])
        actual,rotation=self._fk(q)
        self.ik_position_error=float(np.linalg.norm(clipped_p-actual))
        self.ik_orientation_error=float((r*rotation.inv()).magnitude())
        self.ik_elbow_error=float(np.linalg.norm(elbow_target-self.kinematic.xpos[self.elbow_body]))
        self.ik_reachable=not self.clipped and self.ik_position_error<.035 and self.ik_orientation_error<.35 and self.ik_elbow_error<.08
        if not self.ik_reachable:
            q[:7]=self.ik_seed[:7]
        q[7:]=self.finger_targets(sample['human_joints_rad'],sample.get('landmarks_control_m',sample.get('landmarks_model_m')))
        self.ik_seed=q.copy()
        return q

    def retarget_hand(self,sample):
        """Position controls arm posture; orientation is solved mainly at wrists."""
        if not sample.get('valid') or self.neutral is None or sample.get('side')!=self.side:
            raise ValueError('A calibrated valid palm is required')
        rotation=Rotation.from_quat(sample['palm_quaternion_xyzw'])
        neutral_rotation=Rotation.from_quat(self.neutral['quaternion_xyzw'])
        # Sharpa's controlled site uses the same little->index / wrist->middle
        # frame as the observed landmarks. Map it relative to the first valid
        # pose so the authored hand mesh starts on the same palm side as the
        # user's calibrated hand.
        if self.robot_hand=='sharpa':
            neutral_base=self.camera_to_base*neutral_rotation
            current_base=self.camera_to_base*rotation
            r=self.home_rot*neutral_base.inv()*current_base
        else:
            r=self.home_rot*neutral_rotation.inv()*rotation
        if sample.get('wrist_position_m') is not None and 'wrist_position_m' in self.neutral:
            displacement=np.asarray(sample['wrist_position_m'])-np.asarray(self.neutral['wrist_position_m'])
        else:
            displacement=np.asarray(sample['palm_position_m'])-np.asarray(self.neutral['position_m'])
        if not np.isfinite(displacement).all() or np.linalg.norm(displacement)>1.:
            raise ValueError('Invalid wrist displacement')
        if sample.get('wrist_position_m') is not None:
            self.last_wrist_measurement=np.asarray(sample['wrist_position_m']).copy()
        wrist=self.wrist_home+self.scale*self.camera_to_base.apply(self.translation_gain*displacement)
        bounded=np.clip(wrist,self.wrist_home-.22,self.wrist_home+.22)
        self.clipped=bool(np.any(bounded!=wrist))
        wrist_id=self.model.body(f'{self.prefix}_wrist_yaw_link').id
        # Derive a repeatable arm posture from translation alone. In particular,
        # pure palm flips must not repeatedly redistribute elbow/shoulder angles.
        reference=self.targets.copy()
        reference[:7]=self.home_qpos[self.qadr[:7]]
        jp,jr=np.zeros((3,self.model.nv)),np.zeros((3,self.model.nv))
        for _ in range(24):
            self._fk(reference)
            error=bounded-self.kinematic.xpos[wrist_id]
            if np.linalg.norm(error)<.0015:
                break
            mujoco.mj_jacBody(self.model,self.kinematic,jp,None,wrist_id)
            jac=jp[:,self.vadr[:4]]
            dq=jac.T@np.linalg.solve(jac@jac.T+.0001*np.eye(3),error)
            reference[:4]=np.clip(reference[:4]+np.clip(dq,-.12,.12),self.limits[:4,0],self.limits[:4,1])
        q=self.ik_seed.copy()
        # Wrist rotation has low cost; moving shoulder/elbow away from the
        # translation-derived posture has high cost. This suppresses arm wandering.
        penalty=np.diag([.12]*4+[.002]*3)
        for _ in range(36):
            _,actual_rotation=self._fk(q)
            dp=bounded-self.kinematic.xpos[wrist_id]
            dr=(r*actual_rotation.inv()).as_rotvec()
            mujoco.mj_jacBody(self.model,self.kinematic,jp,jr,wrist_id)
            jac=np.vstack([jp[:,self.vadr[:7]],.2*jr[:,self.vadr[:7]],penalty])
            error=np.r_[dp,.2*dr,penalty@(reference[:7]-q[:7])]
            dq=np.linalg.solve(jac.T@jac+.00005*np.eye(7),jac.T@error)
            q[:7]=np.clip(q[:7]+np.clip(dq,-.12,.12),self.limits[:7,0],self.limits[:7,1])
            if np.max(np.abs(dq))<.0002:
                break
        actual,actual_rotation=self._fk(q)
        self.ik_position_error=float(np.linalg.norm(bounded-self.kinematic.xpos[wrist_id]))
        self.ik_orientation_error=float((r*actual_rotation.inv()).magnitude())
        self.ik_elbow_error=0.
        position_ok=not self.clipped and self.ik_position_error<.035
        self.ik_reachable=position_ok and self.ik_orientation_error<.35
        self.rotation_limited=position_ok and not self.ik_reachable
        # A workspace boundary is a saturation, not a tracking failure. Keep
        # the best bounded pose and continue responding along reachable axes.
        q[7:]=self.finger_targets(sample['human_joints_rad'],sample.get('landmarks_control_m',sample.get('landmarks_model_m')))
        self.ik_seed=q.copy()
        return q

    def accept(self,sample):
        if not sample.get('valid') and sample.get('fingers_valid') and self.tracking_mode=='hands':
            # Hold the current arm command; closing/opening fingers does not
            # require an invented palm position or a previous calibration.
            try:
                if sample.get('orientation_valid') and self.neutral is not None and getattr(self,'last_wrist_measurement',None) is not None:
                    held={**sample,'valid':True,'wrist_position_m':self.last_wrist_measurement.copy(),
                          'palm_position_m':self.neutral['position_m'],'wrist_position_held':True}
                    self.desired=self.retarget_hand(held)
                else:
                    self.desired=np.r_[self.targets[:7],self.finger_targets(sample['human_joints_rad'],sample.get('landmarks_control_m',sample.get('landmarks_model_m')))]
            except (ValueError,KeyError):
                self.hold()
            return
        try:
            self.desired=self.retarget(sample)
        except ValueError:
            self.hold()

    def command_joints(self,joints):
        q=np.asarray(joints,float)
        if q.shape!=(len(self.names),) or not np.isfinite(q).all():
            raise ValueError(f'Expected {len(self.names)} finite arm/hand joint commands')
        self.desired=np.clip(q,self.limits[:,0],self.limits[:,1])

    def step(self,dt):
        steps=max(0,round(min(dt,.05)/self.model.opt.timestep))
        for _ in range(steps):
            if self.desired is not None:
                self.targets+=np.clip(self.desired-self.targets,-self.command_speeds*.002,self.command_speeds*.002)
            self.data.ctrl[self.aids]=self.targets
            mujoco.mj_step(self.model,self.data)
        self.target_p,self.target_r=self._fk(self.targets)
        return steps*self.model.opt.timestep

    def state(self):
        spatial_velocity=np.zeros(6)
        mujoco.mj_objectVelocity(self.model,self.data,mujoco.mjtObj.mjOBJ_SITE,self.palm_site,spatial_velocity,0)
        return {'robot_joint_names':self.names,'robot_target_joints_rad':self.targets.copy(),
                'robot_actual_joints_rad':self.data.qpos[self.qadr].copy(),
                'robot_actual_joint_velocity_rad_s':self.data.qvel[self.vadr].copy(),
                'robot_target_position_m':self.target_p.copy(),'robot_target_quaternion_xyzw':self.target_r.as_quat(),
                'robot_actual_position_m':self.data.site_xpos[self.palm_site].copy(),
                'robot_actual_quaternion_xyzw':Rotation.from_matrix(self.data.site_xmat[self.palm_site].reshape(3,3)).as_quat(),
                'robot_actual_linear_velocity_m_s':spatial_velocity[3:].copy(),
                'robot_actual_angular_velocity_rad_s':spatial_velocity[:3].copy(),
                'robot_passive_joint_names':[item[0] for item in self.hand_mimic],
                'robot_passive_joint_angles_rad':np.array([self.data.joint(item[0]).qpos[0] for item in self.hand_mimic]),
                'robot_passive_joint_velocity_rad_s':np.array([self.data.joint(item[0]).qvel[0] for item in self.hand_mimic]),
                'robot_qpos':self.data.qpos.copy(),'robot_qvel':self.data.qvel.copy(),
                'robot_sim_time_s':float(self.data.time),'target_clipped':self.clipped,
                'ik_reachable':self.ik_reachable,'rotation_limited':getattr(self,'rotation_limited',False),
                'ik_position_error_m':self.ik_position_error,
                'ik_orientation_error_rad':self.ik_orientation_error,
                'ik_elbow_error_m':getattr(self,'ik_elbow_error',0),
                'robot_arm_base_m':np.array([self.data.xpos[self.shoulder_body],self.data.xpos[self.elbow_body],self.data.site_xpos[self.palm_site]])}

    def replay_target(self,sample):
        self.command_joints(sample['robot_target_joints_rad'])
