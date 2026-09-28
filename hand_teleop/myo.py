"""MyoSim anatomical arm and hand adapter for live two-hand imitation.

The upstream model is musculoskeletal and has many muscle actuators.  The
prototype drives its anatomical joint coordinates with position servos so the
same depth wrist/elbow IK used by the existing live controller can command it
without ROS.
"""

from __future__ import annotations

import numpy as np
import mujoco
from scipy.spatial.transform import Rotation
from pathlib import Path
import sys

from .brainco import BrainCoSimulation, VIEW_ELEVATION
from .geometry import palm_frame


ARM_JOINTS = {
    "Right": [
        "elv_angle_r", "shoulder_elv_r", "shoulder1_r2_r", "shoulder_rot_r",
        "elbow_flexion_r", "pro_sup_r", "deviation_r", "flexion_r",
    ],
    "Left": [
        "elv_angle_l", "shoulder_elv_l", "shoulder1_r2_l", "shoulder_rot_l",
        "elbow_flexion_l", "pro_sup_l", "deviation_l", "flexion_l",
    ],
}

FINGER_JOINTS = {
    "Right": [
        "cmc_flexion", "cmc_abduction", "mp_flexion_r", "ip_flexion_r",
        "mcp2_flexion_r", "mcp2_abduction_r", "pm2_flexion_r", "md2_flexion_r",
        "mcp3_flexion_r", "mcp3_abduction_r", "pm3_flexion_r", "md3_flexion",
        "mcp4_flexion_r", "mcp4_abduction_r", "pm4_flexion", "md4_flexion_r",
        "mcp5_flexion_r", "mcp5_abduction_r", "pm5_flexion_r", "md5_flexion_r",
    ],
    "Left": [
        "cmc_flexion_l", "cmc_abduction_l", "mp_flexion_l", "ip_flexion_l",
        "mcp2_flexion_l", "mcp2_abduction_l", "pm2_flexion_l", "md2_flexion_l",
        "mcp3_flexion_l", "mcp3_abduction_l", "pm3_flexion_l", "md3_flexion_l",
        "mcp4_flexion_l", "mcp4_abduction_l", "pm4_flexion_l", "md4_flexion_l",
        "mcp5_flexion_l", "mcp5_abduction_l", "pm5_flexion_l", "md5_flexion_l",
    ],
}


def _add_position_actuators(spec):
    """Replace muscle controls with bounded position servos for imitation."""
    for actuator in list(spec.actuators):
        spec.delete(actuator)
    names = ARM_JOINTS["Right"] + FINGER_JOINTS["Right"] + ARM_JOINTS["Left"] + FINGER_JOINTS["Left"]
    for name in names:
        joint = spec.joint(name)
        if joint is None:
            raise ValueError(f"MyoSim joint missing: {name}")
        actuator = spec.add_actuator(name=name)
        actuator.target = name
        actuator.trntype = mujoco.mjtTrn.mjTRN_JOINT
        actuator.set_to_position(300.0 if name in ARM_JOINTS["Right"] + ARM_JOINTS["Left"] else 35.0, 12.0)
        actuator.ctrlrange = joint.range
        actuator.ctrllimited = True


