"""Offscreen Sharpa poses from model-generated landmarks, not live camera input."""
import json
import sys
from pathlib import Path
import cv2
import mujoco
import numpy as np
from scipy.optimize import least_squares

sys.path.insert(0,str(Path(__file__).resolve().parents[1]))
from hand_teleop.bimanual import BimanualSimulation
from hand_teleop.geometry import finger_angles
from hand_teleop.sharpa import model_landmarks
from hand_teleop.simple_viewer import configure_camera


def main():
    output=Path(__file__).resolve().parents[1]/'reports'
    sim=BimanualSimulation(robot_hand='sharpa',scale=1)
    sim.model.vis.global_.offwidth=1280
    sim.model.vis.global_.offheight=720
    camera=mujoco.MjvCamera();configure_camera(camera,sim)
    option=mujoco.MjvOption();option.geomgroup[0]=0;option.geomgroup[3:5]=0
    report={'input':'model-generated landmark fixtures; not measured human tracking',
            'windows_opened':False,'camera_opened':False,'actuated_joints':sim.model.nu,'poses':{}}
    with mujoco.Renderer(sim.model,height=720,width=1280) as renderer:
        for pose in ('open','fist','pinch'):
            for side,arm in sim.arms.items():
                q=arm.home_qpos[arm.qadr].copy()
                prefix=side.lower()+'_sharpa_'
                if pose=='fist':
                    q[7:12]=[1.3,.2,1.,0,.9]
                    for finger in ('index','middle','ring','pinky'):
                        for suffix,value in [('MCP_FE',1.3),('PIP',1.4),('DIP',1.)]:
                            q[arm.names.index(prefix+finger+'_'+suffix+'_joint')]=value
                elif pose=='pinch':
                    q[12:16]=[.7,0,.7,.4]
                    def error(angles):
                        q[7:12]=angles;arm._fk(q)
                        return arm.kinematic.site(prefix+'thumb_fingertip').xpos-arm.kinematic.site(prefix+'index_fingertip').xpos
                    fit=least_squares(error,[1.1,0,.5,0,.5],bounds=(arm.limits[7:12,0],arm.limits[7:12,1]),max_nfev=150)
                    q[7:12]=fit.x
                arm._fk(q)
                points=model_landmarks(arm.model,arm.kinematic,prefix)
                commands=np.r_[q[:7],arm.finger_targets(finger_angles(points),points)]
                arm.command_joints(commands)
            for _ in range(100):sim.step(.02)
            renderer.update_scene(sim.data,camera,scene_option=option)
            path=output/f'sharpa_{pose}.png'
            cv2.imwrite(str(path),cv2.cvtColor(renderer.render(),cv2.COLOR_RGB2BGR))
            gaps={side:float(np.linalg.norm(sim.data.site(side.lower()+'_sharpa_thumb_fingertip').xpos-
                                           sim.data.site(side.lower()+'_sharpa_index_fingertip').xpos))
                  for side in sim.arms}
            report['poses'][pose]={'preview':path.name,'thumb_index_tip_distance_m':gaps}
    (output/'sharpa_poses.json').write_text(json.dumps(report,indent=2)+'\n')
    print(json.dumps(report,indent=2))


if __name__=='__main__':
    main()
