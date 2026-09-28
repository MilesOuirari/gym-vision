"""Inspect a candidate only: source servos/axes, no tracker or application change."""
import json
from pathlib import Path
import subprocess
import numpy as np
import mujoco
from scipy.spatial.transform import Rotation
import matplotlib
matplotlib.use('Agg')
import matplotlib.pyplot as plt

ROOT=Path(__file__).resolve().parents[1]
SOURCE=ROOT/'assets/mujoco_menagerie/shadow_hand'


def main():
    report=dict(candidate='Shadow E3M5',active_backend_changed=False,camera_opened=False,windows_opened=False,
                source_commit=subprocess.check_output(['git','-C',str(SOURCE.parent),'rev-parse','HEAD'],text=True).strip(),
                mujoco_version=mujoco.__version__,conditions='source position actuators and contacts; zero gravity; root rotated for preview',hands={})
    fig,axs=plt.subplots(2,2,figsize=(10,9),facecolor='#151e2b')
    for column,side in enumerate(('left','right')):
        prefix=side[0]+'h_'
        model=mujoco.MjModel.from_xml_path(str(SOURCE/(side+'_hand.xml')))
        model.opt.gravity[:]=0
        model.body_quat[model.body(prefix+'forearm').id]=[1,0,0,0]
        model.vis.global_.offwidth=640;model.vis.global_.offheight=560
        model.vis.headlight.ambient[:]=.5;model.vis.headlight.diffuse[:]=.6
        data=mujoco.MjData(model);mujoco.mj_forward(model,data)
        axes=[]
        for name in ('WRJ2','WRJ1'):
            joint=model.joint(prefix+name)
            rotation=Rotation.from_matrix(data.body(prefix+'palm').xmat.reshape(3,3))
            axis=data.xaxis[joint.id].copy()
            data.qpos[joint.qposadr[0]]=.1
            mujoco.mj_forward(model,data)
            delta=Rotation.from_matrix(data.body(prefix+'palm').xmat.reshape(3,3))*rotation.inv()
            error=float(np.linalg.norm(delta.as_rotvec()-.1*axis))
            assert error<1e-8
            axes.append(dict(joint=prefix+name,range_deg=np.rad2deg(joint.range).tolist(),single_axis_error_rad=error))
            mujoco.mj_resetData(model,data);mujoco.mj_forward(model,data)
        report['hands'][side]=dict(joints=model.nq,actuators=model.nu,coupled_finger_tendons=model.ntendon,wrist=axes,poses={})
        camera=mujoco.MjvCamera();camera.lookat[:]=[.015,0,.32];camera.distance=.46;camera.azimuth=0;camera.elevation=-12
        option=mujoco.MjvOption();option.geomgroup[3:]=0
        with mujoco.Renderer(model,560,640) as renderer:
            for row,pose in enumerate(('open','curl')):
                data.ctrl[:]=0
                if pose=='curl':
                    for finger in ('FF','MF','RF','LF'):
                        data.ctrl[model.actuator(prefix+'A_'+finger+'J3').id]=.8
                        data.ctrl[model.actuator(prefix+'A_'+finger+'J0').id]=1.6
                    data.ctrl[model.actuator(prefix+'A_THJ5').id]=.4
                    data.ctrl[model.actuator(prefix+'A_THJ4').id]=.5
                    data.ctrl[model.actuator(prefix+'A_THJ1').id]=.6
                for _ in range(1600):mujoco.mj_step(model,data)
                assert np.isfinite(data.qpos).all() and np.isfinite(data.qvel).all()
                report['hands'][side]['poses'][pose]=dict(max_speed_rad_s=float(max(abs(data.qvel))),contacts=data.ncon)
                renderer.update_scene(data,camera,scene_option=option)
                axs[row,column].imshow(renderer.render());axs[row,column].axis('off')
                axs[row,column].set_title(side.title()+' / '+pose,color='white',fontsize=12)
    fig.suptitle('Shadow Hand E3M5 — candidate preview\nSource joints and servos; no camera retargeting yet',color='white',fontsize=15)
    fig.tight_layout(rect=(0,0,1,.94))
    fig.savefig(ROOT/'reports/shadow_candidate.png',dpi=140,facecolor=fig.get_facecolor())
    plt.close(fig)
    (ROOT/'reports/shadow_candidate.json').write_text(json.dumps(report,indent=2)+'\n')
    print(json.dumps(report,indent=2))


if __name__=='__main__':main()
