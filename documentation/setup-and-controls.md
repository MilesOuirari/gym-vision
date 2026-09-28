# Setup and controls

## Installation

From the project directory run:

```bash
bash scripts/setup.sh
```

This creates `.venv`, installs `requirements.txt`, downloads
`assets/hand_landmarker.task`, and fetches the pinned Sharpa Wave assets under
`assets/mujoco_menagerie/sharpa_wave`. The G1 robot description is read from
`/home/ghost/Monster_ws/src/unitree_ros/robots/g1_29dof_with_hand.xml`.

## Launch

```bash
./run.sh --robot-hand sharpa --hand Both
```

The separate camera window shows the RGB image, hand landmarks, wrist/palm
axes, depth status, and red/blue cube boxes. MuJoCo shows both G1 arms and the
Sharpa five-finger hands.

## Controls

- **Space**: pause or resume live following; during teaching, fit and repeat.
- **T**: start teaching after both hands have a fresh valid measurement.
- **M**: return to live following.
- **C**: recalibrate the neutral pose.
- **Esc**: close both windows.

The default hands-only mode follows palms and fingers with wrist-position IK;
visible elbows add guidance when available. Motion commands are rate-limited to
human scale and stale measurements hold the robot safely.

## Colored cubes

The detector uses HSV masks, compact near-square contours, aligned D435i depth,
and hand association. A new cube must be near a detected hand and within a
reasonable 3-D distance of its landmarks. Keyboard LEDs, monitor regions, and
other large background rectangles are rejected. A tracked cube can survive a
short occlusion before it is hidden.
