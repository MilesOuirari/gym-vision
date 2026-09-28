import numpy as np
import mujoco
from scipy.spatial.transform import Rotation
from .geometry import JOINT_NAMES
from .model import model_xml


class HandSimulation:
    """Dynamic free palm follows a soft weld; fingers follow limited PD actuators."""
    backend_id = 'prototype_five_finger_v1'
    def __init__(self, side="Right", scale=1., joint_speed=3., linear_speed=.3, angular_speed=2.):
        self.xml = model_xml(side)
        self.model = mujoco.MjModel.from_xml_string(self.xml)
        self.data = mujoco.MjData(self.model)
        self.names = JOINT_NAMES
        ids = [mujoco.mj_name2id(self.model,mujoco.mjtObj.mjOBJ_JOINT,n) for n in self.names]
        self.qadr = self.model.jnt_qposadr[ids]
        self.vadr = self.model.jnt_dofadr[ids]
        self.limits = self.model.jnt_range[ids]
        self.scale, self.joint_speed = scale, joint_speed
        self.linear_speed, self.angular_speed = linear_speed, angular_speed
        self.home = np.array([0.,0.,.35])
        self.home_rot = Rotation.from_euler("x",90,degrees=True)
        self.camera_to_base = Rotation.from_euler("x",180,degrees=True)
        self.workspace_low, self.workspace_high = np.array([-.3,-.3,.12]),np.array([.3,.3,.8])
        self.neutral = None
        self.reset()

    def reset(self):
        mujoco.mj_resetData(self.model,self.data)
        self.target_p, self.target_r = self.home.copy(),self.home_rot
        self.targets = np.zeros(20)
        self.targets[0] = -.85
        self.data.qpos[self.qadr] = self.targets
        self.data.ctrl[:] = self.targets
        self.desired = None
        self.clipped = False
        self.neutral = None
        mujoco.mj_forward(self.model,self.data)

    def calibrate(self,sample):
        if not sample.get("valid"):
            raise ValueError("Calibration requires a current valid palm measurement")
        self.neutral = {"position_m": np.asarray(sample["palm_position_m"]).tolist(),
                        "quaternion_xyzw": np.asarray(sample["palm_quaternion_xyzw"]).tolist(),
                        "side": sample["side"]}

    def accept(self,sample):
        if not sample.get("valid") or self.neutral is None:
            self.desired = None
            return
        if sample.get("side") != self.neutral["side"]:
            self.desired = None
            return
        delta = np.asarray(sample["palm_position_m"])-self.neutral["position_m"]
        p = self.home + self.scale*self.camera_to_base.apply(delta)
        r = self.camera_to_base*Rotation.from_quat(sample["palm_quaternion_xyzw"])*Rotation.from_quat(
            self.neutral["quaternion_xyzw"]).inv()*self.camera_to_base.inv()*self.home_rot
        j = np.asarray(sample["human_joints_rad"])
        self.clipped = bool(np.any(p<self.workspace_low) or np.any(p>self.workspace_high)
                            or np.any(j<self.limits[:,0]) or np.any(j>self.limits[:,1]))
        self.desired = (np.clip(p,self.workspace_low,self.workspace_high),r,
                        np.clip(j,self.limits[:,0],self.limits[:,1]))

    def hold(self):
        self.desired = None

    def step(self,dt):
        # Bounded catch-up: caller measures lost simulation time separately.
        steps = max(0,round(min(dt,.05)/self.model.opt.timestep))
        for _ in range(steps):
            h = self.model.opt.timestep
            if self.desired is not None:
                p,r,j = self.desired
                dp = p-self.target_p
                self.target_p += dp*min(1,self.linear_speed*h/max(np.linalg.norm(dp),1e-12))
                dr = (r*self.target_r.inv()).as_rotvec()
                self.target_r = Rotation.from_rotvec(dr*min(1,self.angular_speed*h/max(np.linalg.norm(dr),1e-12)))*self.target_r
                self.targets += np.clip(j-self.targets,-self.joint_speed*h,self.joint_speed*h)
            self.data.mocap_pos[0] = self.target_p
            self.data.mocap_quat[0] = self.target_r.as_quat()[[3,0,1,2]]
            self.data.ctrl[:] = self.targets
            mujoco.mj_step(self.model,self.data)
        return steps*self.model.opt.timestep

    def state(self):
        return {"robot_joint_names":self.names,"robot_target_joints_rad":self.targets.copy(),
                "robot_actual_joints_rad":self.data.qpos[self.qadr].copy(),
                "robot_actual_joint_velocity_rad_s":self.data.qvel[self.vadr].copy(),
                "robot_target_position_m":self.target_p.copy(),
                "robot_target_quaternion_xyzw":self.target_r.as_quat(),
                "robot_actual_position_m":self.data.qpos[:3].copy(),
                "robot_actual_quaternion_xyzw":self.data.qpos[3:7][[1,2,3,0]].copy(),
                "robot_actual_palm_velocity":self.data.qvel[:6].copy(),
                "robot_qpos":self.data.qpos.copy(),"robot_qvel":self.data.qvel.copy(),
                "robot_sim_time_s":float(self.data.time), "target_clipped":self.clipped}

    def replay_target(self,sample):
        """Replay recorded robot commands through the same bounded controller."""
        p = np.asarray(sample["robot_target_position_m"],float)
        j = np.asarray(sample["robot_target_joints_rad"],float)
        self.desired = (np.clip(p,self.workspace_low,self.workspace_high),
                        Rotation.from_quat(sample["robot_target_quaternion_xyzw"]),
                        np.clip(j,self.limits[:,0],self.limits[:,1]))
