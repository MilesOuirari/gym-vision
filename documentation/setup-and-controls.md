# Setup and controls

## Start the actual camera

```bash
cd /home/ghost/realsense_vla_ws/src/hand_teleop
./run.sh
```

This displays the native MuJoCo robot viewer and a separate 1280×720 RealSense
camera window with finger/wrist/elbow/shoulder lines. No numerical overlays or
camera inset appear in MuJoCo. Both BrainCo RevoArm arms and
Revo3 hands are selected automatically. No ROS environment is
sourced. `--synthetic` is an explicit test option; it is never a camera fallback.
A camera startup failure produces an error rather than synthetic imagery.

The default `--view first-person` places the virtual observer behind and above
the robot shoulders. Left/right match the head-mounted camera convention. You
can rotate/zoom with MuJoCo's mouse controls; `--view orbit` restores the previous
external viewpoint. This is a viewing preset, not measured camera extrinsics.
`--smoothing .12` sets the resting time constant; the filter becomes up to four
times more responsive during movement, without prediction. `--smoothing 0`
disables smoothing. See [motion response](natural-hand-motion.md).

The existing `.venv` contains the required packages. To recreate it, use
`./scripts/setup.sh`; pinned model hashes are under `assets/`. The default BrainCo model is fetched by `bash scripts/fetch_brainco.sh` into
`assets/brainco-description`. See [current model details](brainco-replacement.md).
The optional G1 robot assets are read from `/home/ghost/Monster_ws/src/unitree_ros/robots/g1_description`.
The source repository and meshes are not changed. `--g1-model PATH` selects a
compatible G1 MJCF; Inspire mode expects sibling `inspire_hand/` and `meshes/`.
Sharpa assets come from the pinned public MuJoCo Menagerie checkout in
`assets/mujoco_menagerie/sharpa_wave`; `bash scripts/fetch_sharpa.sh` installs
them without changing the Monster_ws files. `--robot-hand inspire` restores the
preceding hand and arm appearance. Old G1/Sharpa gestures need reteaching for BrainCo's 56-coordinate combined model.
See [previous Sharpa details](sharpa-replacement.md).

The experimental MyoSim option is intentionally not the default: its upstream
asset is a musculoskeletal/anatomical visualization with exposed bone-like
geometry, not the realistic industrial robot mesh used here. Keep the default
BrainCo model for the realistic arm and five-finger hand:

```bash
./run.sh --backend brainco --robot-hand brainco --hand Both
```

The default uses 56 actuated arm/hand coordinates across both sides and does
not require ROS or PyQt. The MyoSim prototype remains available for model
evaluation with `--backend myo --robot-hand myo`, but it should not be used for
the realistic presentation.

### Rejecting false elbows and shoulders

The live pose model is checked against a person segmentation mask before its
shoulder, elbow and pose-wrist points can drive the robot. This prevents a
keyboard edge or an object held in front of the camera from becoming a second
arm. The default `--segmentation auto` uses the OpenCV-backed low-latency person
mask, so the camera starts immediately. SAM2 remains a separate adapter point;
this workspace currently has no SAM2 package or checkpoint, so its mode falls
back safely. Use `--segmentation opencv` (or
the compatibility name `person`) explicitly, `--segmentation sam3` only when
you want the cached SAM3 worker from `/home/ghost/SAM3`, or `--segmentation off`
for diagnosis. If the mask is missing or stale, arm motion is held; hand and
finger tracking can continue. See [segmentation backends](segmentation.md) for
the model boundary and diagnostic commands.

## Head-mounted camera

Aim the camera down/forward so both wrists, palms and fingertips fit in the RGB
image. Start roughly 30–70 cm from the camera, then adjust framing. Use `--diagnostics` if you need to inspect
validity and depth. The accepted metric depth range is 0.15–1.5 m. Keep hands apart
initially; curled/overlapping fingers, poor depth or ambiguous handedness may hold
one side. Each side calibrates independently on its first valid palm pose.

The default `--tracking-mode hands` drives each robot palm from camera-relative
hand movement and solves the robot shoulder/elbow/wrist posture using IK when an
elbow measurement is available. It does not require your shoulders to appear for
wrist/finger tracking. In BrainCo mode, a palm-only live packet drives the
wrist target with full-arm IK and a stable posture preference; wrist rotation
and fingers still follow. A detected elbow adds forearm-direction guidance.
A detected elbow may move without a visible shoulder; shoulder movement requires
both landmarks. See [joint-control policy](observed-arm-control.md). Use `--tracking-mode full-arm` only
with an external camera that sees shoulder, elbow, wrist and hand; this mode also
constrains robot elbow motion with measured arm directions.

