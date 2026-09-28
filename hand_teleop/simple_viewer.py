"""Clean MuJoCo robot view plus a separate plain camera window."""
import time
import queue
import cv2
import numpy as np
import mujoco
import mujoco.viewer
from scipy.spatial.transform import Rotation
from .geometry import FINGERS

TITLE='RealSense camera'


def configure_camera(camera,sim,view='first-person'):
    """Place the virtual observer in a first-person view, facing robot +X.

    This is an anatomical viewing direction, not a calibrated RealSense
    extrinsic transform. MuJoCo mouse controls remain available afterwards.
    """
    if hasattr(sim,'shoulder_home'):
        camera.lookat[:]=(sim.shoulder_home+sim.home)/2
        if view=='first-person':
            camera.lookat[:]=sim.home+np.array([.04,0,.02])
            camera.distance,camera.azimuth,camera.elevation=.72,0,-55
            if getattr(sim,'robot_hand',None)=='sharpa':
                from .sharpa import FIRST_PERSON_ELEVATION
                camera.lookat[:]=sim.home+np.array([.05,0,.035])
                camera.distance,camera.elevation=.58,FIRST_PERSON_ELEVATION
            elif getattr(sim,'robot_hand',None)=='brainco':
                from .brainco import VIEW_ELEVATION
                camera.lookat[:]=sim.home+np.array([.02,0,0])
                camera.distance,camera.elevation=.75,VIEW_ELEVATION
        else:
            camera.distance,camera.azimuth,camera.elevation=(1.1,135,-35) if hasattr(sim,'arms') else (.85,-45,-12)
    else:
        camera.lookat[:]=sim.home
        camera.distance=.6


def teach(runtime):
    if runtime.teaching:
        runtime.status='Teaching in progress. Press SPACE to learn and perform.'
    else:
        runtime.start_teaching()


def start_stop(runtime):
    if runtime.execution:
        runtime.stop_execution()
    else:
        if runtime.teaching:
            runtime.fit_skill()
            runtime.execute_skill()
        elif runtime.control_mode=='mirror':
            runtime.follow=not runtime.follow
            if not runtime.follow:
                runtime.sim.hold()
            runtime.status='Live mirroring active' if runtime.follow else 'Live mirroring paused; SPACE to resume'
        else:
            runtime.execute_skill()


def live_mode(runtime):
    if runtime.teaching:
        raise ValueError('Finish teaching with SPACE before switching to live mirroring')
    runtime.stop_execution()
    runtime.replay=None
    runtime.control_mode='mirror'
    runtime.follow=True
    runtime.status='Live mirroring active; keep both palms and fingers visible'