def _build_model_spec():
    # build_spec('myoarms') is the stable composed entry point.  It includes
    # the mirrored anatomical arms and all of their authored inertias.
    try:
        from myo_sim.build.compose import build_spec
    except ModuleNotFoundError:
        # Keep the upstream checkout vendored under assets without requiring a
        # global package install or ROS workspace overlay.
        sys.path.insert(0, str(Path(__file__).resolve().parents[1] / "assets" / "myo_sim"))
        from myo_sim.build.compose import build_spec

    spec = build_spec("myoarms")
    _add_position_actuators(spec)
    for side in ("r", "l"):
        site = spec.body(f"capitate_{side}").add_site(name=f"controlled_palm_{side}")
        site.pos = (0.0, 0.0, 0.0)
        site.size = (0.005, 0.005, 0.005)
        site.group = 5
    # Align the control site with the anatomical palm frame instead of using
    # the capitate mesh axes directly. This removes the fixed wrist-axis
    # rotation that otherwise makes a camera palm flip look like a robot-axis
    # error.
    preview = spec.compile()
    preview_data = mujoco.MjData(preview)
    arm_pose = (0.55, 1.15, -0.35, 0.0, 1.1, 0.0, 0.08, 0.18)
    for side in ("r", "l"):
        names = ARM_JOINTS["Right" if side == "r" else "Left"]
        for name, value in zip(names, arm_pose):
            joint = preview.joint(name)
            preview_data.qpos[preview.jnt_qposadr[joint.id]] = value
    mujoco.mj_forward(preview, preview_data)
    chains = {
        "r": [["firstmc_r", "proximal_thumb_r", "distal_thumb_r", "THtip_r"],
              ["secondmc_r", "2proxph_r", "midph2_r", "distph2_r"],
              ["thirdmc_r", "3proxph_r", "midph3_r", "distph3_r"],
              ["fourthmc_r", "4proxph_r", "midph4_r", "distph4_r"],
              ["fifthmc_r", "5proxph_r", "midph5_r", "distph5_r"]],
        "l": [["firstmc_l", "proximal_thumb_l", "distal_thumb_l", "THtip_l"],
              ["secondmc_l", "2proxph_l", "midph2_l", "distph2_l"],
              ["thirdmc_l", "3proxph_l", "midph3_l", "distph3_l"],
              ["fourthmc_l", "4proxph_l", "midph4_l", "distph4_l"],
              ["fifthmc_l", "5proxph_l", "midph5_l", "distph5_l"]],
    }
    for side, chain_names in chains.items():
        points = [preview_data.xpos[preview.body(f"lunate_{side}").id].copy()]
        for names in chain_names:
            for name in names:
                if "tip_" in name:
                    points.append(preview_data.site_xpos[preview.site(name).id].copy())
                else:
                    points.append(preview_data.xpos[preview.body(name).id].copy())
        points = np.asarray(points)
        origin, frame = palm_frame(points)
        cap = preview.body(f"capitate_{side}")
        cap_frame = Rotation.from_matrix(preview_data.xmat[cap.id].reshape(3, 3))
        site = spec.site(f"controlled_palm_{side}")
        site.pos = cap_frame.inv().apply(origin - preview_data.xpos[cap.id])
        site.quat = (cap_frame.inv() * frame).as_quat()[[3, 0, 1, 2]]
    # Keep the anatomical arm meshes and hand visible while moving the passive
    # torso scaffold into a hidden viewer group. Muscle wrap geoms retain their
    # authored group and can be hidden independently by the standalone viewer.
    def mark_groups(body, in_arm=False):
        in_arm = in_arm or body.name in ("myoarm_r_root", "myoarm_l_root")
        if not in_arm:
            for geom in body.geoms:
                geom.group = 4
        for child in body.bodies:
            mark_groups(child, in_arm)

    mark_groups(spec.worldbody)
    for geom in spec.geoms:
        if geom.group in (3, 4):
            rgba = np.asarray(geom.rgba, dtype=float).copy()
            rgba[3] = 0.0
            geom.rgba = rgba
    spec.option.gravity = (0.0, 0.0, 0.0)
    spec.option.timestep = 0.002
    spec.option.integrator = mujoco.mjtIntegrator.mjINT_IMPLICITFAST
    spec.visual.global_.offwidth = 1280
    spec.visual.global_.offheight = 720
    return spec


