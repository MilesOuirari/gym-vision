"""Joint lines on the camera image, without the numerical dashboard."""
import cv2
import numpy as np
from scipy.spatial.transform import Rotation
from .geometry import FINGERS

GREEN=(80,225,90)   # BGR: usable surface depth at a tracked landmark
AMBER=(0,195,255)   # inferred image landmark; depth unavailable/unreliable
RED=(80,80,245)     # uncertain pose landmark or stale detection
PURPLE=(230,80,255) # joint marker ring, matching the MuJoCo finger markers


def annotated_camera(frame,sample,segmentation_gate=None):
    canvas=cv2.cvtColor(frame['rgb'],cv2.COLOR_RGB2BGR)
    height,width=canvas.shape[:2]
    # Show the accepted person region behind the landmarks. This makes a bad
    # keyboard/object segmentation immediately visible while debugging.
    if segmentation_gate is not None:
        mask=segmentation_gate.mask_for_display()
        if mask is not None:
            mask=cv2.resize(mask,(width,height),interpolation=cv2.INTER_NEAREST).astype(bool)
            tint=np.zeros_like(canvas)
            tint[:]=(40,170,40)
            # Boolean indexing flattens the selected pixels, which OpenCV's
            # addWeighted does not handle reliably. Blend the selected pixels
            # with NumPy instead and preserve the uint8 camera image.
            canvas[mask]=(
                canvas[mask].astype(np.float32)*.82 +
                tint[mask].astype(np.float32)*.18
            ).clip(0,255).astype(np.uint8)
            contours,_=cv2.findContours(mask.astype(np.uint8),cv2.RETR_EXTERNAL,cv2.CHAIN_APPROX_SIMPLE)
            cv2.drawContours(canvas,contours,-1,(80,220,80),1,cv2.LINE_AA)
    scale=max(.45,min(width/1500,.85))
    # Make the RGB-D joints read like a lightweight motion-capture suit:
    # measured points get a bright inner ring, inferred points stay amber and
    # uncertain points remain red.  The lines are only the connections; the
    # dots are the actual depth samples used by retargeting.
    radius=max(4,round(width/220))
    fresh=sample.get('measurement_age_ms',0)<=200 and bool(sample.get('valid') or sample.get('fingers_valid'))
    hands=sample.get('hands',{sample.get('side','Right'):sample})

    def pixel(point):
        if not np.isfinite(point).all():
            return None
        x,y=np.asarray(point,float)
        return (int(round(x)),int(round(y))) if 0<=x<width and 0<=y<height else None

    def label(text,point,color):
        x,y=point
        cv2.putText(canvas,text,(max(3,min(x+8,width-175)),max(20,y-10)),
                    cv2.FONT_HERSHEY_SIMPLEX,scale,color,2,cv2.LINE_AA)

    def chain(points,colors,edges):
        pixels=[pixel(p) for p in points]
        for a,b in edges:
            if pixels[a] is not None and pixels[b] is not None:
                color=RED if colors[a]==RED or colors[b]==RED else AMBER if colors[a]==AMBER or colors[b]==AMBER else GREEN
                cv2.line(canvas,pixels[a],pixels[b],color,2,cv2.LINE_AA)
        for p,color in zip(pixels,colors):
            if p is not None:
                cv2.circle(canvas,p,radius+4,PURPLE,2,cv2.LINE_AA)
                cv2.circle(canvas,p,radius+2,(12,12,12),-1,cv2.LINE_AA)
                cv2.circle(canvas,p,radius,color,-1,cv2.LINE_AA)
                if color==GREEN:
                    cv2.circle(canvas,p,max(1,radius-2),(245,245,245),1,cv2.LINE_AA)
        return pixels

    def draw_palm_axes(hand):
        """Draw the measured camera-frame palm axes for orientation debugging.

        The green hand skeleton shows position and finger geometry; these
        short RGB arrows expose the 6D palm frame that is sent to MuJoCo. If
        the arrows flip while the physical palm is steady, the problem is in
        pose estimation rather than the robot mesh.
        """
        position=hand.get('palm_position_m')
        quaternion=hand.get('palm_quaternion_xyzw')
        intrinsics=hand.get('intrinsics')
        if position is None or quaternion is None or not isinstance(intrinsics,dict):
            return
        p=np.asarray(position,float)
        if p.shape!=(3,) or not np.isfinite(p).all() or p[2]<=.05:
            return
        try:
            rotation=Rotation.from_quat(quaternion)
        except (ValueError,TypeError):
            return
        fx,fy,ppx,ppy=[float(intrinsics[key]) for key in ('fx','fy','ppx','ppy')]
        def project(point):
            point=np.asarray(point,float)
            if point[2]<=.05 or not np.isfinite(point).all():
                return None
            uv=np.array([fx*point[0]/point[2]+ppx,fy*point[1]/point[2]+ppy])
            return pixel(uv)
        origin=project(p)
        if origin is None:
            return
        for axis,color in zip(np.eye(3),((70,70,245),(70,220,70),(245,150,40))):
            endpoint=project(p+rotation.apply(axis*.055))
            if endpoint is not None:
                cv2.arrowedLine(canvas,origin,endpoint,color,2,cv2.LINE_AA,tipLength=.25)

    statuses=[]
    seg_status=sample.get('segmentation_status')
    if seg_status:
        statuses.append('Arm gate: '+seg_status)
    for side,hand in hands.items():
        elbow_seen=False
        arm_uv=hand.get('arm_landmarks_uv')
        if arm_uv is not None and np.asarray(arm_uv).shape==(3,2):
            confidence=(np.asarray(hand.get('arm_visibility',[0]*3))>=.5)&(np.asarray(hand.get('arm_presence',[0]*3))>=.5)
            depth=np.asarray(hand.get('arm_depth_valid',[False]*3),bool)
            colors=[GREEN if fresh and seen and measured else AMBER if fresh and seen else RED
                    for seen,measured in zip(confidence,depth)]
            pixels=chain(arm_uv,colors,[(0,1),(1,2)])
            for name,p,color in zip(('shoulder','elbow','pose wrist'),pixels,colors):
                if p is not None:
                    label(side[0]+' '+name,p,color)
            elbow_seen=bool(confidence[1] and fresh and pixels[1] is not None)
        uv=hand.get('landmarks_uv')
        if uv is not None and np.asarray(uv).shape==(21,2):
            depth=np.asarray(hand.get('depth_valid',[False]*21),bool)
            fingers=fresh and hand.get('fingers_valid',False)
            colors=[GREEN if fingers and measured else AMBER if fingers else RED for measured in depth]
            edges=[(a,b) for ids in FINGERS.values() for a,b in zip([0,*ids],ids)]
            edges += [(5,9),(9,13),(13,17)]
            pixels=chain(uv,colors,edges)
            if pixels[0] is not None:
                label(side+' wrist',pixels[0],colors[0])
            draw_palm_axes(hand)
            statuses.append(f'{side}: '+('hand tracked' if fingers else 'hand uncertain')+
                            (' / elbow visible' if elbow_seen else ' / elbow not seen'))
            if fingers and not hand.get('palm_valid',hand.get('valid',False)):
                statuses[-1]+=' / position held: no depth'
        else:
            statuses.append(side+': hand not seen'+(' / elbow visible' if elbow_seen else ' / elbow not seen'))
        if sample.get('robot_arms',{}).get(side,{}).get('rotation_limited'):
            statuses[-1]+=' / wrist limit'
        if sample.get('robot_arms',{}).get(side,{}).get('target_clipped'):
            statuses[-1]+=' / reach limit'
        robot=sample.get('robot_arms',{}).get(side,sample if sample.get('side')==side else {})
        if robot.get('elbow_tracking_source')=='measured_forearm':
            statuses[-1]+=' / measured elbow guidance'
            if fresh and arm_uv is not None and uv is not None:
                chain([arm_uv[1],uv[0]],[GREEN,GREEN],[(0,1)])
        elif fresh and hand.get('fingers_valid') and robot.get('elbow_tracking_source')=='held_no_elbow':
            statuses[-1]+=' / elbow held: not detected'
        elif fresh and hand.get('fingers_valid') and robot.get('elbow_tracking_source')=='inferred_from_wrist':
            statuses[-1]+=' / elbow inferred from wrist'
    for item in sample.get('objects', []):
        bbox = item.get('bbox')
        if bbox is None or len(bbox) != 4:
            continue
        x, y, w, h = [int(v) for v in bbox]
        color_name = str(item.get('color', 'object'))
        color = (40, 40, 235) if color_name == 'red' else (235, 100, 40) if color_name == 'blue' else (80, 220, 80)
        cv2.rectangle(canvas, (x, y), (x + w, y + h), color, 3, cv2.LINE_AA)
        center = item.get('center_uv', (x + w // 2, y + h // 2))
        cx, cy = int(center[0]), int(center[1])
        cv2.circle(canvas, (cx, cy), radius + 3, color, 2, cv2.LINE_AA)
        position = np.asarray(item.get('position_m', [np.nan, np.nan, np.nan]), float)
        distance = 'depth unavailable' if not np.isfinite(position).all() else f'{position[2]*100:.0f} cm'
        cv2.putText(canvas, f'{color_name} cube | {distance}', (max(5, x), max(22, y - 10)),
                    cv2.FONT_HERSHEY_SIMPLEX, scale, color, 2, cv2.LINE_AA)
    for uv in sample.get('unassigned_hand_landmarks_uv',[]):
        if np.asarray(uv).shape!=(21,2):
            continue
        edges=[(a,b) for ids in FINGERS.values() for a,b in zip([0,*ids],ids)]
        pixels=chain(uv,[RED]*21,edges)
        if pixels[0] is not None:
            label('Identity uncertain',pixels[0],RED)
    # A small legend explains confidence without reintroducing position/angle data.
    footer=34+26*len(statuses)
    cv2.rectangle(canvas,(0,height-footer),(width,height),(20,20,20),-1)
    cv2.putText(canvas,'Green: depth available   Yellow: inferred / no depth   Red: uncertain',
                (12,height-footer+22),cv2.FONT_HERSHEY_SIMPLEX,scale,(235,235,235),1,cv2.LINE_AA)
    for index,status in enumerate(statuses):
        text_width=cv2.getTextSize(status,cv2.FONT_HERSHEY_SIMPLEX,scale,1)[0][0]
        fitted_scale=scale*min(1,(width-24)/max(1,text_width))
        cv2.putText(canvas,status,(12,height-footer+48+26*index),cv2.FONT_HERSHEY_SIMPLEX,fitted_scale,(235,235,235),1,cv2.LINE_AA)
    return canvas