def camera_panel(rt):
    if hasattr(rt.sim,'arms'):
        from .telemetry import both_panel
        return both_panel(rt)
    row=rt.sample
    canvas=np.full((820,1100,3),(28,23,18),np.uint8)
    if rt.frame is not None:
        rgb=rt.frame['rgb'].copy()
        h,w=rgb.shape[:2]
    else:
        rgb=np.full((480,640,3),(15,23,32),np.uint8)
        h,w=480,640
    def draw_chain(uv,color,labels=None):
        uv=np.asarray(uv,float)
        if not np.isfinite(uv).all():
            return
        uv=np.clip(uv,-10000,10000).astype(int)
        for a,b in zip(uv[:-1],uv[1:]):
            cv2.line(rgb,tuple(a),tuple(b),color,3)
        for i,p in enumerate(uv):
            cv2.circle(rgb,tuple(p),6,color,-1)
            if labels:
                cv2.putText(rgb,labels[i],tuple(p+[8,-8]),cv2.FONT_HERSHEY_SIMPLEX,.5,color,1)
    arm_uv=row.get('arm_landmarks_uv')
    hand_uv=row.get('landmarks_uv')
    if row.get('input_kind')=='synthetic':
        def project(points):
            p=np.asarray(points)
            return p[:,:2]/p[:,2,None]*600+[320,240]
        if row.get('arm_camera_m') is not None:
            arm_uv=project(row['arm_camera_m'])
        if row.get('landmarks_camera_m') is not None:
            hand_uv=project(row['landmarks_camera_m'])
    if arm_uv is not None:
        draw_chain(arm_uv,(255,195,60) if row.get('arm_valid') else (255,100,70),['shoulder','elbow','wrist'])
    if hand_uv is not None:
        hand_uv=np.asarray(hand_uv)
        for ids in FINGERS.values():
            draw_chain(hand_uv[[0,*ids]],(60,220,230))
    if row.get('palm_valid',row.get('valid')) and rt.frame is not None:
        import pyrealsense2 as rs
        p=np.asarray(row['palm_position_m'])
        r=Rotation.from_quat(row['palm_quaternion_xyzw'])
        axes=[p,*[p+r.apply(a*.04) for a in np.eye(3)]]
        if all(a[2]>.05 for a in axes):
            uv=[tuple(map(int,rs.rs2_project_point_to_pixel(rt.frame['intrinsics'],a.tolist()))) for a in axes]
            for endpoint,color,label in zip(uv[1:],[(255,50,50),(50,255,50),(70,110,255)],'XYZ'):
                cv2.arrowedLine(rgb,uv[0],endpoint,color,2)
                cv2.putText(rgb,label,endpoint,cv2.FONT_HERSHEY_SIMPLEX,.5,color,1)
    canvas[40:520,:640]=cv2.cvtColor(cv2.resize(rgb,(640,480)),cv2.COLOR_RGB2BGR)
    def line(text,x,y,color=(220,230,235),scale=.48):
        cv2.putText(canvas,str(text),(x,y),cv2.FONT_HERSHEY_SIMPLEX,scale,color,1,cv2.LINE_AA)
    mode='TEACHING' if rt.teaching else 'PERFORMING LEARNED MOTION' if rt.execution else 'LIVE MIRRORING' if rt.follow else 'PAUSED / HOLD'
    line(f'{row.get("side",rt.args.hand)} FULL ARM | {mode}',12,27,(80,220,230),.62)
    line('SPACE: pause/run | T: teach | M: live mirroring | ESC: quit',12,550,(90,230,180),.50)
    line('Camera optical frame | positions mm | angles degrees',12,580)
    arm=row.get('arm_camera_m') if row.get('arm_valid') else None
    for i,name in enumerate(['Shoulder','Elbow','Wrist']):
        value='unavailable' if arm is None else ' / '.join(f'{v*1000:.0f}' for v in arm[i])
        line(f'{name:8s} XYZ: {value}',12,607+22*i)
    valid=row.get('valid',False)
    p=row.get('palm_position_m') if row.get('palm_valid',valid) else None
    line('Palm XYZ: '+('unavailable' if p is None else ' / '.join(f'{v*1000:.0f}' for v in p)),355,607)
    r=row.get('palm_rpy_deg') if row.get('palm_valid',valid) else None
    line('Palm RPY: '+('unavailable' if r is None else ' / '.join(f'{v:.1f}' for v in r)),355,629)
    elbow=row.get('human_elbow_flex_rad') if row.get('arm_valid') else None
    line('Elbow bend: '+('unavailable' if elbow is None else f'{np.rad2deg(elbow):.1f} deg'),355,651)
    line(f'Arm valid: {row.get("arm_valid",False)} | Hand valid: {row.get("palm_valid",valid)}',12,680)
    line(f'{row.get("tracking_fps",0):.1f} Hz | age {row.get("measurement_age_ms",0):.0f} ms | sim RTF {row.get("simulation_rtf",0):.2f}',12,703)
    status=row.get('reason','')+' | '+rt.status
    for i in range(2):
        line(status[i*135:(i+1)*135],12,725+20*i,(100,210,240),.43)
    line('G1 joint           target / actual [deg]',655,35,(90,230,180))
    for i,name in enumerate(rt.sim.names):
        short=name.replace(rt.args.hand.lower()+'_','').replace('_joint','')
        target=row.get('robot_target_joints_rad',rt.sim.targets)[i]
        actual=row.get('robot_actual_joints_rad',rt.sim.targets)[i]
        line(f'{short:20s} {np.rad2deg(target):6.1f} / {np.rad2deg(actual):6.1f}',655,55+16*i,scale=.38)
    finger_top=max(410,65+len(rt.sim.names)*16)
    line('Human finger estimates [deg]',655,finger_top,(90,230,180))
    human=row.get('human_joints_rad') if row.get('palm_valid',valid) else None
    for i,name in enumerate(FINGERS):
        value='unavailable' if human is None else ' / '.join(f'{v:.0f}' for v in np.rad2deg(human[i*4:i*4+4]))
        line(f'{name:7s} {value}',655,finger_top+25+23*i)
    line('spread / flex / PIP / DIP proxies',655,finger_top+150,scale=.43)
    hand_label='G1 arm + custom simulated five-finger hand' if getattr(rt.sim,'robot_hand',None)=='five' else 'G1 hand: thumb, index and middle only'
    if getattr(rt.sim,'robot_hand',None)=='inspire':
        hand_label='G1 + Inspire FTP: five fingers, six controls'
    if getattr(rt.sim,'robot_hand',None)=='sharpa':
        hand_label='G1 + Sharpa Wave: five fingers, 22 controls'
    if getattr(rt.sim,'robot_hand',None)=='myo':
        hand_label='MyoSim anatomical arms: shoulder, elbow, wrist and five fingers'
    line(hand_label,655,finger_top+175,scale=.41)
    direction=row.get('human_upper_arm_direction') if row.get('arm_valid') else None
    if direction is not None:
        x,y,z=direction
        azimuth,elevation=np.rad2deg([np.arctan2(x,z),np.arctan2(-y,np.hypot(x,z))])
        line(f'Upper arm az/el (camera): {azimuth:.1f} / {elevation:.1f}',655,finger_top+200,scale=.43)
    for i,(label,key,factor) in enumerate([('Palm velocity mm/s','linear_velocity_m_s',1000),
                                           ('Palm angular deg/s','angular_velocity_rad_s',180/np.pi)]):
        values=row.get(key) if valid else None
        text='unavailable' if values is None else ' / '.join(f'{v*factor:.0f}' for v in values)
        line(label+': '+text,655,finger_top+225+i*24,scale=.40)
    return canvas


