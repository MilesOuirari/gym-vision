# Optional floating five-finger backend

The default application is now G1 Gesture Studio; see README.md. This document describes the earlier, explicitly selected floating backend.

A working local prototype for one hand, with metric palm translation, normalized
quaternion orientation, 20 geometric finger-angle estimates, bounded simulated
following, a live dashboard, ROS 2 publishing, and session recording/replay.
This is demonstration capture and playback, **not learning from demonstrations**.

## Start

The environment and model are already installed on this machine:

```bash
cd /home/ghost/realsense_vla_ws/src/hand_teleop
./run.sh --backend floating
```

Keep the D435i stationary. Show the selected hand about 30–60 cm away, with the
wrist and all fingers visible. The input is **not mirrored**. `Right`/`Left` is the
estimator's reported identity; verify this visually before collecting a dataset.
Use `./run.sh --backend floating --hand Left` for the other side.

1. Wait for `VALID`. Green landmark dots have usable local depth; orange dots do not.
2. Hold a comfortable neutral palm pose and click **Calibrate neutral**.
3. Click **Follow: OFF** to enable following. Move the palm in XYZ, rotate it, and
   articulate the fingers. The robot starts with a rate-limited recovery.
4. **Record** starts a new session. **Stop + save** flushes JSONL and exports CSV.
5. **Load + replay** selects a session directory; adjust **Replay speed** as needed.
6. **Stop replay** releases replay control. Calibrate again before live following.
   **Reset simulation** returns to the initial state and clears calibration.

Tracking and following are separate controls. Stopping tracking invalidates
measurements and holds the last commanded robot target. Recording is saved when
the window closes. Stop recording before resetting or recalibrating.

```bash
# Camera-free moving demonstration, explicitly labelled synthetic:
./run.sh --backend floating --synthetic --auto-calibrate --follow

# Measured live run, including ROS, recording and GUI:
./run.sh --backend floating --seconds 30 --auto-calibrate --follow \
  --record sessions/my-demo --report reports/my-run.json

# Offline CPU physics / replay without ROS or a display:
./run.sh --backend floating --synthetic --headless --no-ros --seconds 10 --auto-calibrate --follow
./run.sh --backend floating --replay sessions/my-demo --headless --no-ros --seconds 35

# Optional RGB and aligned depth recording (larger; can reduce throughput):
./run.sh --backend floating --raw

# Configuration: translation gain and filter time constant in seconds:
./run.sh --backend floating --scale 0.7 --smoothing 0.06
```

The default live launcher requires ROS 2 Jazzy. `--no-ros` disables the bridge;
the launcher still sources the installed Jazzy environment. For a machine without
ROS, invoke `.venv/bin/python -m hand_teleop --no-ros` directly.

## Setup and isolation

Ubuntu 24.04 / Python 3.12 and ROS Jazzy are the tested platform. To recreate the
environment, run `./scripts/setup.sh`. This creates a local `.venv` with access to
system ROS/Qt/Numpy packages and installs missing packages inside that venv.
Nothing is installed into system Python or your other projects. NumPy stays at
1.26.4 for compatibility with the existing ROS Python bindings. The RealSense
Python wheel matches the version found in your existing RealSense environments.

`requirements.txt` pins direct dependencies; `requirements-venv.lock` records the
resolved venv dependencies. System package versions and license evidence are in
`reports/`. The official Hand Landmarker task is downloaded to `assets/` and
verified against `assets/hand_landmarker.sha256`. The generated robot has no
downloaded meshes. Internet access is needed only during setup.

If camera initialization fails, close other programs using the D435i and run
`rs-enumerate-devices -s`. In a restricted agent sandbox USB, desktop graphics,
and ROS DDS may require host access; ordinary desktop terminal launches do not
have this agent sandbox restriction. No driver repair or reinstall was needed.

## Architecture

```text
D435i RGB + depth ─ camera.py (SDK alignment, calibrated intrinsics)
                    │ single-slot mailbox; newest frame wins
                    ▼
MediaPipe Tasks ─ tracking.py (RGB landmarks + local model hand geometry)
                    │
geometry.py ─ metric palm frame, local finger angles, quaternion filtering
                    │ single-slot result mailbox
                    ▼
runtime.py ─ validity watchdog, calibration, recording, replay
        ├─ simulation.py / model.py ─ MuJoCo actuators + dynamic free palm
        ├─ ros_bridge.py ─ standard ROS messages and TF
        └─ ui.py ─ camera overlay, embedded simulation, measurements and plots
```

Capture and inference run in separate threads. The main loop owns simulation and
the UI; no other thread mutates MuJoCo state. Capture and result mailboxes each
hold one frame. Replacement counters are exposed in benchmark reports. Recording
is synchronous and optional; raw NPZ compression can increase main-loop latency.
The newest frame is prioritized when the consumer falls behind. There is no
unbounded camera queue. Metric statistics retain at most 18,000 samples. Replay
currently loads the selected JSONL session into RAM; split very long sessions.

