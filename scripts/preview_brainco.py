"""Render BrainCo through retargeting and actuator dynamics; no camera/windows."""
import json
import sys
from pathlib import Path
import cv2
import mujoco
import numpy as np
from scipy.spatial.transform import Rotation
sys.path.insert(0,str(Path(__file__).resolve().parents[1]))
from hand_teleop.bimanual import BimanualSimulation
from hand_teleop.brainco import landmarks
from hand_teleop.geometry import finger_angles
from hand_teleop.simple_viewer import configure_camera


def main():
    sim=BimanualSimulation(robot_hand='brainco',scale=1)
    output=Path(__file__).resolve().parents[1]/'reports'
    camera=mujoco.MjvCamera();configure_camera(camera,sim)
    option=mujoco.MjvOption();option.geomgroup[3:5]=0
    report=dict(input='model-generated fixtures; not live human accuracy',windows_opened=False,camera_opened=False,poses={})
    with mujoco.Renderer(sim.model,height=720,width=1280) as renderer:
        for pose in ('open','fist','approach','clap','palm_flip'):
            sim.reset()
            errors={}
            for side,arm in sim.arms.items():
                q=arm.targets.copy()
                if pose=='fist':
                    q[7:12]=[1.1,1.2,.6,1.1,1.1]
                    for start in (12,16,20,24):q[start:start+4]=[0,1.3,1.3,1.2]
                arm._fk(q);points=landmarks(arm.model,arm.kinematic,arm.prefix)
                row=dict(valid=True,side=side,wrist_position_m=np.array([0.,0,.5]),
                         palm_position_m=np.array([0,.04,.5]),human_joints_rad=finger_angles(points),landmarks_model_m=points,
                         palm_quaternion_xyzw=(arm.camera_to_base.inv()*arm.home_rot).as_quat())
                arm.calibrate(row)
                final=q.copy()
                if pose=='clap':
                    final[:7]=[-.52973,-.1745,.21002,1.08273,-1.51325,.03716,.30861]
                elif pose=='palm_flip':
                    final[4]+=np.deg2rad(70 if side=='Left' else -70)
                for t in np.linspace(0,1,30):
                    known=q*(1-t)+final*t
                    arm._fk(known)
                    positions=arm.kinematic.xpos[[arm.shoulder_body,arm.elbow_body,arm.wrist_body]].copy()
                    target=positions[2].copy()
                    rotation=Rotation.from_matrix(arm.kinematic.site_xmat[arm.palm_site].reshape(3,3))
                    if pose=='approach':
                        target[1]=np.sign(target[1])*((1-t)*abs(target[1])+t*.04)
                        positions[2]=target
                    camera_points=arm.camera_to_base.inv().apply(positions-arm.tracking_origin)
                    row.update(wrist_position_m=camera_points[2],palm_quaternion_xyzw=(arm.camera_to_base.inv()*rotation).as_quat(),
                               shoulder_valid=False,elbow_valid=False,arm_valid=False)
                    arm.command_joints(arm.retarget(row))
                errors[side]=dict(requested_wrist_m=target.tolist(),requested_palm_xyzw=rotation.as_quat().tolist(),
                                  ik_position_error_m=arm.ik_position_error,ik_orientation_error_rad=arm.ik_orientation_error,
                                  elbow_tracking_source=arm.elbow_tracking_source)
            for _ in range(120):sim.step(.02)
            renderer.update_scene(sim.data,camera,scene_option=option)
            cv2.imwrite(str(output/f'brainco_{pose}.png'),cv2.cvtColor(renderer.render(),cv2.COLOR_RGB2BGR))
            for side,arm in sim.arms.items():
                errors[side]['settled_wrist_error_m']=float(np.linalg.norm(arm.data.xpos[arm.wrist_body]-errors[side]['requested_wrist_m']))
                errors[side]['settled_wrist_m']=arm.data.xpos[arm.wrist_body].tolist()
            report['poses'][pose]=errors
            if pose=='open':
                orbit=mujoco.MjvCamera();configure_camera(orbit,sim,'orbit')
                orbit.lookat[:]=[.15,0,.4];orbit.distance=1.3
                renderer.update_scene(sim.data,orbit,scene_option=option)
                cv2.imwrite(str(output/'brainco_shoulder_mount.png'),cv2.cvtColor(renderer.render(),cv2.COLOR_RGB2BGR))
    (output/'brainco_poses.json').write_text(json.dumps(report,indent=2)+'\n')
    print(json.dumps(report,indent=2))


if __name__=='__main__':main()
