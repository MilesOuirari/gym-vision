import argparse
import json
import time
from pathlib import Path
from .runtime import Runtime


def parse_args(argv=None):
    p = argparse.ArgumentParser(description="RealSense 6D palm and five-finger MuJoCo imitation")
    source = p.add_mutually_exclusive_group()
    source.add_argument("--synthetic",action="store_true",help="explicit synthetic input; camera not used")
    source.add_argument("--replay",help="session directory")
    p.add_argument("--hand",choices=["Both","Right","Left"],default="Both")
    p.add_argument("--tracking-mode",choices=["hands","full-arm"],default="hands",help="head-mounted camera: palms drive arm IK; full-arm requires shoulders/elbows visible")
    p.add_argument("--backend",choices=["brainco","g1","myo","floating"],default=None,help='MyoSim anatomical arms, BrainCo RevoArm, G1, or legacy floating')
    p.add_argument("--g1-model",help="path to installed G1 MJCF with three-finger hands")
    p.add_argument("--robot-hand",choices=['brainco','myo','sharpa','inspire','five','g1'],default=None,help='MyoSim anatomical five-finger arms, BrainCo Revo3, or a G1 hand')
    p.add_argument("--skill",help="learned skill JSON to execute without camera-following")
    p.add_argument("--headless",action="store_true")
    p.add_argument("--camera-resolution",choices=['1280x720','640x480'],default='1280x720',help='RGB and depth capture resolution, 30 Hz')
    p.add_argument("--segmentation",choices=['auto','opencv','person','sam2','sam3','off'],default='auto',
                   help='person mask backend: auto/OpenCV, optional local SAM2, or explicit SAM3')
    p.add_argument("--diagnostics",action="store_true",help="optional numeric overlays and detailed panel; default is clean MuJoCo plus plain camera")
    p.add_argument("--view",choices=['first-person','orbit'],default='first-person',help='first-person hand view (default), or external orbit view')
    p.add_argument("--motion-profile",choices=['imitation','source'],default='imitation',help='responsive simulation (default), or conservative settings (source finger speed for Inspire)')
    p.add_argument("--dashboard",action="store_true",help="optional legacy PyQt dashboard")
    ros=p.add_mutually_exclusive_group()
    ros.add_argument("--ros",dest='no_ros',action='store_false',help='optional ROS bridge; off by default')
    ros.add_argument("--no-ros",dest='no_ros',action='store_true',help='standalone mode (default)')
    p.set_defaults(no_ros=True)
    p.add_argument("--seconds",type=float,default=0)
    p.add_argument("--scale",type=float,default=1.,help='motion gain; 1 follows full displacement (default)')
    p.add_argument("--smoothing",type=float,default=.12,help="resting filter time constant in seconds; smoothing automatically decreases during motion")
    follow=p.add_mutually_exclusive_group()
    follow.add_argument("--follow",dest='follow',action='store_true',help='live mirroring (default)')
    follow.add_argument("--hold",dest='follow',action='store_false',help='hold until teaching/playback starts')
    calibration=p.add_mutually_exclusive_group()
    calibration.add_argument("--auto-calibrate",dest='auto_calibrate',action='store_true',help="first valid hand pose becomes neutral (default)")
    calibration.add_argument("--manual-calibrate",dest='auto_calibrate',action='store_false')
    p.set_defaults(follow=True,auto_calibrate=True)
    p.add_argument("--record",help="new session directory")
    p.add_argument("--raw",action="store_true",help="also record RGB/aligned depth NPZ; may reduce throughput")
    p.add_argument("--report",help="write measured performance JSON")
    args = p.parse_args(argv)
    if args.backend is None:args.backend='brainco' if args.robot_hand in (None,'brainco') else 'myo' if args.robot_hand=='myo' else 'g1'
    if args.robot_hand is None:args.robot_hand='brainco' if args.backend=='brainco' else 'myo' if args.backend=='myo' else 'sharpa'
    if args.backend in ('brainco','myo') and args.robot_hand != args.backend:
        p.error(f'{args.backend} backend requires --robot-hand {args.backend}')
    if args.backend not in ('brainco','myo') and args.robot_hand in ('brainco','myo'):
        p.error(f'{args.robot_hand} hand requires --backend {args.robot_hand}')
    if args.seconds < 0 or not .01 <= args.scale <= 5 or not 0 <= args.smoothing <= 1:
        p.error("seconds must be nonnegative; scale .01–5; smoothing 0–1 seconds")
    if args.hand=="Both" and (args.backend not in ('g1','brainco','myo') or args.dashboard or not args.no_ros):
        p.error("Both hands use the standalone arm viewer; select one hand for legacy floating/dashboard/ROS modes")
    if args.backend in ('brainco','myo') and (args.dashboard or not args.no_ros):
        p.error(f'{args.backend} simulation uses the standalone viewer with ROS disabled')
    return args


def main():
    args=parse_args()
    rt = Runtime(args)
    try:
        if args.headless:
            while not args.seconds or time.monotonic()-rt.started < args.seconds:
                rt.tick()
                time.sleep(.002)
        elif args.dashboard:
            from .ui import run_ui
            run_ui(rt)
        else:
            from .simple_viewer import run_simple
            run_simple(rt)
    except KeyboardInterrupt:
        pass
    finally:
        report = rt.report()
        rt.close()
        print(json.dumps(report,indent=2))
        if args.report:
            Path(args.report).write_text(json.dumps(report,indent=2)+"\n")


if __name__ == "__main__":
    main()