class MyoArmController(BrainCoSimulation):
    """One arm view into the shared bilateral MyoSim model."""

    def __init__(self, model, data, side, scale, tracking_mode, motion_profile):
        self.model, self.data = model, data
        self.kinematic = mujoco.MjData(model)
        self.side = side
        self.prefix = "r" if side == "Right" else "l"
        self.robot_hand = "myo"
        self.tracking_mode = tracking_mode
        self.motion_profile = motion_profile
        self.arm_dof = len(ARM_JOINTS[side])
        self.names = ARM_JOINTS[side] + FINGER_JOINTS[side]
        ids = [model.joint(name).id for name in self.names]
        self.qadr = model.jnt_qposadr[ids]
        self.vadr = model.jnt_dofadr[ids]
        self.limits = model.jnt_range[ids].copy()
        self.aids = np.asarray([model.actuator(name).id for name in self.names], dtype=int)
        self.palm_site = model.site(f"controlled_palm_{self.prefix}").id
        self.shoulder_body = model.body(f"humphant_{self.prefix}").id
        self.elbow_body = model.body(f"ulna_{self.prefix}").id
        self.wrist_body = model.body(f"capitate_{self.prefix}").id
        self.scale = scale
        self.joint_speed = 8.0
        self.linear_speed, self.angular_speed = 1.0, 10.0
        self.command_speeds = np.r_[[5.0] * self.arm_dof, [8.0] * len(FINGER_JOINTS[side])]
        self.camera_to_base = Rotation.from_euler("y", -VIEW_ELEVATION, degrees=True) * Rotation.from_matrix(
            [[0, 0, 1], [-1, 0, 0], [0, -1, 0]]
        )
        self.translation_gain = np.ones(3)
        self.hand_mimic = []
        self.source_path = self.hand_source_path = None
        self.rest_angles = np.zeros(20)
        self._set_initial_pose()

    def _set_initial_pose(self):
        pose = np.array([0.55, 1.15, -0.35, 0.0, 1.1, 0.0, 0.08, 0.18])
        pose = np.clip(pose, self.limits[:self.arm_dof, 0], self.limits[:self.arm_dof, 1])
        self.data.qpos[self.qadr] = np.r_[pose, np.zeros(len(FINGER_JOINTS[self.side]))]
        mujoco.mj_forward(self.model, self.data)
        self.home_qpos = self.data.qpos.copy()
        self.targets = self.data.qpos[self.qadr].copy()
        self.ik_seed = self.targets.copy()
        self.home, self.home_rot = self._fk(self.targets)
        self.shoulder_home = self.kinematic.xpos[self.shoulder_body].copy()
        self.elbow_home = self.kinematic.xpos[self.elbow_body].copy()
        self.wrist_home = self.kinematic.xpos[self.wrist_body].copy()
        self.upper_length = float(np.linalg.norm(self.elbow_home - self.shoulder_home))
        self.forearm_length = float(np.linalg.norm(self.wrist_home - self.elbow_home))
        self.target_p, self.target_r = self.home.copy(), self.home_rot
        self.workspace_low, self.workspace_high = self.shoulder_home - .75, self.shoulder_home + .75
        self.neutral = self.desired = self.last_wrist_measurement = None
        self.tracking_origin = None
        self.ik_reachable = True
        self.clipped = self.rotation_limited = False
        self.ik_position_error = self.ik_orientation_error = self.ik_elbow_error = 0.0
        self.elbow_tracking_source = "held_no_hand"
        self.elbow_target = self.elbow_home.copy()
        self.arm_translation_held = True
        self.last_recovery_target = None
        self.recovery_attempted = False
        self.position_priority_active = False
        self.pose_rotation_weight = .18
        self.priority_target = None

    def reset_runtime(self):
        self.targets = self.data.qpos[self.qadr].copy()
        self.ik_seed = self.targets.copy()
        self.neutral = self.desired = None
        self.tracking_origin = self.last_wrist_measurement = None
        self.clipped = self.rotation_limited = False
        self.ik_reachable = True
        self.elbow_tracking_source = "held_no_hand"
        self.arm_translation_held = True
        self.last_recovery_target = None
        self.recovery_attempted = False
        self.position_priority_active = False
        self.pose_rotation_weight = .18
        self.priority_target = None
        self.data.ctrl[self.aids] = self.targets
        self._fk(self.targets)

    def finger_targets(self, human, model_points=None):
        h = np.asarray(human, dtype=float)
        if h.shape != (20,) or not np.isfinite(h).all():
            raise ValueError("Expected finite finger estimates")
        # MediaPipe's four proxies per finger are spread, MCP flexion, PIP,
        # DIP. MyoSim exposes the same anatomical coordinates in a different
        # order: flexion, spread, PIP, DIP. Keep the calibrated rest pose and
        # apply only the observed change, so teaching starts without a snap.
        desired = self.targets[self.arm_dof:].copy()
        for finger in range(5):
            h0 = 4 * finger
            q0 = 4 * finger
            delta = h[h0:h0 + 4] - self.rest_angles[h0:h0 + 4]
            desired[q0:q0 + 4] = self.home_qpos[self.qadr[self.arm_dof + q0:self.arm_dof + q0 + 4]]
            desired[q0:q0 + 4] += np.array([delta[1], delta[0], delta[2], delta[3]])
        return np.clip(desired, self.limits[self.arm_dof:, 0], self.limits[self.arm_dof:, 1])

    def calibrate(self, sample):
        super().calibrate(sample)
        self.rest_angles = np.asarray(sample["human_joints_rad"], dtype=float).copy()

    def accept(self, sample):
        if not sample.get("valid") and sample.get("fingers_valid") and self.tracking_mode == "hands":
            try:
                self.desired = np.r_[self.targets[:self.arm_dof], self.finger_targets(sample["human_joints_rad"])]
            except (ValueError, KeyError):
                self.hold()
            return
        try:
            self.desired = self.retarget(sample)
        except ValueError:
            self.hold()

    def state(self):
        spatial_velocity = np.zeros(6)
        mujoco.mj_objectVelocity(self.model, self.data, mujoco.mjtObj.mjOBJ_SITE, self.palm_site, spatial_velocity, 0)
        return {
            "robot_joint_names": self.names,
            "robot_target_joints_rad": self.targets.copy(),
            "robot_actual_joints_rad": self.data.qpos[self.qadr].copy(),
            "robot_actual_joint_velocity_rad_s": self.data.qvel[self.vadr].copy(),
            "robot_target_position_m": self.target_p.copy(),
            "robot_target_quaternion_xyzw": self.target_r.as_quat(),
            "robot_actual_position_m": self.data.site_xpos[self.palm_site].copy(),
            "robot_actual_quaternion_xyzw": Rotation.from_matrix(self.data.site_xmat[self.palm_site].reshape(3, 3)).as_quat(),
            "robot_actual_linear_velocity_m_s": spatial_velocity[3:].copy(),
            "robot_actual_angular_velocity_rad_s": spatial_velocity[:3].copy(),
            "robot_qpos": self.data.qpos.copy(),
            "robot_qvel": self.data.qvel.copy(),
            "robot_sim_time_s": float(self.data.time),
            "target_clipped": self.clipped,
            "elbow_tracking_source": self.elbow_tracking_source,
            "robot_elbow_target_m": self.elbow_target.copy(),
            "ik_recovery_attempted": self.recovery_attempted,
            "shoulder_mount_fixed": True,
            "position_priority_active": self.position_priority_active,
            "arm_translation_held": self.arm_translation_held,
            "ik_reachable": self.ik_reachable,
        }