## Frames, calibration and angle conventions

All stored coordinates use meters/radians; display uses mm/degrees. Quaternions
are **xyzw**, normalized. MuJoCo's internal wxyz convention is converted explicitly.

| Frame | Definition |
|---|---|
| `camera_color_optical_frame` | RGB optical coordinates: X right, Y down, Z forward |
| `human_palm_right` / `human_palm_left` | Origin: mean of wrist and four MCPs (0,5,9,13,17). X: little MCP→index MCP. Y: wrist→middle MCP orthogonalized against X. Z: X×Y. |
| `robot_base` | Virtual MuJoCo world; fixed throughout the session |
| `robot_hand` | Actual dynamic palm, measured from the MuJoCo free joint |

Depth is aligned to RGB by the RealSense SDK. Each landmark samples a 5×5 patch;
at least eight valid depths in 0.15–1.5 m are required, and a >25 mm interquantile
depth spread rejects edges/discontinuities. The median depth is deprojected with
the **aligned frame's intrinsics and distortion model**, using the SDK. All five
palm anchor depths must be valid. Palm spans outside 25–160 mm and nearly collinear
frames are rejected. RGB/depth timestamp separation must be ≤35 ms.

The palm quaternion maps palm coordinates into camera coordinates. Displayed
roll/pitch/yaw uses SciPy extrinsic `xyz`; Euler displays can wrap or become
singular. Control and differentiation use rotations/quaternions instead.
Angular velocity is `log(R_current R_previous^-1)/dt`, in camera coordinates.
Linear and joint velocities use the source color-frame timestamp differences.
The first frame after loss/gap has **unavailable velocity**, not invented zeros.

The D435i IMU is not used: it would describe camera movement, not hand movement.
Moving the camera invalidates the stationary-camera calibration assumption.

MediaPipe world landmarks are **hand-relative model predictions**, never used as
camera-frame metric position. A separate frame fitted to these points removes
palm rotation for the finger-angle calculation. There is no per-landmark
visibility/confidence output from this estimator; the recording stores `null`
for landmark confidence. The handedness classification score is labelled as such.

Each finger has `spread`, `flex`, `pip`, `dip` proxies, in that order:

- Spread: proximal segment azimuth in the local palm plane; positive rotates +Y
  toward −X, matching the model's +Z hinge.
- Flex: unsigned proximal elevation out of the palm plane. Hyperextension cannot
  be distinguished from flexion by this proxy; independent axial twist is absent.
- PIP and DIP: unsigned angles between adjacent segments (zero means straight).
- Thumb: the same four fields approximate CMC spread/elevation, MCP, and IP.
  They support visible thumb articulation, but are not a fitted anatomical thumb
  model and do not guarantee precise opposition or fingertip contact.

Neutral calibration stores the observed palm pose. Translation uses
`p_home + scale * R_camera_to_base * (p - p_neutral)`, with the configurable scale
and `R_camera_to_base = RotX(180°)`. Orientation uses
`R_camera_to_base * R * R_neutral^-1 * R_camera_to_base^-1 * R_home`.
Home is `[0,0,0.35] m`, `RotX(90°)`. This is a **virtual teleoperation mapping**,
not a measured physical camera↔robot extrinsic transform. The camera/palm and
base/robot-hand TF trees are intentionally separate. Calibration does not subtract
finger angles: an open human hand commands an open model within its limits.

## Robot backend and control limits

Your inspected G1 MJCF has **three fingers and seven actuators per hand**: thumb
0/1/2, index 0/1, middle 0/1. It cannot reproduce five human fingers. Exact joint
names, ranges, axes, and actuator entries are saved in
`reports/g1_hand_inventory.json`.

The selected initial backend is an original primitive five-finger MuJoCo model,
generated by `model.py`. It has 20 independent hinges and a free palm (27 qpos,
26 qvel). Fingers are position actuators with PD gains and bounded force. The
palm dynamically follows a mocap target via a compliant weld; it is **not a
per-frame qpos animation**. Gravity and collisions are disabled for this initial
imitation backend. It is not a validated physical robot or grasp simulator.

Targets are clipped to the MJCF joint ranges, rate-limited to 3 rad/s, and reported
separately from actual joint states. Palm targets are limited to 0.3 m/s, 2 rad/s,
and XYZ workspace `[-.3,-.3,.12]` to `[.3,.3,.8] m`. MuJoCo dynamic joint limits
are soft constraints; tiny solver overshoot is possible. There is no attached
arm, so arm reachability/IK does not apply to this backend. Limit clipping is
shown in the UI. Invalid data or host measurement age >200 ms immediately stops
target advancement; the actuators settle at the last command. Recovery retains
the same speed limits, with no teleportation.

