"""Compare detection/identity on a screen-video crop; never invent depth data."""
import argparse
import json
import sys
from pathlib import Path
import cv2
import numpy as np
import mediapipe as mp

sys.path.insert(0,str(Path(__file__).resolve().parents[1]))
from hand_teleop.hand_detection import RecoveringHandDetector,HandIdentity
from hand_teleop.runtime import ROOT


def main():
    parser=argparse.ArgumentParser(description=__doc__)
    parser.add_argument('video')
    parser.add_argument('--crop',required=True,help='camera viewport x,y,width,height in the screencast')
    parser.add_argument('--stop',type=float,default=21)
    parser.add_argument('--stride',type=int,default=6)
    parser.add_argument('--report',default=str(ROOT/'reports/video_flip_review.json'))
    args=parser.parse_args()
    x,y,w,h=map(int,args.crop.split(','))
    if min(x,y)<0 or min(w,h,args.stride,args.stop)<=0:
        parser.error('Invalid crop, stride or duration')
    cap=cv2.VideoCapture(args.video)
    fps=cap.get(cv2.CAP_PROP_FPS)
    if not cap.isOpened() or fps<=0:
        raise ValueError('Cannot read video')
    frames=[]
    index=0
    try:
        while index/fps<args.stop:
            ok,frame=cap.read()
            if not ok:
                break
            if index%args.stride==0:
                if y+h>frame.shape[0] or x+w>frame.shape[1]:
                    raise ValueError('Crop exceeds frame')
                frames.append((index/fps,np.ascontiguousarray(cv2.cvtColor(frame[y:y+h,x:x+w],cv2.COLOR_BGR2RGB))))
            index+=1
    finally:
        cap.release()
    report={'video':str(Path(args.video).resolve()),'crop_xywh':[x,y,w,h],'stride':args.stride,
            'limitations':'Rendered camera viewport includes existing overlays/resizing/compression; no raw depth or ground-truth identities. Counts are not live tracking accuracy.',
            'camera_opened':False,'windows_opened':False,'runs':{}}
    for mode in ('previous','fixed'):
        model=ROOT/'assets/hand_landmarker.task'
        if mode=='previous':
            detector=mp.tasks.vision.HandLandmarker.create_from_options(mp.tasks.vision.HandLandmarkerOptions(
                base_options=mp.tasks.BaseOptions(model_asset_path=str(model)),
                running_mode=mp.tasks.vision.RunningMode.VIDEO,num_hands=2,
                min_hand_detection_confidence=.6,min_hand_presence_confidence=.6,min_tracking_confidence=.6))
        else:
            detector=RecoveringHandDetector(mp,model)
        identity=HandIdentity()
        rows=[]
        try:
            for t,rgb in frames:
                result=detector.detect_for_video(mp.Image(image_format=mp.ImageFormat.SRGB,data=rgb),int(t*1000))
                if mode=='fixed':
                    assigned=identity.assign(result,t)
                else:
                    assigned={side:[i for i,category in enumerate(result.handedness) if category[0].category_name==side]
                              for side in ('Left','Right')}
                    assigned={side:ids if len(ids)==1 else [] for side,ids in assigned.items()}
                rows.append(dict(time_s=t,raw_labels=[category[0].category_name for category in result.handedness],assigned=assigned))
        finally:
            detector.close()
        report['runs'][mode]=dict(frames=len(rows),two_detected=sum(len(r['raw_labels'])==2 for r in rows),
                                 two_assigned=sum(all(r['assigned'].values()) for r in rows),samples=rows)
    Path(args.report).write_text(json.dumps(report,indent=2)+'\n')
    print(json.dumps({mode:{key:value for key,value in run.items() if key!='samples'} for mode,run in report['runs'].items()},indent=2))


if __name__=='__main__':
    main()
