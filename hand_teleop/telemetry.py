"""Live camera and simulation telemetry; measured and IK-derived quantities labelled."""
import cv2
import mujoco
import numpy as np
from scipy.spatial.transform import Rotation
from .geometry import FINGERS


def triple(value,scale=1):
    return 'unavailable' if value is None else ' / '.join(f'{v*scale:.1f}' for v in value)


def mode(rt):
    return 'TEACHING' if rt.teaching else 'LEARNED MOTION' if rt.execution else 'LIVE MIRRORING' if rt.follow else 'HOLD'


def hand_rows(rt,side):
    arm=rt.sim.arms[side] if hasattr(rt.sim,'arms') else rt.sim
    human=rt.sample.get('hands',{}).get(side,{}) if hasattr(rt.sim,'arms') else rt.sample
    robot=arm.state()
    valid=bool(rt.sample.get('valid') and human.get('valid'))
    rpy=Rotation.from_quat(robot['robot_actual_quaternion_xyzw']).as_euler('xyz',degrees=True)
    rows=[f'{side.upper()} | {"TRACKED" if valid else "NO VALID HAND"}',
          'Camera palm XYZ mm: '+triple(human.get('palm_position_m') if valid else None,1000),
          'Camera palm RPY deg: '+triple(human.get('palm_rpy_deg') if valid else None),
          'Camera velocity mm/s: '+triple(human.get('linear_velocity_m_s') if valid else None,1000),
          'Camera angular deg/s: '+triple(human.get('angular_velocity_rad_s') if valid else None,180/np.pi),
          'Robot palm XYZ mm: '+triple(robot['robot_actual_position_m'],1000),
          'Robot palm RPY deg: '+triple(rpy),
          'Robot velocity mm/s: '+triple(robot['robot_actual_linear_velocity_m_s'],1000),
          'Robot angular deg/s: '+triple(robot['robot_actual_angular_velocity_rad_s'],180/np.pi),
          f'IK error: {robot["ik_position_error_m"]*1000:.1f} mm / {np.rad2deg(robot["ik_orientation_error_rad"]):.1f} deg',
          'Human elbow: '+(f'{np.rad2deg(human["human_elbow_flex_rad"]):.1f} deg measured' if human.get('arm_valid') and valid else 'unseen; robot posture from IK')]
    return rows,robot,human


def joint_rows(robot,side):
    rows=['Joint                    target / angle / deg/s']
    for name,target,angle,velocity in zip(robot['robot_joint_names'],robot['robot_target_joints_rad'],
                                         robot['robot_actual_joints_rad'],robot['robot_actual_joint_velocity_rad_s']):
        name=name.removeprefix(side.lower()+'_').removesuffix('_joint')
        rows.append(f'{name:21s} {np.rad2deg(target):6.1f} {np.rad2deg(angle):6.1f} {np.rad2deg(velocity):7.1f}')
    for name,angle,velocity in zip(robot['robot_passive_joint_names'],robot['robot_passive_joint_angles_rad'],robot['robot_passive_joint_velocity_rad_s']):
        name=name.removeprefix(side.lower()+'_').removesuffix('_joint')
        rows.append(f'{name:21s} coupled {np.rad2deg(angle):6.1f} {np.rad2deg(velocity):7.1f}')
    return rows


def overlay(viewer,rt,panel):
    sides=list(rt.sim.arms) if hasattr(rt.sim,'arms') else [rt.args.hand]
    texts=[]
    for side in sides:
        rows,robot,_=hand_rows(rt,side)
        text='\n'.join(rows+['']+joint_rows(robot,side))
        position=mujoco.mjtGridPos.mjGRID_TOPLEFT if side=='Left' or len(sides)==1 else mujoco.mjtGridPos.mjGRID_TOPRIGHT
        texts.append((mujoco.mjtFontScale.mjFONTSCALE_100,position,text,''))
    texts.append((mujoco.mjtFontScale.mjFONTSCALE_100,mujoco.mjtGridPos.mjGRID_BOTTOMLEFT,
                  f'{mode(rt)} | {rt.sample.get("tracking_fps",0):.1f} Hz | ROS off\nSPACE start/stop | T teach | M live | C recalibrate\nHead camera frame: head motion changes hand coordinates',''))
    viewer.set_texts(texts)
    if rt.frame is not None:
        viewport=viewer.viewport
        rgb=cv2.resize(rt.frame['rgb'],(240,180))
        viewer.set_images((mujoco.MjrRect(max(0,(viewport.width-240)//2),20,240,180),rgb))


def both_panel(rt):
    canvas=np.full((1000,1280,3),(28,23,18),np.uint8)
    rgb=rt.frame['rgb'].copy() if rt.frame is not None else np.full((480,640,3),(15,23,32),np.uint8)
    def line(text,x,y,color=(220,230,235),scale=.46):
        cv2.putText(canvas,str(text),(x,y),cv2.FONT_HERSHEY_SIMPLEX,scale,color,1,cv2.LINE_AA)
    for side,color in [('Left',(60,230,140)),('Right',(255,190,60))]:
        hand=rt.sample.get('hands',{}).get(side,{})
        points=hand.get('landmarks_uv')
        if points is None and hand.get('input_kind')=='synthetic':
            metric=np.asarray(hand['landmarks_camera_m'])
            points=metric[:,:2]/metric[:,2,None]*600+[320,240]
        if points is not None:
            points=np.asarray(points)
            if np.isfinite(points).all():
                points=np.clip(points,-10000,10000).astype(int)
                for ids in FINGERS.values():
                    for a,b in zip([0,*ids],ids):
                        cv2.line(rgb,tuple(points[a]),tuple(points[b]),color,2)
                cv2.putText(rgb,side,tuple(points[0]),cv2.FONT_HERSHEY_SIMPLEX,.7,color,2)
        arm_points=hand.get('arm_landmarks_uv')
        if hand.get('arm_valid') and arm_points is not None and np.isfinite(arm_points).all():
            points=np.asarray(arm_points,int)
            cv2.polylines(rgb,[points],False,color,3)
    canvas[40:520,:640]=cv2.cvtColor(cv2.resize(rgb,(640,480)),cv2.COLOR_RGB2BGR)
    hand_name='SHARPA WAVE' if rt.sim.robot_hand=='sharpa' else rt.sim.robot_hand.upper()
    line('BOTH ARMS + '+hand_name+' HANDS | '+mode(rt),12,25,(90,230,180),.6)
    for i,side in enumerate(('Left','Right')):
        rows,robot,human=hand_rows(rt,side)
        for j,text in enumerate(rows):
            line(text,660,55+i*242+j*20,scale=.44)
        joints=joint_rows(robot,side)
        spacing=min(18,350/max(1,len(joints)-1))
        for j,text in enumerate(joints):
            line(text,12+i*640,590+round(j*spacing),scale=.43 if spacing>=16 else .34)
    # Exactly two simple actions. Clicks are queued to the simulation thread.
    label='Stop' if rt.follow or rt.execution else 'Start'
    for x,title in [(12,'Teach'),(170,label)]:
        cv2.rectangle(canvas,(x,531),(x+140,569),(65,80,75),-1)
        line(title,x+35,557,(240,245,245),.6)
    line('M live | C recalibrate | Space start/stop | Esc close',340,553,scale=.45)
    line(f'{rt.sample.get("tracking_fps",0):.1f} Hz | age {rt.sample.get("measurement_age_ms",0):.0f} ms | sim RTF {rt.sample.get("simulation_rtf",0):.2f} | Camera-relative motion; head movement affects tracking',12,973,scale=.44)
    line(rt.status[:150],12,994,scale=.43)
    return canvas