G1 integration should replace `HandSimulation` with a fixed-base, damped arm IK
backend implementing `calibrate/accept/hold/step/state`, plus explicit mapping to
its coupled three-finger hand. Five-finger G1 imitation needs appropriate hand
assets/hardware; it must not be claimed for the installed three-finger model.

## ROS 2 and bags

The launcher publishes:

| Topic | Type / content |
|---|---|
| `/hand_teleop/measurements` | `std_msgs/String`: schema-rich JSON, including validity and source clocks |
| `/hand_teleop/palm_pose` | `geometry_msgs/PoseStamped`, only valid current measurements |
| `/hand_teleop/palm_velocity` | `geometry_msgs/TwistStamped`, only valid derivatives |
| `/hand_teleop/human_joints` | `sensor_msgs/JointState`, geometric estimates |
| `/hand_teleop/robot_targets` | `sensor_msgs/JointState`, bounded targets |
| `/hand_teleop/robot_joints` | `sensor_msgs/JointState`, simulated actual state |
| `/tf` | camera→human palm when valid; base→actual robot hand |

Robot/status messages are published at a target 30 Hz, QoS reliable/depth 1.
Raw device clocks and domains are retained in JSON. ROS palm stamps approximate
host receive time using measured host age; this is **not hardware clock sync**.
After tracking loss, cached TF transforms may remain visible to TF consumers;
consumers must enforce transform age and read the validity status topic.

```bash
source /opt/ros/jazzy/setup.bash
ros2 topic echo /hand_teleop/measurements
ros2 bag record -o my_hand_bag /hand_teleop/measurements \
  /hand_teleop/palm_pose /hand_teleop/palm_velocity /hand_teleop/human_joints \
  /hand_teleop/robot_targets /hand_teleop/robot_joints /tf
```

Live simulation consumes its internal runtime, not replayed ROS commands.
Use the session replay interface to move the simulated hand. `ros2 bag play`
reproduces ROS observation topics for downstream analysis.

## Session format

Each new session directory contains:

- `metadata.json`: schema version, package versions, camera stream settings,
  model/weight hashes, complete generated MJCF, coordinate conventions,
  configuration and initial calibration.
- `samples.jsonl`: approximately 30 Hz snapshots with original source frame/time,
  processing/receive/state timestamps, session time, calibration, validity,
  aligned intrinsics, palm pose, model and metric landmarks, depth-valid mask,
  estimated angles/velocities, targets, actual joints and complete MuJoCo qpos/qvel.
- `numeric.csv`: flattened columns such as `palm_position_m.2`. Missing values
  are blank. JSON uses `null`, never non-standard NaN.
- Optional `frames/0000000.npz`: RGB uint8 and aligned raw depth uint16;
  scale/intrinsics come from the sample/metadata.

Source measurements and simulated states have distinct timestamps, because
inference takes time. Each snapshot records the latest measurement and current
simulation state; repeated source frame IDs are explicitly visible. Consumers
must respect `valid` and `measurement_age_ms`. Auto-calibration after recording
starts is recorded in each sample's `calibration`, even if initial metadata is
uncalibrated. Existing session directories are never overwritten.

Replay checks schema, ordering, finite commands, quaternion norms, and exact model
hash. It follows the recorded **robot target** trajectory through the same
bounded controller. It does not retrain anything, and it is not guaranteed to
reproduce qpos bit-for-bit, particularly at altered replay speeds. Original qpos
and qvel remain available for analysis. Raw-camera re-inference is a later tool.

## Validation and remaining work

See [VALIDATION.md](VALIDATION.md) for measured results and the distinction between
automated, hardware and operator validation. Re-run:

```bash
.venv/bin/python -m pytest -q
MPLCONFIGDIR=/tmp/hand-teleop-matplotlib .venv/bin/python scripts/ui_smoke.py
```

The prototype has not established anatomical angle accuracy, reliable tracking
under severe occlusion, physical grasping, or commercial readiness. Fingers can
be inferred while hidden, and valid palm depth does not prove valid finger
posture. Thumb geometry and single-camera ambiguity are the main retargeting
limitations. SAM could later assist depth foreground masking; it is not needed
for this initial landmark pipeline.

After operator validation: collect consented, varied demonstrations with object
poses and task outcomes; reject low-quality frames; calibrate the target robot;
define actions/observations and train/test splits by session/person; then train
and evaluate a behavior-cloning baseline against held-out demonstrations and
closed-loop simulation tasks. Add temporal policies only after this baseline and
use bounded execution/hold controls. Camera observations, replay and learned
policy evaluation must remain clearly distinguished.

See [LICENSES.md](LICENSES.md) before packaging or commercial distribution.