Head movement changes the camera coordinate frame. This prototype has no
world-frame head-motion compensation. Hold the head relatively steady while
checking correspondence; press C when you deliberately change the starting pose.

## Colored cube hand-to-hand demo

The live camera also detects compact red and blue cubes. The detector uses HSV
colour masks, rejects long scene blobs, samples aligned D435i depth at the cube
centre, and sends the metric point to a colored mocap cube in MuJoCo. The cube
follows the camera motion in the same calibrated robot frame as the hands; no
ROS topic or PyQt dashboard is required.

Start the working G1 + Sharpa camera setup:

```bash
./run.sh --robot-hand sharpa --hand Both
```

Keep one cube fully visible for the first test. A red or blue box appears with a
bounding box and depth label in the RealSense window and is mirrored in MuJoCo.
The detector hides a cube when its depth becomes invalid. In live mode a new
cube must also be close to a detected hand, and its mask must be compact and
near-square; this prevents keyboard LEDs, monitor areas, and other background
rectangles from becoming simulated cubes. A briefly occluded tracked cube is
kept for less than half a second and then hidden until it is seen near a hand
again.

## Simple viewer controls

The default robot-only viewer uses keyboard controls. Optional `--diagnostics`
adds the former camera panel with **Teach** and **Start/Stop** buttons.

| Action | Button / key | Behavior |
|---|---|---|
| Pause/resume live following | Start/Stop or Space | Holds/resumes both arms. |
| Teach a gesture | Teach or T | Requires fresh valid measurements of both hands; recalibrates and captures the intended motion while the robot holds. |
| Finish teaching and perform | Start/Stop or Space | Fits a DMP and runs it without camera control. |
| Stop or repeat learned motion | Start/Stop or Space | Stops execution; a later Start repeats the learned gesture. |
| Return to live following | M | Returns from learned mode to live camera control. Finish teaching first. |
| Recalibrate | C | Requires both hands visible; unavailable during recording/replay. |
| Close | Esc or close the MuJoCo window | Releases camera and viewer. |

T, Space, M and C work with MuJoCo focused. Native mouse controls rotate/pan/zoom
the scene. The separate camera window displays live video with landmark lines and labels. The detailed camera
panel, image inset and numerical overlays are disabled by default; `--diagnostics` restores them for troubleshooting.

Teach one smooth 2–8 second movement. Both hands must stay valid while teaching;
gaps over 250 ms are rejected by fitting. During learned execution you can remove
your hands. The last saved compatible live skill can be loaded, but startup does
not automatically execute it. Synthetic test skills do not replace live skills.

## Other launch options

```bash
./run.sh --hand Right                    # only the right BrainCo arm
./run.sh --hand Left                     # only the left BrainCo arm
./run.sh --tracking-mode full-arm        # external camera, full human arms visible
./run.sh --synthetic                     # explicitly synthetic test input
./run.sh --synthetic --headless --seconds 10
./run.sh --record sessions/my-new-session # new directory, never overwrites one
./run.sh --skill learned_skills/FILE.json # autonomous fitted motion without camera
./run.sh --replay sessions/SESSION       # raw recorded targets, not learning
./run.sh --diagnostics                   # optional camera/data debugging display
./run.sh --hold                          # begin paused
./run.sh --manual-calibrate              # C required before tracking commands
./run.sh --scale 1 --smoothing 0.12
./run.sh --camera-resolution 640x480      # optional lower capture resolution
./run.sh --segmentation person            # explicit fast person-mask gate
./run.sh --segmentation opencv            # same backend, explicit name
# ./run.sh --segmentation sam2            # only after installing SAM2 + checkpoint
# ./run.sh --segmentation sam3            # SAM3 worker when CUDA is available
```

The optional `--robot-hand inspire` loads the actual local Inspire FTP model.
`--robot-hand five` retains the earlier procedural 20-joint hand, and
`--robot-hand g1` selects the original three-finger hand. Old skills are model
specific and require reteaching when the hand model changes.

The optional old ROS bridge and PyQt dashboard are limited to a selected single
hand; they are not part of the two-hand default.

## Finger closing and depth loss

Fresh hand landmarks drive finger commands independently from metric palm pose.
A closed fist can hide palm anchors; the robot fingers can still close/open while
the wrist rotates. A valid measured wrist can now translate the arm even when
the other palm anchors disappear. If the wrist also lacks depth, three consistent
measured palm anchors can support position; otherwise translation holds.
Orientation uses the filtered RGB-D palm frame when depth anchors are coherent;
it falls back to filtered model geometry when depth is incomplete. Reliable visible finger depths assist the angle
estimates. Hidden finger joints remain estimates, not measured depth.