class MyoBimanualSimulation:
    """Both anatomically shaped MyoSim arms in one MuJoCo world."""

    backend_id = "myosim_anatomical_bimanual_v1"

    def __init__(self, scale=1.0, tracking_mode="hands", motion_profile="imitation"):
        spec = _build_model_spec()
        self.model = spec.compile()
        from myo_sim.build.compose import sanitize_spec_xml
        model_dir = Path(__file__).resolve().parents[1] / "assets" / "myo_sim" / "myo_sim" / "models"
        self.xml = sanitize_spec_xml(spec.to_xml(), asset_dir=str(model_dir), model=self.model)
        self.data = mujoco.MjData(self.model)
        self.robot_hand, self.side, self.scale = "myo", "Both", scale
        self.motion_profile = motion_profile
        self.auto_calibrate = True
        self.arms = {
            side: MyoArmController(self.model, self.data, side, scale, tracking_mode, motion_profile)
            for side in ("Left", "Right")
        }
        self.names = [name for arm in self.arms.values() for name in arm.names]
        self.qadr = np.concatenate([arm.qadr for arm in self.arms.values()])
        self.limits = np.concatenate([arm.limits for arm in self.arms.values()])
        self.command_speeds = np.concatenate([arm.command_speeds for arm in self.arms.values()])
        self.home_qpos = self.data.qpos.copy()
        for arm in self.arms.values():
            arm.home_qpos = self.home_qpos.copy()
        self.home = (self.arms["Left"].home + self.arms["Right"].home) / 2
        self.shoulder_home = (self.arms["Left"].shoulder_home + self.arms["Right"].shoulder_home) / 2
        self.home_rot = self.arms["Right"].home_rot
        self.wrist_home = (self.arms["Left"].wrist_home + self.arms["Right"].wrist_home) / 2
        self.joint_speed = self.arms["Right"].joint_speed
        self.linear_speed, self.angular_speed = self.arms["Right"].linear_speed, self.arms["Right"].angular_speed
        self.camera_to_base = self.arms["Right"].camera_to_base
        mujoco.mj_forward(self.model, self.data)

    @property
    def targets(self):
        return np.concatenate([arm.targets for arm in self.arms.values()])

    @property
    def neutral(self):
        values = {side: arm.neutral for side, arm in self.arms.items()}
        return values if any(values.values()) else None

    @property
    def desired(self):
        return None if all(arm.desired is None for arm in self.arms.values()) else self.targets

    def calibrate(self, sample):
        for side, arm in self.arms.items():
            hand = sample.get("hands", {}).get(side, {})
            if hand.get("valid"):
                arm.calibrate(hand)
        self.align_hand_separation()

    def align_hand_separation(self):
        left, right = self.arms["Left"], self.arms["Right"]
        if not all(arm.neutral and "wrist_position_m" in arm.neutral for arm in (left, right)):
            return
        width = abs(left.neutral["wrist_position_m"][0] - right.neutral["wrist_position_m"][0])
        gain = np.clip(abs(left.wrist_home[1] - right.wrist_home[1]) / width, .25, 3.0) if width >= .12 else 1.0
        for arm in (left, right):
            arm.translation_gain[0] = gain

    def accept(self, sample):
        if self.auto_calibrate and sample.get("valid"):
            for side, arm in self.arms.items():
                hand = sample.get("hands", {}).get(side, {})
                if hand.get("valid") and arm.neutral is None:
                    arm.calibrate(hand)
        self.align_hand_separation()
        for side, arm in self.arms.items():
            hand = sample.get("hands", {}).get(side, {})
            if sample.get("valid") and hand.get("valid"):
                if arm.neutral is None and self.auto_calibrate:
                    arm.calibrate(hand)
                if arm.neutral is not None:
                    arm.accept(hand)
                else:
                    arm.hold()
            elif sample.get("fingers_valid") and hand.get("fingers_valid"):
                arm.accept({**hand, "valid": False})
            else:
                arm.hold()

    def retarget(self, sample):
        if not all(sample.get("hands", {}).get(side, {}).get("valid") for side in self.arms):
            raise ValueError("Both hands must be visible while teaching a two-arm gesture")
        return np.concatenate([arm.retarget(sample["hands"][side]) for side, arm in self.arms.items()])

    def command_joints(self, joints):
        joints = np.asarray(joints, dtype=float)
        if joints.shape != (len(self.names),) or not np.isfinite(joints).all():
            raise ValueError(f"Expected {len(self.names)} finite two-arm commands")
        offset = 0
        for arm in self.arms.values():
            arm.command_joints(joints[offset:offset + len(arm.names)])
            offset += len(arm.names)

    def hold(self):
        for arm in self.arms.values():
            arm.hold()

    def step(self, dt):
        steps = max(0, round(min(dt, .05) / self.model.opt.timestep))
        for _ in range(steps):
            for arm in self.arms.values():
                if arm.desired is not None:
                    arm.targets += np.clip(arm.desired - arm.targets, -arm.command_speeds * self.model.opt.timestep,
                                           arm.command_speeds * self.model.opt.timestep)
                self.data.ctrl[arm.aids] = arm.targets
            mujoco.mj_step(self.model, self.data)
        for arm in self.arms.values():
            arm.target_p, arm.target_r = arm._fk(arm.targets)
        return steps * self.model.opt.timestep

    def reset(self):
        mujoco.mj_resetData(self.model, self.data)
        self.data.qpos[:] = self.home_qpos
        for arm in self.arms.values():
            arm.reset_runtime()
        mujoco.mj_forward(self.model, self.data)

    def state(self):
        states = {side: arm.state() for side, arm in self.arms.items()}
        return {
            "robot_joint_names": self.names,
            "robot_target_joints_rad": self.targets,
            "robot_actual_joints_rad": self.data.qpos[self.qadr].copy(),
            "robot_actual_joint_velocity_rad_s": np.concatenate([s["robot_actual_joint_velocity_rad_s"] for s in states.values()]),
            "robot_qpos": self.data.qpos.copy(), "robot_qvel": self.data.qvel.copy(),
            "robot_sim_time_s": float(self.data.time), "robot_arms": states,
            "ik_reachable": all(s["ik_reachable"] for s in states.values()),
            "target_clipped": any(s["target_clipped"] for s in states.values()),
        }

    def replay_target(self, sample):
        self.command_joints(sample["robot_target_joints_rad"])
