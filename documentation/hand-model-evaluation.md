# Hand-model evaluation — 2026-09-25

The user reports that the current hands still rotate unnaturally and asks for a
more realistic model. This evaluation compares replacement candidates and checks
one locally. It does not claim that a different mesh fixes camera retargeting.

## Recommendation

For this project, the current **BrainCo RevoArm + Revo3** remains the default
only for compatibility with existing sessions. The immediately available
visual alternatives are **Sharpa Wave** (five-finger G1 hand, already wired to
the live tracker) and **Inspire FTP** (five-finger G1 hand, also wired). Both
are selectable without changing the BrainCo code:

```bash
./run.sh --robot-hand sharpa --hand Both
./run.sh --robot-hand inspire --hand Both
```

Sharpa is the first alternative to try for a cleaner hand silhouette. **MyoSuite
/ MyoSim MyoArm + MyoHand** is
useful for anatomical joint experiments, but its exposed musculoskeletal
geometry looks like a skeleton and is not a good presentation model.

For anatomical joint behavior, MyoSim explicitly models
The current upstream arm explicitly models forearm pronation/supination separately
from wrist flexion/deviation, finger MCP/PIP/DIP joints and thumb CMC/MCP/IP joints.
It includes the shoulder and elbow, which fits the user's full-arm requirement.
This is an anatomical musculoskeletal model, not a ready-to-use robotic hand
controller or a photorealistic skin avatar. Recommendation is an engineering
judgment based on its stated anatomical scope; live imitation is not validated.
[Official model description](https://github.com/MyoHub/myo_sim/blob/main/myo_sim/models/arm/README.md).

The upstream builder supports `myoarms` and `myohands`, including mirrored left
counterparts. The current package declares MuJoCo >=3.4; this project runs 3.3.7.
Evaluate it in an isolated environment before changing the working application.
Camera retargeting and a motion controller are still required; native muscle
controls cannot receive our existing position targets directly. A joint-servo
adaptation would need to be identified as an imitation controller, not a validated
muscle-control simulation. [Builder/model list](https://github.com/MyoHub/myo_sim),
[dependencies](https://github.com/MyoHub/myo_sim/blob/main/pyproject.toml).

For the user's earlier preference for a **human-shaped robotic hand**, the
candidate is **Shadow Dexterous Hand E3M5**. Menagerie supplies left/right hands
and authored position actuators. It has 24 joints and 20 actuators, including two
wrist joints; four distal finger pairs share tendon commands. It is not a full
arm, and four coupled tendon commands cannot independently specify both distal
joint angles. [Official MuJoCo model](https://github.com/google-deepmind/mujoco_menagerie/tree/main/shadow_hand),
[manufacturer](https://shadowrobot.com/dexterous-hand-series/).

## Local Shadow check

Fetched the `shadow_hand` directory at the existing Menagerie pin
`8161bba264d7fa7c99ca301e91e7fb44737676ad`. Source files remain unchanged.

- Both source models compile in the installed MuJoCo 3.3.7.
- Each has 24 joints, 20 actuators and four coupled finger tendons.
- Separate 0.1 rad wrist-joint perturbations produce the expected palm rotation
  about the corresponding source axis (residual below 1e-8 rad for both wrists
  on both hands). This verifies source-axis consistency, not human-camera mapping.
- Source servos simulate open and curled poses with finite state and settle to
  low speed. Gravity is disabled and the fixed forearm is reoriented in memory
  for the preview; source contact definitions and joint limits are retained.
- No camera, application or GUI window is opened by the check.

![Shadow candidate, source-servo poses](../reports/shadow_candidate.png)

[Measured results](../reports/shadow_candidate.json). Reproduce:

```bash
git -C assets/mujoco_menagerie sparse-checkout add shadow_hand
MUJOCO_GL=egl MPLCONFIGDIR=/tmp/hand-teleop-matplotlib \
  .venv/bin/python scripts/inspect_shadow_candidate.py
```

Shadow's local wrist ranges are approximately -30° to +10° (`WRJ2`) and -40°
to +28° (`WRJ1`). Those are not wider than the current BrainCo wrist ranges.
Consequently, replacing BrainCo with Shadow alone does not establish that the
reported rotation limitation will improve. The appearance and source kinematic
layout can be assessed from this preview; the live tracker is not connected to it.

## Current mapping findings

The current application preserves BrainCo's source axes and constructs a palm
frame from wrist/metacarpal landmarks. It maps that frame through a fixed 35°
camera-to-robot transform. The IK solver can then reduce the palm-orientation
weight to preserve hand position at limits. That intentional approximation is
one confirmed reason the display can depart from the measured palm rotation.
It is not proof that the vendor's joint axes themselves are incorrect.

A replacement must be validated by separate bend, spread, thumb opposition,
wrist bend and forearm-roll motions, then by two-hand approach with actual
camera observations. Unseen elbow/forearm configurations remain ambiguous from
a single head-mounted camera. The anatomical model improves the representation;
it does not supply missing measurements.

## State of the project

The MyoSim arm adapter is implemented behind an explicit `myo` backend for
evaluation only; it is not the visual default because its mesh is skeletal.
It composes the upstream mirrored anatomical arms, replaces the upstream muscle
actuators with bounded position servos for the imitation prototype, and maps
the existing depth wrist/elbow IK plus five-finger landmark angles into the
model's shoulder, elbow, forearm, wrist, thumb and finger coordinates. The
default remains BrainCo so existing sessions are unchanged; run the MyoSim
prototype with:

```bash
.venv/bin/python -m hand_teleop \
  --backend myo --robot-hand myo --hand Both
```

The model is a more anatomical arm/hand representation, but its position-servo
adapter is an imitation controller rather than validated muscle control. The
MyoSim upstream package currently declares MuJoCo 3.4 or newer; this adapter
uses the project's installed MuJoCo 3.3.7 and the arm composition path that
compiles there. Validate camera motions on the actual D435i before treating the
mapping as a general robot policy.
