# Hand Tracker — RealSense hands and arms in MuJoCo

Hand Tracker tracks both hands with the real **Intel RealSense D435i** and drives
**two BrainCo RevoArm arms with Revo3 five-finger hands**. Each side has seven arm
joints and 21 hand joints. Both G1 arms and both Sharpa hands have been replaced.

MuJoCo shows the robot. A separate **1280×720 camera window** shows the live image,
joint lines and depth-status colors. **No ROS or PyQt is needed.**

```bash
cd /home/ghost/realsense_vla_ws/src/hand_teleop
./run.sh
```

Depth-tracked wrist positions and palm orientations drive the arm. In the live
head-mounted hands-only mode, palm-only observations drive wrist position with
full-arm IK and a stable posture preference. Measured elbows add forearm
guidance. The shoulder attachments remain
fixed. Both hands share one camera frame, preserving hand separation at
motion gain 1. Calibration anchors translation without resetting palm/back
facing. Finger segment directions fit the articulated BrainCo model.

Control geometry now filters small landmark changes to reduce vibration, with
faster response during deliberate motion. At rotation limits, hand position
takes priority so the hands can still approach. See [stability changes and measured
fixture results](documentation/stability-and-close-hands.md).

The camera's aligned depth anchors wrist position and assists finger estimates.
Hidden finger joints remain model inferred. The overlay distinguishes measured
elbow guidance from an elbow hold. An external camera is needed to measure your
actual offscreen elbow position. Moving your head changes the
camera-relative coordinates. Source arm reach and joint limits still apply.

Arm pose landmarks are additionally checked against a person segmentation mask,
so background objects are not allowed to become shoulders or elbows. With
`--segmentation auto` starts with a fast OpenCV-backed person mask. SAM2 has a
separate adapter point, but its package and checkpoint are not present in the
current workspace, so `--segmentation sam2` safely falls back to OpenCV. SAM3
remains available explicitly with `--segmentation sam3`. If the mask and pose
disagree, the arm holds while hand and finger tracking continue.
See the [segmentation backend guide](documentation/segmentation.md) for the
data flow, worker boundary, and backend commands.

**Space** pauses/starts/stops, **T** teaches, **M** returns to live following,
**C** recalibrates, **Esc** closes. MuJoCo is clean by default;
`--diagnostics` enables numerical details. Old G1/Sharpa gestures need reteaching
because the BrainCo model has different joints and model hashes.

**105 automated tests pass**, covering hand approach without elbow detections, stationary arm
stability during finger motion, partial elbow tracking, recovery from joint
limits, finger closure and wrist rotation. See the current validation report. A fixed
shoulder mount makes the arm attachment visible. Teach/repeat runs independently after recording.
The real camera check processed 240 frames at 30 Hz, but detected no hands, so
live gesture accuracy still needs operator validation. Complete occlusion can
still stop tracking. This is a simulation and motion-learning prototype, not a
physical robot controller or a trained semantic VLA policy.

![BrainCo arms and hands, synthetic fixture](reports/brainco_open.png)

See the **[documentation folder](documentation/README.md)** and
**[BrainCo changes, previews and validation](documentation/brainco-replacement.md)**.
The latest [wrist-driven arm control policy](documentation/observed-arm-control.md)
explains measured and inferred elbow movement.

```bash
./run.sh --hand Right                 # one BrainCo arm and hand
./run.sh --view orbit                 # external arm view
./run.sh --tracking-mode full-arm     # camera sees shoulders and elbows
./run.sh --robot-hand sharpa          # previous G1 + Sharpa assembly
./run.sh --robot-hand inspire         # previous G1 + Inspire assembly
./run.sh --synthetic                  # explicit camera-free test
.venv/bin/python -m pytest -q
.venv/bin/python scripts/headless_smoke.py
```

If assets are missing, run `bash scripts/fetch_brainco.sh`. The model comes from
[BrainCo's official repository](https://github.com/BrainCoTech/brainco-description),
pinned in `assets/brainco_source.json`. See [asset provenance](LICENSES.md).
Automated checks leave no windows open; the application runs on a launch request.
