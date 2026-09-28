# BrainCo RevoArm + Revo3 — 2026-09-10

The default now replaces **both G1 arms and both Sharpa hands** with the official
BrainCo RevoArm/Revo3 assembly. Each arm has seven hinges and each five-finger
hand has 21: **56 actuated coordinates** in the two-arm simulation. There are no
imported torso or leg meshes in this extracted view. A custom fixed shoulder
mount and floor now make the attachment visible. ROS and PyQt remain off.

![BrainCo hands and arms](../reports/brainco_open.png)

See the latest [stability and close-hand correction](stability-and-close-hands.md).

## Why movement changed

The preceding G1 solver penalized shoulder/elbow movement heavily, sometimes
sacrificing a reachable wrist target to keep the arm posture steady. The live
BrainCo controller uses the wrist position to solve all seven arm coordinates
when only a palm is visible; a matched elbow adds measured forearm guidance.
**Shoulder attachments stay fixed.** Synthetic fixtures still exercise
the inferred-arm solver for reachable-pose regression checks.
See [the current joint-control policy](observed-arm-control.md). Bounded steps
and alternate seeds recover from joint-limit branches. A small continuity term resolves redundant poses. It preserves the source
joint ranges, force bounds, link transforms and inertias; it does not make the
robot's joints unlimited.

Both hands share **one camera origin and one rotation**, with motion gain 1 by
default. Initial hand spacing is preserved instead of being independently reset
or rescaled to robot wrist spacing. Calibration sets the shared translation
origin and the first palm-side orientation offset, preserving the user's
palm/back facing. The mapping axes match the default
35-degree downward MuJoCo view. Orbiting the viewer changes the observer only.

Finger retargeting fits 15 normalized segment directions to the 21 Revo3 joints.
This accommodates different human and robot bone lengths. Metacarpal bases stay
fixed when defining the palm frame; finger spread must not rotate that frame.
A backtracking step prevents the thumb solver from oscillating at joint limits.
Angle-only packets retain an approximate fallback; live packets normally supply
model landmarks. No new depth measurements are invented by this fit.

The source MJCF has no actuators. Local position servos use gains 450 for the
first four arm joints, 160 for the wrist group, and 4 for fingers, with damping
ratio 1. Simulation command caps are 1.5 rad/s for shoulder/elbow, 2.5 rad/s for
wrists and 5 rad/s for fingers in imitation mode, or 1.5 rad/s in conservative
mode. These are
prototype controller settings, not manufacturer velocity specifications.
Gravity and contact response remain disabled for visualization/imitation.
The viewer adds 26 non-colliding purple spheres per arm (finger joints and
fingertips) in a visualization-only geometry group so the camera landmarks can
be compared directly with the robot axes.

## Validation

**105 tests passed**, including the prior G1/Sharpa regressions and new BrainCo
checks for source ranges/force bounds, view coordinates, independent finger
mapping, thumb fitting, closing/reopening through actuators, palm flips,
two-hand closing, shared camera coordinates and tracking-loss holds.

- A two-hand fixture closes wrist separation from approximately **54 cm to 8 cm**
  with **no shoulder or elbow observations**, settled per-wrist error under 5 mm,
  fixed shoulder attachments and repositioned elbows. Finger-only changes at the
  final wrist pose keep the arm command stable within 0.002 rad.
- The approaching-clap fixture checks both visible and unseen arm conditions,
  with settled wrist error within 7 mm and orientation error within 0.03 rad.
  These are reachable synthetic fixtures, not contact or live human accuracy.
- Hand-only wrist-roll fixtures span **-70 to +70 degrees**, with palm orientation
  error below 0.02 rad. Arm joints remain available to maintain wrist position.
- Teach, fit, stop, restart and independent execution complete without a camera.
  The latest training reconstruction RMSE is **0.01203 rad**; this measures the
  fit to a synthetic demonstration, not generalization or live accuracy.
  See `reports/headless_wrist_teach.json`.
- The actual plugged-in D435i ran **240 processed frames in 8 seconds (30 Hz)**
  with aligned **1280×720 color/depth** and ROS off. No hands were detected, so
  `reports/brainco_live_headless.json` verifies acquisition/startup, not live
  gesture accuracy. The camera was released afterwards.

![Closing fixture, before contact](../reports/brainco_clap.png)

[Fist](../reports/brainco_fist.png) · [Palm flip](../reports/brainco_palm_flip.png)

These rendered previews use model-generated landmarks passed through the actual
retargeter and actuator dynamics. They are not images of measured human tracking.
Reproduce them without camera or windows:

```bash
MUJOCO_GL=egl .venv/bin/python scripts/preview_brainco.py
.venv/bin/python -m pytest -q
.venv/bin/python scripts/headless_smoke.py
```

## Run and remaining limits

```bash
./run.sh                         # two RevoArms + Revo3 hands, actual camera
./run.sh --hand Right            # one BrainCo arm/hand
./run.sh --robot-hand sharpa     # previous G1 + Sharpa assembly
./run.sh --robot-hand inspire    # original G1 + Inspire assembly
```

C recalibrates the translation origin, Space pauses/starts/stops, T teaches,
M returns to live following, Esc closes. Camera overlays stay in their own
window. Automated checks close their resources; launch only on request.

A single head-mounted camera still loses landmarks during complete occlusion,
fast overlap and some palm flips. Hidden elbow/shoulder positions are not
measured: in default hands mode IK infers a reachable arm posture from the wrist.
Moving the hand moves the elbow as needed, without pretending to know its actual
human position. Use full-arm mode with an external camera if measured arm landmarks
must constrain the robot. Head motion changes camera-relative coordinates. Missing depth holds wrist
translation while fresh detected finger/orientation estimates can continue.
Source joint limits, arm reach and actuator response still apply. Live operator
validation remains necessary; changing models cannot guarantee exact mirroring.

Old G1/Sharpa skills have different dimensions and model hashes and must be
retaught. Learned playback is a fitted motion primitive, not a semantic VLA.

## Source and provenance

[Official BrainCo description repository](https://github.com/BrainCoTech/brainco-description),
revision **f332a6f0dc944e26b82976b637074b03f7ee8a2c**,
`revoarm_system/mjcf/revoarm_bimanual_revo3.xml`.
`scripts/fetch_brainco.sh` reproduces the local asset checkout;
`assets/brainco_source.json` records provenance. Vendor files are unmodified;
adaptations are constructed in memory in `hand_teleop/brainco.py`.

The pinned repository has no LICENSE file. Its README says license information
will accompany the public release. Assets are fetched into an ignored local
directory; no redistribution license is assumed. See [asset inventory](../LICENSES.md).
