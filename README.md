# Hand Tracker

RealSense D435i to MuJoCo teleoperation for two G1 arms with Sharpa Wave
five-finger hands. The application tracks both hands, uses aligned RGB-D depth
for wrist and finger geometry, displays the camera overlay in a separate window,
and mirrors colored red/blue cubes when they are associated with a visible hand.

## Run

```bash
cd /home/ghost/realsense_vla_ws/src/hand_teleop
./run.sh --robot-hand sharpa --hand Both
```

The viewer opens two windows: the live RealSense camera and the MuJoCo scene.
Press **Space** to pause/resume following, **T** to teach a gesture, **M** to
return to live following, **C** to recalibrate, and **Esc** to close. ROS and
PyQt are not needed.

## Setup

The setup script installs the Python dependencies, downloads the MediaPipe hand
landmarker, and fetches the pinned Sharpa Wave model:

```bash
bash scripts/setup.sh
```

The G1 MJCF is read from `/home/ghost/Monster_ws/src/unitree_ros/robots/`
(`g1_29dof_with_hand.xml`). Use `--g1-model /path/to/model.xml` when it is
located elsewhere.

## What is included

- Bimanual Sharpa MuJoCo model and smooth human-scale motion limits.
- D435i RGB-D capture, two-hand identity recovery, palm orientation, finger
  angles, and depth-assisted wrist positions.
- OpenCV person-mask safety gate and optional SAM2/SAM3 adapters.
- Hand-associated red/blue cube tracking with depth and false-positive rejection.
- Teach and repeat support with documented JSON motion skills.

See the [documentation folder](documentation/README.md) for the architecture,
setup details, segmentation, controls, and Sharpa model notes.

## Verification

```bash
.venv/bin/python -m pytest -q
```

The current Sharpa-focused suite passes 54 tests. This is a MuJoCo simulation and
learning prototype; it does not command physical robot hardware.
