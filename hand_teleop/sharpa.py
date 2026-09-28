"""Namespaced Sharpa Wave MJCF attachment; upstream assets remain untouched."""
import copy
from pathlib import Path
import xml.etree.ElementTree as ET
import numpy as np
import mujoco
from scipy.spatial.transform import Rotation
from .geometry import palm_frame,finger_angles,PALM

MODEL_DIR=Path(__file__).resolve().parents[1]/'assets/mujoco_menagerie/sharpa_wave'
FIRST_PERSON_ELEVATION=-65.


def slim_arm_visuals(shoulder):
    """Lightweight visual sleeves; retain the G1 inertia and joint tree."""
    for body in shoulder.iter('body'):
        if '_sharpa_' in body.get('name',''):
            continue
        for geom in body.findall('geom'):
            geom.set('group','4')
        for child in body.findall('body'):
            if '_sharpa_' in child.get('name',''):
                continue
            end=np.fromstring(child.get('pos','0 0 0'),sep=' ')
            if np.linalg.norm(end)>.015:
                ET.SubElement(body,'geom',type='capsule',fromto='0 0 0 '+' '.join(map(str,end)),
                              size='.023',rgba='.27 .31 .38 1',group='1',mass='0',contype='0',conaffinity='0')
        ET.SubElement(body,'geom',type='sphere',size='.025',rgba='.42 .46 .53 1',group='1',
                      mass='0',contype='0',conaffinity='0')


def joint_name(side,suffix):
    return f'{side}_sharpa_{suffix}_joint'


def model_landmarks(model,data,prefix,wrist_name=None):
    """Corresponding wrist/MCP/knuckle/tip locations for mapping checks."""
    points=np.zeros((21,3))
    points[0]=data.site(wrist_name or prefix+'wrist_site').xpos
    for i,finger in enumerate(('thumb','index','middle','ring','pinky')):
        ids=np.arange(1+4*i,5+4*i)
        bodies=['thumb_CMC_VL','thumb_MCP_VL','thumb_DP'] if finger=='thumb' else [finger+'_MCP_VL',finger+'_MP',finger+'_DP']
        for index,name in zip(ids,bodies):
            points[index]=data.body(prefix+name).xpos
        points[ids[3]]=data.site(prefix+finger+'_fingertip').xpos
    return points


def attach_sharpa(root,wrist,side):
    source=MODEL_DIR/f'{side}_hand.xml'
    if not source.is_file():
        raise FileNotFoundError(f'{source} missing; run scripts/fetch_sharpa.sh')
    hand=ET.parse(source).getroot()
    source_model=mujoco.MjModel.from_xml_path(str(source))
    source_data=mujoco.MjData(source_model)
    mujoco.mj_forward(source_model,source_data)
    neutral_points=model_landmarks(source_model,source_data,side+'_','wrist_site')
    # The original models call the wrist site simply wrist_site.
    rest=finger_angles(neutral_points)
    original_joints=[j.get('name') for j in hand.findall('.//body/joint')]
    rename={element.get('name'):f'{side}_sharpa_'+element.get('name').removeprefix(side+'_')
            for element in hand.iter() if element.get('name')}
    for name in original_joints:
        rename[name]+='_joint'
    classes={e.get('class'):f'{side}_sharpa_'+e.get('class') for e in hand.iter('default') if e.get('class')}
    for element in hand.iter():
        for key in ('name','mesh','material','joint','body1','body2'):
            if element.get(key) in rename:
                element.set(key,rename[element.get(key)])
        for key in ('class','childclass'):
            if element.get(key) in classes:
                element.set(key,classes[element.get(key)])
    for mesh in hand.findall('asset/mesh'):
        mesh.set('file',str((MODEL_DIR/f'assets/{side}'/mesh.get('file')).resolve()))
    root.find('asset').extend(copy.deepcopy(list(hand.find('asset'))))
    defaults=root.find('default')
    if defaults is None:
        defaults=ET.SubElement(root,'default')
    # Rebuild position servos symmetrically below. The generated right XML uses
    # general actuators; importing those verbatim would differ from the left.
    for d in hand.findall('.//default'):
        for child in list(d):
            if child.tag in ('position','general'):
                d.remove(child)
    defaults.extend(copy.deepcopy(list(hand.find('default'))))
    palm=hand.find('worldbody/body')
    palm.set('pos','0.02 0 0')
    mount=Rotation.from_euler('y',90,degrees=True)
    palm.set('quat',' '.join(map(str,mount.as_quat()[[3,0,1,2]])))
    for geom in palm.findall('.//geom'):
        # Keep visual masses and source inertias; hide collision-only geometry.
        visual='visual' in geom.get('class','')
        geom.set('group','1' if visual else '3')
        geom.set('contype','0'); geom.set('conaffinity','0')
    origin,canonical=palm_frame(neutral_points)
    ET.SubElement(palm,'site',name='controlled_palm',pos=' '.join(map(str,origin)),group='5',
                  quat=' '.join(map(str,canonical.as_quat()[[3,0,1,2]])),size='.003')
    wrist.append(palm)
    names=[rename[name] for name in original_joints]
    # Use the authored left-hand position gains on both mirrored models.
    left=ET.parse(MODEL_DIR/'left_hand.xml').getroot()
    gains={a.get('joint').removeprefix('left_'):a.get('kp') for a in left.find('actuator')}
    actuators=[ET.Element('position',name=name,joint=name,
                         kp=gains[original.removeprefix(side+'_')],dampratio='.9',
                         ctrlrange=j.get('range'))
               for name,original,j in zip(names,original_joints,palm.findall('.//joint'))]
    return source,names,actuators,rest


