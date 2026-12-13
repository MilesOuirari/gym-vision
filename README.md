# Hand Tracker

Hand Tracker is a small RealSense-to-MuJoCo prototype. It uses an Intel
RealSense D435i to track both hands and drive two G1 arms fitted with Sharpa
Wave five-finger hands. The project is designed for a head-mounted camera:
MuJoCo shows the simulated robot in one window and the camera image with depth
and hand landmarks in a second window.

This is a simulation and gesture-learning prototype. It does not control a
physical robot and it does not require ROS or PyQt.

The repository also holds a separate Android app, [Gym Assistant](gym-assistant/README.md):
a camera-based exercise form checker that runs its pose model on the CPU cores, GPU or
NPU of a Qualcomm Snapdragon phone. It shares no code with the hand tracker.

## Requirements

- Ubuntu 24.04 (or a similar Linux system)
- Python 3 and `python3-venv`
- Intel RealSense D435i connected by USB
- MuJoCo-compatible OpenGL graphics
- The G1 robot description from `Monster_ws`, normally at:
  `/home/ghost/Monster_ws/src/unitree_ros/robots/g1_29dof_with_hand.xml`

## Installation

Clone the repository and enter it:

```bash
git clone https://github.com/Ahmed-Bouhachem/hand-tracker-.git
cd hand-tracker-
```

Run the setup script once. It creates `.venv`, installs the Python packages,
downloads the MediaPipe hand model, and fetches the pinned Sharpa Wave model:

```bash
bash scripts/setup.sh
```

If the G1 XML is somewhere else, pass its path with `--g1-model` when launching.

## Launch

```bash
./run.sh --robot-hand sharpa --hand Both
```

Keep both hands visible during the first moment so the neutral pose can be
calibrated. The camera window shows the RGB image, hand landmarks, palm axes,
depth status, and red/blue cube detections. Cubes are accepted only when they
are near a detected hand and have a consistent RGB-D position, which prevents
keyboard LEDs and monitor regions from becoming simulated objects.

## Controls

- **Space** — pause or resume live following; during teaching, fit and repeat
- **T** — start recording a gesture
- **M** — return to live following
- **C** — recalibrate the neutral pose
- **Esc** — close both windows

Motion is filtered and rate-limited to human-scale speed. If a measurement is
lost, the robot holds its last safe target instead of jumping.

## Project layout

- `hand_teleop/` — camera, tracking, retargeting, Sharpa model, and viewer code
- `assets/` — checksums and model provenance; large vendor assets are fetched by setup
- `scripts/setup.sh` — one-time environment and model setup
- `documentation/` — architecture, controls, segmentation, and model notes
- `tests/` — focused simulation, tracking, depth, and cube tests

## Verification

Run the tests without opening GUI windows:

```bash
.venv/bin/python -m pytest -q
```

The current Sharpa-focused suite passes 54 tests. For help, include the camera
status text and the terminal output from the launch command when reporting an
issue.
