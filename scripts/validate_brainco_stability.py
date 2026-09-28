"""Reproducible noisy hand fixtures through control filters, IK and dynamics.

No camera, no GUI. These measurements cannot establish live tracking accuracy.
"""
import json
import sys
import time
from pathlib import Path
import numpy as np
from scipy.spatial.transform import Rotation
sys.path.insert(0,str(Path(__file__).resolve().parents[1]))
from hand_teleop.brainco import BrainCoSimulation,landmarks
from hand_teleop.geometry import finger_angles,StableVectorFilter,StablePoseFilter,HandShapeFilter


def run(side):
    arm=BrainCoSimulation(side)
    rng=np.random.default_rng(34)
    neutral=arm.camera_to_base.inv()*arm.home_rot
    row=dict(valid=True,fingers_valid=True,side=side,palm_position_m=np.array([0,0,.5]),
             wrist_position_m=np.array([0,0,.5]),palm_quaternion_xyzw=neutral.as_quat(),human_joints_rad=arm.rest_angles)
    arm.calibrate(row)
    known=arm.targets.copy();known[7:]=np.clip(.5,arm.limits[7:,0],arm.limits[7:,1]);arm._fk(known)
    points=landmarks(arm.model,arm.kinematic,arm.prefix).copy()
    wrist_filter=StableVectorFilter(.06);rotation_filter=StablePoseFilter(.06);shape=HandShapeFilter(.06)
    commands=[];actual=[];recoveries=0;start=time.monotonic()
    for i in range(180):
        wrist,_=wrist_filter.update(i/30,np.array([0,0,.5])+rng.normal(0,.002,3))
        _,rotation,*_=rotation_filter.update(i/30,np.zeros(3),Rotation.from_rotvec(rng.normal(0,.035,3))*neutral,np.zeros(1))
        raw_points=points+rng.normal(0,.0007,points.shape)
        row.update(wrist_position_m=wrist,palm_quaternion_xyzw=rotation.as_quat(),landmarks_model_m=raw_points,
                   landmarks_control_m=shape.update(i/30,raw_points),human_joints_rad=finger_angles(raw_points))
        arm.accept(row);arm.step(1/30)
        commands.append(arm.desired.copy());actual.append(arm.data.qpos[arm.qadr].copy());recoveries+=arm.recovery_attempted
    q=np.array(commands)[30:];a=np.array(actual)[30:]
    result=dict(arm_std_deg=np.rad2deg(np.std(a[:,:7],axis=0)).tolist(),
                finger_std_deg=np.rad2deg(np.std(a[:,7:],axis=0)).tolist(),
                max_arm_command_step_deg=float(np.rad2deg(np.max(abs(np.diff(q[:,:7],axis=0))))),
                max_finger_command_step_deg=float(np.rad2deg(np.max(abs(np.diff(q[:,7:],axis=0))))),
                recovery_attempts=recoveries,compute_seconds=time.monotonic()-start,approach=[])
    for angle in (0,30,60,90):
        arm.reset();arm.calibrate(row)
        target=arm.wrist_home.copy();target[1]=np.sign(target[1])*.055
        desired_rotation=Rotation.from_euler('y',angle if side=='Right' else -angle,degrees=True)*neutral
        row.update(wrist_position_m=arm.camera_to_base.inv().apply(target-arm.tracking_origin),
                   palm_quaternion_xyzw=desired_rotation.as_quat())
        start=time.monotonic()
        first_error=None
        for _ in range(60):
            arm.accept(row);arm.step(1/30)
            if first_error is None:first_error=arm.ik_position_error
        result['approach'].append(dict(requested_angle_deg=angle,first_wrist_error_m=first_error,wrist_error_m=arm.ik_position_error,
                                       orientation_error_rad=arm.ik_orientation_error,
                                       position_priority=arm.position_priority_active,
                                       mean_control_compute_ms=1000*(time.monotonic()-start)/60))
    return result


def main():
    result=dict(input='synthetic noisy landmarks; not a live accuracy measurement',camera_opened=False,windows_opened=False,
                seed=34,frames=180,fps=30,discarded_startup_frames=30,
                noise_sigma=dict(wrist_m=.002,palm_rotvec_rad=.035,finger_landmark_m=.0007),
                arms={side:run(side) for side in ('Left','Right')})
    output=Path(__file__).resolve().parents[1]/'reports/brainco_stability_after.json'
    output.write_text(json.dumps(result,indent=2)+'\n')
    print(json.dumps(result,indent=2))


if __name__=='__main__':main()