def finger_targets(human,side,names,limits,rest):
    """Map 20 tracked geometric proxies onto 22 independent robot coordinates.

    Extra thumb MCP abduction and pinky metacarpal cup are unobserved and held
    neutral. Thumb opposition is a geometric approximation, not a learned fit.
    """
    h=np.asarray(human,float)-rest
    values={'thumb_CMC_FE':max(0.,h[0]), 'thumb_CMC_AA':h[1],
            'thumb_MCP_FE':h[2], 'thumb_MCP_AA':0., 'thumb_IP':h[3], 'pinky_CMC':0.}
    for i,finger in enumerate(('index','middle','ring','pinky'),1):
        spread,flex,pip,dip=h[i*4:i*4+4]
        values.update({f'{finger}_MCP_FE':flex,f'{finger}_MCP_AA':spread,
                       f'{finger}_PIP':pip,f'{finger}_DIP':dip})
    mapped={joint_name(side,key):value for key,value in values.items()}
    return np.clip([mapped[name] for name in names],limits[:,0],limits[:,1])


def refine_thumb(sim,targets,points):
    """Fit three observed thumb segment directions to all five thumb hinges.

    Uses the existing model landmarks, not invented depth. The direction fit
    handles different human/robot bone lengths and rotates with the palm frame.
    """
    points=np.asarray(points,float)
    _,human_rotation=palm_frame(points)
    segments=np.diff(points[1:5],axis=0)
    lengths=np.linalg.norm(segments,axis=1)
    if not np.isfinite(segments).all() or np.min(lengths)<.005:
        return targets
    local=human_rotation.inv().apply(segments/lengths[:,None])
    q=np.r_[sim.targets[:7],targets].copy()
    _,robot_rotation=sim._fk(q)
    desired=robot_rotation.apply(local)
    prefix=f'{sim.prefix}_sharpa_'
    bodies=[sim.model.body(prefix+name).id for name in ('thumb_CMC_VL','thumb_MCP_VL','thumb_DP')]
    tip=sim.model.site(prefix+'thumb_fingertip').id
    prior=q[7:12].copy()
    columns=sim.vadr[7:12]
    for _ in range(14):
        sim._fk(q)
        positions=[sim.kinematic.xpos[b] for b in bodies]+[sim.kinematic.site_xpos[tip]]
        jacobians=[]
        for body in bodies:
            jac=np.zeros((3,sim.model.nv))
            mujoco.mj_jacBody(sim.model,sim.kinematic,jac,None,body)
            jacobians.append(jac[:,columns])
        jac=np.zeros((3,sim.model.nv))
        mujoco.mj_jacSite(sim.model,sim.kinematic,jac,None,tip)
        jacobians.append(jac[:,columns])
        rows=[]; errors=[]
        for i in range(3):
            delta=positions[i+1]-positions[i]
            length=np.linalg.norm(delta); direction=delta/length
            rows.append((np.eye(3)-np.outer(direction,direction))@(jacobians[i+1]-jacobians[i])/length)
            errors.append(desired[i]-direction)
        j=np.vstack([*rows,.025*np.eye(5)])
        error=np.r_[np.concatenate(errors),.025*(prior-q[7:12])]
        dq=np.linalg.solve(j.T@j+.001*np.eye(5),j.T@error)
        q[7:12]=np.clip(q[7:12]+np.clip(dq,-.2,.2),sim.limits[7:12,0],sim.limits[7:12,1])
        if np.max(np.abs(dq))<.001:
            break
    return q[7:]
