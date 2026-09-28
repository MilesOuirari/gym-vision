"""BrainCo RevoArm + Revo3: source kinematics, local simulation controllers."""
import copy
from pathlib import Path
import xml.etree.ElementTree as ET
import mujoco
import numpy as np
from scipy.spatial.transform import Rotation
from scipy.optimize import lsq_linear
from .g1 import G1Simulation
from .geometry import palm_frame, finger_angles, FINGERS

MODEL_DIR=Path(__file__).resolve().parents[1]/'assets/brainco-description'
SOURCE=MODEL_DIR/'revoarm_system/mjcf/revoarm_bimanual_revo3.xml'
VIEW_ELEVATION=-35.


def add_shoulder_support(root):
    """A fixed visualization mount makes the shoulder attachments explicit."""
    world=root.find('worldbody')
    mount=ET.SubElement(world,'body',name='brainco_shoulder_mount')
    for name,ends,radius in [
        ('crossbar',[.0055,-.10424,.611963,.0055,.10424,.611963],.028),
        ('post',[.0055,0,.07,.0055,0,.611963],.024),
        ('foot',[-.14,0,.07,.14,0,.07],.024)]:
        ET.SubElement(mount,'geom',name='mount_'+name,type='capsule',fromto=' '.join(map(str,ends)),
                      size=str(radius),rgba='.13 .18 .24 1',group='2',contype='0',conaffinity='0')
    ET.SubElement(world,'geom',name='mount_floor',type='plane',pos='0 0 .04',size='2 2 .02',
                  rgba='.12 .15 .20 1',group='2',contype='0',conaffinity='0')


def landmarks(model,data,side):
    points=[data.body(side+'_hand_base_link').xpos.copy()]
    for finger in FINGERS:
        # MPR is the fixed metacarpal base. MCP is offset downstream of the
        # spread hinge; using it as a palm anchor makes finger spread rotate the
        # reference frame itself and corrupt thumb/wrist retargeting.
        links=(['CMP','PIP','DIP'] if finger=='thumb' else ['MPR','PIP','DIP'])
        points.extend(data.body(f'{side}_{finger}_{link}_Link').xpos.copy() for link in links)
        points.append(data.body(f'{side}_{finger}_tip_Link').xpos.copy())
    return np.array(points)


