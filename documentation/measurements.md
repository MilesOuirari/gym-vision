# Measurements and stored data

MuJoCo has no numerical overlays by default; the camera window shows joint lines
and depth-status colors. With `--diagnostics`, the
MuJoCo overlay and camera panel show each side separately:

- Human palm XYZ, RPY, linear velocity and angular velocity when valid.
- Simulated palm XYZ, RPY, linear/angular velocity and IK position/orientation error.
- Every actuated arm/hand joint: target angle, actual angle and actual velocity.
- Every passive coupled finger joint: actual angle and velocity, labelled coupled.
- Human elbow angle when measured; otherwise an explicit message that robot
  elbow posture comes from IK.

Displayed positions are mm, angles are degrees, and velocities are mm/s or deg/s.
Stored quantities use SI units (m, rad, m/s, rad/s). Robot velocities are computed
from MuJoCo dynamics; human velocities are timestamped filtered measurement
differences. Unavailable human quantities are shown as unavailable, not zero.

## Coordinate frames

Camera optical coordinates: X right, Y down, Z forward. Palm origin is the mean
of wrist and MCP landmarks 0, 5, 9, 13, 17. Palm X points little-to-index; Y is
orthogonalized wrist-to-middle; Z = X cross Y. Quaternions are xyzw, and displayed
RPY uses extrinsic xyz Euler angles. Euler wrapping is expected near ±180 degrees.

Robot coordinates are the virtual G1 base/world frame. The retargeting rotation
maps camera right to robot -Y, camera down to robot -Z, and camera forward to
robot +X. This is a motion mapping, not calibrated physical camera-to-robot
extrinsics. The head-mounted camera is not localized in a fixed world.

Aligned depth provides metric palm/arm positions. Hand-model local coordinates
provide finger geometry, assisted by measured depth only on complete consistent
finger chains. Palm orientation consistently uses filtered model landmarks;
`palm_orientation_source` records that source independently from depth positioning. Depth at an inferred human joint location is a
surface measurement, not an anatomical joint-center ground truth. Palm depth
validity and plausible dimensions are required. Occluded finger estimates and
thumb opposition remain uncertain. No per-landmark hand confidence is fabricated.

## Files

A new `sessions/NAME/` contains `metadata.json`, `samples.jsonl`, and `numeric.csv`.
Optional `--raw` adds RGB/depth NPZ files. Metadata includes configuration, camera
identity/intrinsics, frame conventions, model XML/hash, model-weight hashes,
calibration, robot names/limits and dependency versions. Original assets remain
external read-only files in `Monster_ws`.

Two-hand sample fields:

- `hands.Left` / `hands.Right`: independent tracking data and validity.
- Per-hand `fingers_valid`: fresh finger geometry, independent of metric palm
  validity; `finger_depth_used`: five booleans identifying depth-assisted fingers.
- `palm_pose_source`: how the depth-supported position was obtained.
- `orientation_valid`, `palm_orientation_source`: separately valid model-derived
  orientation, which can remain available through depth holes.
- `wrist_position_m`, `wrist_position_source`, `wrist_velocity_m_s`: depth-supported
  wrist pivot, source (measured depth or depth-anchored model), and velocity.
- Top-level `valid`: at least one valid hand; `both_hands_valid`: both valid.
- `robot_arms.Left` / `robot_arms.Right`: per-arm target/actual pose, joints and
  velocities, including passive coupled finger coordinates.
- `robot_joint_names` / `robot_target_joints_rad`: concatenated Left then Right,
  26 independently commanded coordinates for the default model.
- `robot_qpos`, `robot_qvel`: full 38-coordinate physics state.
- `teaching_joints_rad`: combined intended commands only when both hands are valid.

Fitted skills under `learned_skills/` include duration, start/goal, DMP basis
parameters, model hash, joint names and source-session provenance. Model mismatch
is rejected. Training reconstruction error measures fit to the demonstration,
not generalization or real-world tracking accuracy.

Robot `rotation_limited` identifies an orientation constrained by joint limits;
`ik_position_error_m` in head-camera mode is the wrist-pivot position error.
Metadata includes the per-joint command-speed limits and local orientation mapping.