Losing the hand detection itself, ambiguous identity, stale data or a camera
error still holds affected commands. The default `--motion-profile imitation`
uses bounded simulated response; BrainCo caps are 1.5/2.5/5 rad/s for arm,
wrist and finger coordinates. The first valid palm pose also calibrates the
robot's palm-side orientation, so a palm-facing camera pose is preserved.
For Inspire this exceeds its source finger velocity. All profiles are simulation
settings. Use
`--motion-profile source` for the preceding dynamics and the source finger
command limit of 1 rad/s. Model joint ranges and couplings remain active in both.
Teach a new skill after switching profiles if a saved model hash is incompatible.
Sharpa uses independent position actuators with the authored left-hand gains
applied symmetrically; both profiles retain those gains. Its 4 rad/s imitation
and 1.5 rad/s conservative finger caps are prototype settings, not manufacturer
velocity specifications.
See [the clap correction and measurements](clap-and-wrist-response.md).

## Joint lines and hand clapping

Both RGB and depth now capture at **1280×720, 30 Hz** (queried from the attached
D435i's supported profiles). The camera window starts at 1280×720 and can be
resized. Finger joints and the palm outline are connected; wrist, elbow and
shoulder candidates are labelled when inside the image.

- Green: a tracked landmark has usable measured surface depth.
- Yellow: an inferred image landmark lacks usable depth.
- Red: uncertain pose detection or stale hand data.

The camera footer also reports the segmentation gate. `person mask active` or
`SAM3 person mask active` means arm landmarks are being checked against a person
mask. `Arm landmarks outside person mask; holding arm` means the pose detector
produced points that do not belong to the visible person, so the simulator is
deliberately holding that arm instead of reacting to the background or a held
object. The accepted person region is lightly shaded in the camera window and
outlined in green for visual debugging.

Every hand and arm landmark is drawn as a dot. A dark halo separates adjacent
joints, and a white inner ring marks a dot whose depth sample is being used;
the connecting lines show the kinematic chains. This is the same useful visual
idea as a marker-based motion-capture suit, while the D435i supplies the marker
depth without requiring a physical suit.
Short red, green and blue arrows at each palm show the measured 6D palm frame
sent to MuJoCo. They should rotate smoothly with the real palm; a sudden arrow
flip identifies a tracking-frame problem before it is confused with a robot
mesh or joint-axis problem.

Green does not prove anatomical joint-center accuracy. A head-mounted camera may
not see the elbow/shoulder; the status explicitly says when the elbow is unseen.
Palm-only hands mode still drives the BrainCo wrist position through full-arm IK,
using the previous posture to choose the redundant shoulder/elbow solution. A
measured elbow adds forearm-direction guidance when it is visible. This lets a
hand leave the image and be reacquired at a different position without freezing
the robot arm. `--tracking-mode full-arm` instead requires visible shoulders and
elbows.

The default motion gain is now 1, not 0.5. BrainCo uses a common camera origin for both
wrists, preserving their measured separation. The optional G1 backend retains
its older spacing normalization.
Start with both hands separated and visible, then C to recalibrate if needed.
Wrist orientation rotates the robot palm around its wrist pivot, compensating
for the robot hand's longer wrist-to-palm offset. This avoids rejecting some
otherwise valid wrist rotations.

Slowly bringing the hands together is supported and tested in simulation. Fast
clapping can still lose hand identity/depth at overlap, and robot joint command
speed limits cause lag. There is no simulated contact response, clap detection
or physical-hardware control.

## Automated checks without opening windows

```bash
.venv/bin/python -m pytest -q
.venv/bin/python scripts/headless_smoke.py
```

The second command uses explicitly synthetic observations to check teaching,
stop/restart and independent motion execution through the current wrist mapping.
It does not open the camera or any windows. For development work, close any GUI
test windows when finished unless the user explicitly asks to leave them open.

## Palm flipping

The default BrainCo controller preserves the observed palm direction through the
camera-to-robot rotation. C anchors translation and spacing without resetting
palm/back facing. Motion axes match the default MuJoCo viewing angle; orbiting
the view with the mouse does not change the control axes.
All seven arm joints may participate in reaching the wrist pose; the shoulder
attachment positions remain fixed. Visible elbows guide the inferred arm posture.
Fresh model orientation
continues through depth holes with wrist translation held. Start with hands
apart in their normal left/right order. The optional Inspire backend still uses
relative orientation from calibration. At physical wrist limits
the camera status says `wrist limit`; exact extra rotation is unavailable.
See [the video-flip fix](video-flip-fix.md) for evidence and remaining limits.
Retreat from overlap if identities become uncertain. Old skills must be retaught
because the corrected robot palm frame changes the model hash.

See [steady hands and close-hand following](stability-and-close-hands.md) for the
current control-geometry filters and position priority at wrist limits.