def run_simple(runtime,automation=None,snapshot=None):
    diagnostics=getattr(runtime.args,'diagnostics',False)
    cv2.namedWindow(TITLE,cv2.WINDOW_NORMAL)
    cv2.resizeWindow(TITLE,(1280 if hasattr(runtime.sim,'arms') else 1100) if diagnostics else 1280,
                     (1000 if hasattr(runtime.sim,'arms') else 820) if diagnostics else 720)
    if not diagnostics:
        cv2.moveWindow(TITLE,20,60)
    actions=queue.SimpleQueue()
    def click(event,x,y,flags,param):
        if event==cv2.EVENT_LBUTTONDOWN and hasattr(runtime.sim,'arms') and 531<=y<=569:
            if 12<=x<=152:
                actions.put(ord('t'))
            elif 170<=x<=310:
                actions.put(32)
    if diagnostics:
        cv2.setMouseCallback(TITLE,click)
    try:
        with mujoco.viewer.launch_passive(runtime.sim.model,runtime.sim.data,key_callback=actions.put,show_left_ui=False,show_right_ui=False) as viewer:
            with viewer.lock():
                configure_camera(viewer.cam,runtime.sim,getattr(runtime.args,'view','first-person'))
                if hasattr(runtime.sim,'shoulder_home') and getattr(runtime.sim,'robot_hand',None)!='myo':
                    viewer.opt.geomgroup[0]=0
                if getattr(runtime.sim,'robot_hand',None) in ('sharpa','brainco','myo'):
                    viewer.opt.geomgroup[3:5]=0
                if getattr(runtime.sim,'robot_hand',None) in ('brainco','myo'):
                    viewer.opt.geomgroup[5]=1
                if getattr(runtime.sim,'robot_hand',None)=='myo':
                    viewer.opt.tendongroup[:]=0
            next_view=time.monotonic()
            started=time.monotonic()
            while viewer.is_running():
                # Data access is synchronized with the native MuJoCo viewer thread.
                with viewer.lock():
                    runtime.tick()
                    if automation:
                        automation(runtime,time.monotonic()-started)
                now=time.monotonic()
                if now>=next_view:
                    next_view=max(next_view+1/30,now)
                    panel=camera_panel(runtime) if diagnostics or snapshot else None
                    if diagnostics:
                        cv2.imshow(TITLE,panel)
                    elif runtime.frame is not None:
                        from .camera_overlay import annotated_camera
                        cv2.imshow(TITLE,annotated_camera(runtime.frame,runtime.sample,
                                                          getattr(runtime,'segmentation_gate',None)))
                    else:
                        # Explicit synthetic/replay mode has no camera image.
                        cv2.imshow(TITLE,np.zeros((480,640,3),np.uint8))
                    if diagnostics and hasattr(runtime.sim,'shoulder_home'):
                        from .telemetry import overlay
                        overlay(viewer,runtime,panel)
                    viewer.sync()
                    runtime.render_count+=1
                    if snapshot and now-started>7:
                        cv2.imwrite(str(snapshot),panel)
                        snapshot=None
                key=cv2.waitKey(1)&0xff
                if not actions.empty():
                    key=actions.get()
                if key in (27,256) or (cv2.getWindowProperty(TITLE,cv2.WND_PROP_VISIBLE)<1):
                    break
                try:
                    if key in (ord('c'),ord('C')):
                        runtime.calibrate()
                    elif key in (ord('t'),ord('T')):
                        teach(runtime)
                    elif key==32:
                        start_stop(runtime)
                    elif key in (ord('m'),ord('M')):
                        live_mode(runtime)
                except ValueError as exc:
                    runtime.status=str(exc)
                    print(runtime.status,flush=True)
                if runtime.args.seconds and now-runtime.started>=runtime.args.seconds:
                    break
    finally:
        cv2.destroyAllWindows()