class BrainCoSimulation(G1Simulation):
    """Seven-joint arm follows wrist pose with all arm joints available to IK."""
    backend_id='brainco_revoarm_revo3_single_v1'

    def __init__(self,side='Right',scale=1.,path=None,robot_hand='brainco',tracking_mode='hands',motion_profile='imitation'):
        if not SOURCE.exists():
            raise FileNotFoundError('BrainCo assets missing; run scripts/fetch_brainco.sh')
        self.side,self.prefix=side,side.lower()
        self.robot_hand='brainco'
        self.arm_dof=7
        self.tracking_mode,self.motion_profile=tracking_mode,motion_profile
        self.source_path=self.hand_source_path=SOURCE
        self.hand_mimic=[]
        root=ET.parse(SOURCE).getroot()
        selected=copy.deepcopy(root.find(f".//body[@name='{self.prefix}_base_link']"))
        p=np.fromstring(selected.get('pos'),sep=' ')+[0,0,.65]
        selected.set('pos',' '.join(map(str,p)))
        world=root.find('worldbody');world.clear();world.append(selected)
        root.set('model',f'BrainCo RevoArm + Revo3 {side}')
        for geom in root.findall('.//body/geom'):
            geom.set('contype','0');geom.set('conaffinity','0')
        used={g.get('mesh') for g in selected.findall('.//geom')}
        for mesh in list(root.find('asset')):
            if mesh.get('name') not in used:
                root.find('asset').remove(mesh)
            else:
                mesh.set('file',str((SOURCE.parent/mesh.get('file')).resolve()))
        # Namespace even shared material/default names before combining sides.
        rename={e.get('name'):self.prefix+'_brainco_'+e.get('name') for e in root.find('asset')}
        classes={e.get('class'):self.prefix+'_brainco_'+e.get('class') for e in root.findall('.//default') if e.get('class')}
        for e in root.iter():
            for key in ('name','mesh','material'):
                if e.get(key) in rename:e.set(key,rename[e.get(key)])
            for key in ('class','childclass'):
                if e.get(key) in classes:e.set(key,classes[e.get(key)])
        root.find('option').attrib.update(timestep='.002',gravity='0 0 0',integrator='implicitfast')
        visual=ET.SubElement(root,'visual')
        ET.SubElement(visual,'global',offwidth='1280',offheight='720')
        ET.SubElement(visual,'headlight',ambient='.3 .3 .3',diffuse='.4 .4 .4',specular='.05 .05 .05')
        ET.SubElement(root.find('asset'),'texture',name=self.prefix+'_sky',type='skybox',builtin='gradient',
                      rgb1='.08 .12 .18',rgb2='.23 .28 .35',width='512',height='3072')
        ET.SubElement(world,'light',pos='1 0 2',dir='-1 0 -1',diffuse='.25 .25 .25',castshadow='false')
        # Establish the canonical frame from source geometry in hand-base local
        # coordinates. This also retains the authored left/right chirality.
        temporary=mujoco.MjModel.from_xml_string(ET.tostring(root,encoding='unicode'))
        td=mujoco.MjData(temporary);mujoco.mj_forward(temporary,td)
        points=landmarks(temporary,td,self.prefix)
        origin,canonical=palm_frame(points)
        base=td.body(self.prefix+'_hand_base_link')
        rotation=Rotation.from_matrix(base.xmat.reshape(3,3))
        self.rest_angles=finger_angles(points)
        hand=selected.find(f".//body[@name='{self.prefix}_hand_base_link']")
        ET.SubElement(hand,'site',name='controlled_palm',pos=' '.join(map(str,rotation.inv().apply(origin-base.xpos))),
                      quat=' '.join(map(str,(rotation.inv()*canonical).as_quat()[[3,0,1,2]])),size='.003',group='5')
        self.names=[j.get('name') for j in selected.findall('.//joint')]
        # Large, non-colliding purple markers make the retargeted finger axes
        # inspectable in the 3-D viewer.  They are attached at each authored
        # finger-joint body origin, so they move with the real mesh instead of
        # becoming a second kinematic skeleton.
        finger_names=set(self.names[7:])
        for body in selected.findall('.//body'):
            for joint in body.findall('joint'):
                name=joint.get('name')
                if name in finger_names:
                    ET.SubElement(body,'geom',name=name+'_marker',type='sphere',pos=joint.get('pos','0 0 0'),
                                  size='.014',rgba='.78 .12 .96 1',group='5',
                                  contype='0',conaffinity='0')
            if body.get('name','').endswith('_tip_Link'):
                ET.SubElement(body,'geom',name=body.get('name')+'_marker',type='sphere',pos='0 0 0',
                              size='.016',rgba='.78 .12 .96 1',group='5',
                              contype='0',conaffinity='0')
        actuator=ET.SubElement(root,'actuator')
        for i,j in enumerate(selected.findall('.//joint')):
            # Source supplies force bounds, but no servos. Gains are prototype
            # choices; all authored joint axes, ranges and inertias are retained.
            ET.SubElement(actuator,'position',name=j.get('name'),joint=j.get('name'),
                          kp=str(450 if i<4 else 160 if i<7 else 4),dampratio='1',ctrlrange=j.get('range'))
        add_shoulder_support(root)
        self.xml=ET.tostring(root,encoding='unicode')
        self.model=mujoco.MjModel.from_xml_string(self.xml)
        self.data=mujoco.MjData(self.model);self.kinematic=mujoco.MjData(self.model)
        self.shoulder_body_name=self.prefix+'_arm_link1'
        self.elbow_body_name=self.prefix+'_arm_link4'
        self.wrist_body_name=self.prefix+'_hand_base_link'
        self.bind_model()
        self.limits=self.model.jnt_range[[self.model.joint(n).id for n in self.names]].copy()
        self.scale,self.joint_speed,self.linear_speed,self.angular_speed=scale,10.,1.,10.
        # The source mesh is light, but high target caps make a visual arm snap
        # and exaggerate camera noise. Keep the imitation profile deliberately
        # slower so the robot has time to follow the calibrated hand pose.
        self.command_speeds=np.r_[[1.5]*4,[2.5]*3,[5.0]*21] if motion_profile=='imitation' else np.full(28,1.5)
        self.camera_to_base=Rotation.from_euler('y',-VIEW_ELEVATION,degrees=True)*Rotation.from_matrix([[0,0,1],[-1,0,0],[0,-1,0]])
        self.translation_gain=np.ones(3)
        # Set during calibration so the user's first palm side becomes the
        # robot's neutral palm side instead of assuming a fixed camera axis.
        self.orientation_offset=Rotation.identity()
        self.reset()

    def bind_model(self):
        ids=[self.model.joint(n).id for n in self.names]
        self.qadr,self.vadr=self.model.jnt_qposadr[ids],self.model.jnt_dofadr[ids]
        self.aids=np.array([self.model.actuator(n).id for n in self.names])
        site=self.prefix+'_controlled_palm' if self.model.nq>28 else 'controlled_palm'
        self.palm_site=self.model.site(site).id
        self.shoulder_body=self.model.body(self.shoulder_body_name).id
        self.elbow_body=self.model.body(self.elbow_body_name).id
        self.wrist_body=self.model.body(self.wrist_body_name).id
        self.finger_bodies=[]
        for finger in FINGERS:
            links=['CMP','PIP','DIP'] if finger=='thumb' else ['MPR','PIP','DIP']
            self.finger_bodies.append([self.model.body(f'{self.prefix}_{finger}_{link}_Link').id for link in links]+[
                self.model.body(f'{self.prefix}_{finger}_tip_Link').id])

    def reset(self):
        mujoco.mj_resetData(self.model,self.data)
        self.data.qpos[self.qadr[:self.arm_dof]]=[-.5,.2,-.3,1.2,-.4,0,0][:self.arm_dof]
        self.home_qpos=self.data.qpos.copy()
        self.targets=self.data.qpos[self.qadr].copy()
        self.data.ctrl[self.aids]=self.targets
        self.ik_seed=self.targets.copy()
        self.home,self.home_rot=self._fk(self.targets)
        self.shoulder_home=self.kinematic.xpos[self.shoulder_body].copy()
        self.elbow_home=self.kinematic.xpos[self.elbow_body].copy()
        self.wrist_home=self.kinematic.xpos[self.wrist_body].copy()
        self.upper_length=float(np.linalg.norm(self.elbow_home-self.shoulder_home))
        self.forearm_length=float(np.linalg.norm(self.wrist_home-self.elbow_home))
        self.target_p,self.target_r=self.home.copy(),self.home_rot
        self.workspace_low,self.workspace_high=self.shoulder_home-.65,self.shoulder_home+.65
        self.neutral=self.desired=self.last_wrist_measurement=None
        self.orientation_offset=Rotation.identity()
        self.tracking_origin=None
        self.ik_reachable=True;self.clipped=self.rotation_limited=False
        self.ik_position_error=self.ik_orientation_error=self.ik_elbow_error=0.
        self.elbow_tracking_source='held_no_hand'
        self.elbow_target=self.elbow_home.copy()
        self.arm_translation_held=True
        self.last_recovery_target=None
        self.recovery_attempted=False
        self.position_priority_active=False
        self.pose_rotation_weight=.18
        self.priority_target=None
        mujoco.mj_forward(self.model,self.data)

    def calibrate(self,sample):
        was_calibrated=self.neutral is not None
        super().calibrate(sample)
        wrist=np.asarray(sample.get('wrist_position_m',sample['palm_position_m']))
        self.tracking_origin=self.wrist_home-self.scale*self.camera_to_base.apply(wrist)
        # Align the robot's authored neutral palm frame to the detected human
        # frame. Future motion is relative to this pose, preserving palm/back
        # orientation even when the camera is mounted at a different angle.
        if not was_calibrated and sample.get('palm_quaternion_xyzw') is not None:
            human_base=self.camera_to_base*Rotation.from_quat(sample['palm_quaternion_xyzw'])
            self.orientation_offset=self.home_rot*human_base.inv()

    def finger_targets(self,human,model_points=None):
        h=np.asarray(human,float)
        if h.shape!=(20,) or not np.isfinite(h).all():raise ValueError('Expected finite finger estimates')
        delta=h-self.rest_angles
        fallback=np.r_[[0,0,max(0,delta[1]),max(0,delta[2]),max(0,delta[3])],delta[4:]]
        # Spread sign follows the source mirrored hinge, determined by the
        # direction fit below whenever landmarks are available.
        if model_points is None:return np.clip(fallback,self.limits[self.arm_dof:,0],self.limits[self.arm_dof:,1])
        points=np.asarray(model_points,float)
        _,human_frame=palm_frame(points)
        observed=np.concatenate([np.diff(points[list(ids)],axis=0) for ids in FINGERS.values()])
        lengths=np.linalg.norm(observed,axis=1)
        if not np.isfinite(observed).all() or min(lengths)<.003:raise ValueError('Degenerate finger landmarks')
        desired=human_frame.inv().apply(observed/lengths[:,None])
        q=self.targets.copy()
        # Solve directions in the robot canonical palm frame, independent of
        # human bone lengths or wrist orientation. Keep five thumb axes coupled
        # by geometry rather than reducing them to one closing scalar.
        _,frame=self._fk(q);desired=frame.apply(desired)
        columns=self.vadr[self.arm_dof:]
        for _ in range(16):
            self._fk(q)
            rows=[];errors=[]
            for finger,body_ids in enumerate(self.finger_bodies):
                jacobians=[]
                for body in body_ids:
                    jac=np.zeros((3,self.model.nv))
                    mujoco.mj_jacBody(self.model,self.kinematic,jac,None,body)
                    jacobians.append(jac[:,columns])
                for k in range(3):
                    segment=self.kinematic.xpos[body_ids[k+1]]-self.kinematic.xpos[body_ids[k]]
                    length=np.linalg.norm(segment);direction=segment/length
                    rows.append((np.eye(3)-np.outer(direction,direction))@(jacobians[k+1]-jacobians[k])/length)
                    errors.append(desired[finger*3+k]-direction)
            jac=np.vstack(rows);error=np.concatenate(errors)
            dq=np.linalg.solve(jac.T@jac+.002*np.eye(21),jac.T@error)
            # Clipping an unconstrained Newton step at a thumb hinge limit can
            # alternate between two poses. Accept only a step reducing the
            # geometric error, including after joint-range projection.
            best=q.copy();cost=error@error
            for gain in (1.,.5,.25,.125):
                candidate=q.copy()
                candidate[self.arm_dof:]=np.clip(q[self.arm_dof:]+gain*np.clip(dq,-.35,.35),self.limits[self.arm_dof:,0],self.limits[self.arm_dof:,1])
                self._fk(candidate)
                segments=np.concatenate([np.diff(self.kinematic.xpos[ids],axis=0) for ids in self.finger_bodies])
                residual=desired-segments/np.linalg.norm(segments,axis=1)[:,None]
                if np.sum(residual**2)<cost:
                    best=candidate
                    break
            if np.array_equal(best,q):break
            q=best
            if max(abs(dq))<.0005:break
        return q[self.arm_dof:]

    def retarget(self,sample):
        return self.retarget_hand(sample)

    def retarget_hand(self,sample):
        if not sample.get('valid') or self.neutral is None or sample.get('side')!=self.side:
            raise ValueError('A calibrated valid same-side wrist is required')
        if self.tracking_mode=='full-arm' and not sample.get('arm_valid'):
            raise ValueError('Full-arm mode requires visible shoulder and elbow')
        wrist=np.asarray(sample.get('wrist_position_m',sample['palm_position_m']),float)
        if wrist.shape!=(3,) or not np.isfinite(wrist).all() or np.linalg.norm(wrist)>2:
            raise ValueError('Invalid wrist position')
        p=self.tracking_origin+self.scale*self.camera_to_base.apply(wrist)
        human_base=self.camera_to_base*Rotation.from_quat(sample['palm_quaternion_xyzw'])
        r=self.orientation_offset*human_base
        self.last_wrist_measurement=wrist.copy()
        self.clipped=False
        measured_elbow=sample.get('elbow_position_m') if sample.get('elbow_valid') else None
        if measured_elbow is None and sample.get('arm_valid'):
            measured_elbow=np.asarray(sample['arm_camera_m'])[1]
        if sample.get('wrist_position_held'):
            # A new elbow and an old wrist are not a measured forearm pair.
            measured_elbow=None
        self.elbow_tracking_source='inferred_from_wrist'
        self.elbow_target=self.data.xpos[self.elbow_body].copy()
        elbow_weight=0.
        elbow_observed=False
        if measured_elbow is not None:
            fore=wrist-np.asarray(measured_elbow,float)
            if fore.shape==(3,) and np.isfinite(fore).all() and .10<np.linalg.norm(fore)<.55:
                # Retarget forearm direction at robot bone length. This works
                # without a visible shoulder and avoids mixing human/robot sizes.
                self.elbow_target=p-self.forearm_length*self.camera_to_base.apply(fore/np.linalg.norm(fore))
                self.elbow_tracking_source='measured_forearm'
                elbow_weight=.06
                elbow_observed=True
        # An observed elbow adds forearm-direction guidance. When the elbow is
        # outside a head-camera frame, the wrist target still drives the full
        # arm IK with the previous posture as its redundancy preference. This
        # is essential for reacquisition: a hand can leave the image and return
        # at a new position without leaving the robot arm frozen at its old
        # wrist target.
        self.arm_translation_held=bool(sample.get('wrist_position_held',False))
        reference=self.ik_seed[:self.arm_dof].copy()
        # Keep a relaxed orientation objective for a steady, incompatible pose.
        # Otherwise every frame first pulls the wrist away and then solves back.
        # A meaningful change from the priority-entry pose retries full matching.
        anchor=self.priority_target
        if anchor is None or np.linalg.norm(p-anchor[0])>.01 or (r*anchor[1].inv()).magnitude()>.05:
            self.pose_rotation_weight=.18
            self.priority_target=None
        rotation_weight=self.pose_rotation_weight
        guidance_weight=elbow_weight*rotation_weight/.18
        q,cost=self._solve_pose(self.ik_seed,p,r,self.elbow_target,guidance_weight,reference,rotation_weight)
        _,actual=self._fk(q)
        if guidance_weight and np.linalg.norm(p-self.kinematic.xpos[self.wrist_body])>.004:
            # Human forearm guidance is secondary to the hand pose. Try relaxing
            # that guidance before sacrificing an otherwise reachable palm angle.
            old_position_error=np.linalg.norm(p-self.kinematic.xpos[self.wrist_body])
            old_orientation_error=(r*actual.inv()).magnitude()
            candidate,candidate_cost=self._solve_pose(q,p,r,self.elbow_target,0.,reference,rotation_weight)
            _,candidate_rotation=self._fk(candidate)
            if (np.linalg.norm(p-self.kinematic.xpos[self.wrist_body])<old_position_error and
                (r*candidate_rotation.inv()).magnitude()<=old_orientation_error+.01):
                q,cost=candidate,candidate_cost;guidance_weight=0.
            _,actual=self._fk(q)
        bad=np.linalg.norm(p-self.kinematic.xpos[self.wrist_body])>.02 or (rotation_weight==.18 and (r*actual.inv()).magnitude()>.12)
        self.recovery_attempted=False
        previous=self.last_recovery_target
        changed=previous is None or np.linalg.norm(p-previous[0])>.025 or (r*previous[1].inv()).magnitude()>.2
        if bad and changed:
            # A warm start at a joint stop can lie on the wrong IK branch.
            # Try alternate elbow configurations once per changed target;
            # actuator speed limits still govern the resulting motion.
            self.last_recovery_target=(p.copy(),r)
            self.recovery_attempted=True
            home=self.home_qpos[self.qadr].copy()
            alternative=home.copy();alternative[1:3]=[.65,-1.2]
            for seed in (home,alternative):
                candidate,candidate_cost=self._solve_pose(seed,p,r,self.elbow_target,guidance_weight,reference,rotation_weight)
                if candidate_cost<cost:q,cost=candidate,candidate_cost
        # Infeasible palm orientation must not keep the hands centimetres apart.
        # Relax orientation/forearm guidance only when position is being lost;
        # retain the full pose objective for reachable targets. All stages keep
        # the source joint bounds and the previous arm posture preference.
        self._fk(q)
        for relaxed_weight in (.04,.008):
            if relaxed_weight>=rotation_weight:continue
            previous_error=np.linalg.norm(p-self.kinematic.xpos[self.wrist_body])
            if previous_error<=.004:break
            candidate,_=self._solve_pose(q,p,r,self.elbow_target,elbow_weight*relaxed_weight/.18,reference,relaxed_weight)
            self._fk(candidate)
            if np.linalg.norm(p-self.kinematic.xpos[self.wrist_body])<previous_error:
                q=candidate;rotation_weight=relaxed_weight
                if self.priority_target is None:self.priority_target=(p.copy(),r)
            self._fk(q)
        self.pose_rotation_weight=rotation_weight
        self.position_priority_active=rotation_weight<.18
        _,actual=self._fk(q)
        self.ik_position_error=float(np.linalg.norm(p-self.kinematic.xpos[self.wrist_body]))
        self.ik_orientation_error=float((r*actual.inv()).magnitude())
        if elbow_observed:
            length=np.linalg.norm(self.kinematic.xpos[self.wrist_body]-self.kinematic.xpos[self.elbow_body])
            self.elbow_target=self.kinematic.xpos[self.wrist_body]-length*self.camera_to_base.apply(fore/np.linalg.norm(fore))
        self.ik_elbow_error=float(np.linalg.norm(self.elbow_target-self.kinematic.xpos[self.elbow_body])) if elbow_observed else 0.
        if not elbow_observed:
            self.elbow_target=self.kinematic.xpos[self.elbow_body].copy()
        self.ik_reachable=self.ik_position_error<.025 and self.ik_orientation_error<.15
        self.clipped=self.ik_position_error>=.025
        self.rotation_limited=self.ik_orientation_error>=.15
        q[self.arm_dof:]=self.finger_targets(sample['human_joints_rad'],sample.get('landmarks_control_m',sample.get('landmarks_model_m')))
        self.ik_seed=q.copy()
        return q

    def _retarget_wrist_orientation(self,seed,desired):
        """Solve only wrist roll/pitch/yaw while holding shoulder and elbow."""
        q=np.asarray(seed,float).copy()
        wrist_columns=self.vadr[self.arm_dof-3:self.arm_dof]
        jac=np.zeros((3,self.model.nv))
        angular=np.zeros((3,self.model.nv))
        for _ in range(24):
            _,actual=self._fk(q)
            error=(desired*actual.inv()).as_rotvec()
            if np.linalg.norm(error)<.002:
                break
            mujoco.mj_jacBody(self.model,self.kinematic,jac,angular,self.wrist_body)
            j=angular[:,wrist_columns]
            dq=np.linalg.solve(j@j.T+.002*np.eye(3),j@error)
            q[self.arm_dof-3:self.arm_dof]=np.clip(
                q[self.arm_dof-3:self.arm_dof]+np.clip(dq,-.08,.08),
                self.limits[self.arm_dof-3:self.arm_dof,0],
                self.limits[self.arm_dof-3:self.arm_dof,1])
            if np.max(np.abs(dq))<.0003:
                break
        return q

    def _solve_pose(self,seed,p,r,elbow,weight,reference,rotation_weight=.18):
        arm_dof=self.arm_dof
        q=seed.copy();q[:arm_dof]=np.clip(q[:arm_dof],self.limits[:arm_dof,0],self.limits[:arm_dof,1])
        jp,jr,je=[np.zeros((3,self.model.nv)) for _ in range(3)]
        desired_forearm=(p-elbow)/max(np.linalg.norm(p-elbow),1e-8)
        def residual(values):
            _,actual=self._fk(values)
            forearm=self.kinematic.xpos[self.wrist_body]-self.kinematic.xpos[self.elbow_body]
            forearm/=max(np.linalg.norm(forearm),1e-8)
            return np.r_[p-self.kinematic.xpos[self.wrist_body],
                         rotation_weight*(r*actual.inv()).as_rotvec(),
                         weight*(desired_forearm-forearm),.006*(reference-values[:arm_dof])]
        error=residual(q);cost=error@error
        for _ in range(36):
            mujoco.mj_jacBody(self.model,self.kinematic,jp,jr,self.wrist_body)
            mujoco.mj_jacBody(self.model,self.kinematic,je,None,self.elbow_body)
            forearm=self.kinematic.xpos[self.wrist_body]-self.kinematic.xpos[self.elbow_body]
            length=max(np.linalg.norm(forearm),1e-8);direction=forearm/length
            jf=(np.eye(3)-np.outer(direction,direction))@(jp-je)/length
            jac=np.vstack((jp[:,self.vadr[:arm_dof]],rotation_weight*jr[:,self.vadr[:arm_dof]],weight*jf[:,self.vadr[:arm_dof]],.006*np.eye(arm_dof)))
            lower=np.maximum(self.limits[:arm_dof,0]-q[:arm_dof],-.18)
            upper=np.minimum(self.limits[:arm_dof,1]-q[:arm_dof],.18)
            # Solve WITH the bounds. Clipping an unconstrained solution discards
            # motion that the remaining shoulder/elbow/wrist joints could supply.
            augmented=np.vstack((jac,.004*np.eye(arm_dof)))
            rhs=np.r_[error,np.zeros(arm_dof)]
            dq=lsq_linear(augmented,rhs,bounds=(lower,upper),method='bvls',tol=1e-7,max_iter=20).x
            accepted=False
            for gain in (1.,.5,.25,.125):
                candidate=q.copy();candidate[:arm_dof]=np.clip(q[:arm_dof]+gain*dq,self.limits[:arm_dof,0],self.limits[:arm_dof,1])
                next_error=residual(candidate);next_cost=next_error@next_error
                if next_cost<cost:
                    q,error,cost=candidate,next_error,next_cost;accepted=True;break
            if not accepted:break
            if np.max(abs(gain*dq))<.0003:break
        return q,cost

    def state(self):
        result=super().state()
        result.update(elbow_tracking_source=self.elbow_tracking_source,
                      robot_elbow_target_m=self.elbow_target.copy(),ik_recovery_attempted=self.recovery_attempted,
                      shoulder_mount_fixed=True,
                      position_priority_active=self.position_priority_active,
                      arm_translation_held=self.arm_translation_held)
        return result
