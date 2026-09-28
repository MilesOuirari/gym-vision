# Architecture and model mapping

```mermaid
flowchart LR
    D[D435i RGB + aligned depth] --> C[Latest-frame capture mailbox]
    C --> P[One two-hand detector pass + body pose]
    P --> G[Person mask gate]
    G --> L[Left palm pose + finger geometry]
    G --> R[Right palm pose + finger geometry]
    L --> LI[Left RevoArm IK + Revo3 mapping]
    R --> RI[Right RevoArm IK + Revo3 mapping]
    LI --> M[One MuJoCo world: both arms]
    RI --> M
    M --> V[Native viewer + live telemetry]
    L --> S[Demonstration recording]
    R --> S
    S --> F[Joint DMP regression]
    F --> M
```

The current default is **BrainCo RevoArm + Revo3**, implemented in `brainco.py`
and combined by `bimanual.py`. Source kinematics and ranges are retained; local
position servos drive 56 hinges. With a live palm-only observation, wrist
position drives all seven arm coordinates through IK and a weak continuity
preference resolves redundant shoulder/elbow motion; a measured elbow adds
forearm guidance. Shoulder attachments remain fixed. See [wrist-driven arm control](observed-arm-control.md).
One camera origin preserves inter-hand spacing, and the first valid palm pose
calibrates the robot's palm-side orientation before relative motion is applied.
The same viewing-frame rotation is used for translation and orientation. Finger direction
fitting drives the 21 hand hinges, with backtracking at joint limits.
See [the complete BrainCo mapping and validation](brainco-replacement.md).

The G1/Sharpa/Inspire sections below document optional legacy backends. Their
spacing normalization, servo gains and wrist-biased IK do not describe BrainCo.

`camera.py` captures SDK-aligned RGB/depth at 1280×720, 30 Hz. A single-slot mailbox
bounds backlog. `tracking.py` runs the hand detector once per frame, then maintains
separate left/right filtering and validity. Wrist-position and full-hand shape
continuity maintain identity when handedness labels change during a flip. Close
wrists are allowed when shape disambiguates the hands; unresolved overlap still
holds. Missing hands trigger a
rate-limited crop detector retry. Head-camera bootstrap assumes separated hands
in image-left/image-right order. Pose Lite also attempts shoulder/elbow/wrist detection.
Before those points are accepted for arm control, `segmentation.py` checks them
against a person mask. The gate has separate backends: `segmentation_sam3.py`
owns the isolated SAM3 client, `segmentation_opencv.py` owns the low-latency
MediaPipe/OpenCV fallback worker, and `segmentation_sam2.py` is the lazy adapter point
for a local SAM2 installation. `--segmentation auto` starts with OpenCV; SAM2
remains an isolated adapter point because its package and checkpoint are not in
this workspace, and SAM3 is an explicit opt-in. The SAM3 worker is isolated in `sam3_worker.py`, so its
torch dependencies cannot block the camera tracker. A stale or disagreeing mask
holds arm commands while allowing fresh hand/finger measurements to continue.
This prevents a keyboard edge or a held object from being interpreted as an
elbow. There is no fabricated anatomical measurement when those landmarks are
unseen.

`g1.py` extracts the selected seven-joint arm from the installed G1 MJCF.
The optional `sharpa.py` adapter imports the pinned left/right Sharpa models, preserving
joint transforms, limits, masses and inertias. It namespaces their assets and
classes, adds a custom wrist mount and canonical palm site, and rebuilds symmetric
position servos from the authored left-hand gains. Slim visual sleeves hide the
G1 mesh shells but preserve the G1 joint tree/inertias. Contacts remain disabled.

Each Sharpa hand has 22 independently actuated hinges; both hands and arms total
58 actuated hinges, with no mimic couplings. Four fingers map independent
spread/MCP/PIP/DIP proxies, subtracting the model's neutral geometric offsets.
Thumb segment directions fit five thumb joints when model landmarks are present;
angle-only inputs use a four-proxy approximation with extra thumb MCP abduction
held neutral. Pinky metacarpal cup remains neutral because it is not measured.
See [Sharpa validation](sharpa-replacement.md).

With the optional `--robot-hand inspire`,
`inspire.py` reads `inspire_hand/FTP_left_hand.urdf` and `FTP_right_hand.urdf`,
retaining source mesh geometry, wrist attachment, masses, full inertias, joint
axes, ranges and mimic ratios. `bimanual.py` combines the two arms in one model and
advances physics once per timestep. There are no torso or leg bodies.

Each Inspire hand has five fingers, **six independently actuated coordinates**
and six coupled passive hinges. With both seven-joint arms, the combined model
has **26 actuators, 38 hinge coordinates and 12 coupling constraints**. It does
not have independent spread control for every finger. All 20 human finger angle
proxies can be estimated, but are mapped to the actual six-control mechanism.

| Finger | Independent joint(s) | Coupled joints |
|---|---|---|
| Thumb | `thumb_1`, `thumb_2` | `thumb_3 = 0.8024 * thumb_2`; `thumb_4 = 0.9487 * thumb_3` |
| Index | `index_1` | `index_2 = 1.0843 * index_1` |
| Middle | `middle_1` | `middle_2 = 1.0843 * middle_1` |
| Ring | `ring_1` | `ring_2 = 1.0843 * ring_1` |
| Little | `little_1` | `little_2 = 1.0843 * little_1` |

Names have `left_` / `right_` prefixes and `_joint` suffixes. Human proximal/distal
flexion estimates are projected onto the coupled mechanism, then clipped to its
limits. Thumb opposition uses a geometric approximation and is not anatomically
calibrated. MuJoCo joint equalities implement the source URDF mimic relations;
see the [official equality reference](https://mujoco.readthedocs.io/en/3.3.1/XMLreference.html#equality-joint).

The optional G1 retargeter uses change from each hand's neutral depth-supported wrist
position. Sharpa maps absolute canonical palm orientation using
`camera_to_base * human_rotation`; calibration does not reset palm/back facing.
Sharpa's camera-to-base rotation matches the default 65-degree downward MuJoCo
view for both translation and orientation, without physical extrinsic calibration.
The optional Inspire controller retains its calibrated relative orientation. Wrist
translation determines a stable arm reference, and the solver favors wrist
joints for orientation. Default motion gain is 1. Initial
two-hand spacing normalizes lateral translation to the robot wrist spacing. A regularized bounded IK solve computes all seven robot arm coordinates.
In default hands mode, an unreachable position saturates to the solver's best
bounded pose, allowing other reachable axes to keep responding. The camera
reports `reach limit` for translation-box clipping. When orientation exceeds
the available joint range, the solver reports `wrist limit`. Full-arm mode
retains its original unreachable-target hold policy. The
visible hand can continue driving its finger controls. Losing one hand detection holds its
arm and fingers independently; it does not stop the other hand. Losing metric depth alone holds wrist translation while fresh hand geometry
continues controlling orientation and fingers. Three consistent palm depth
anchors support metric position, with a fresh measured wrist accepted on its own
when a fist/edge-on palm hides the MCPs. This fallback anchors the model position;
missing measured landmarks stay missing. Orientation uses the filtered RGB-D
palm frame when depth anchors are coherent, and falls back to filtered model
geometry when depth is incomplete.
Finger depth assists only complete geometrically consistent chains. A camera
error or stale frame over 200 ms holds both. The default imitation profile limits
commands to 1.5 rad/s for the first four BrainCo arm joints, 2.5 rad/s for wrists
and 5 rad/s for Revo3 fingers. Wrist actuators use kp=240, kv=6. Sharpa
uses the per-joint authored gains and dampratio=0.9 on both sides; its conservative
profile finger cap is 1.5 rad/s, a prototype setting. Optional Inspire fingers
use kp=12, kv=0.18. The source profile retains the preceding dynamics and rates
(1.5/4/1 rad/s). Imitation exceeds the source finger velocity and is exclusively
a simulation response profile. Joint ranges, effort limits and mimic constraints
remain enforced. These are command
limits, not claims that physical joint velocity never overshoots during dynamics.

Hand identity compares wrist continuity and centered 21-point shape. Close
wrists alone do not reject a clap. Duplicate skeletons and ambiguous matches
remain unassigned; the camera displays these detections in red. Missing hands
are never replaced by a copy of the visible hand.

Live wrist position and palm orientation use soft deadbands and motion-adaptive
smoothing: resting time constant 120 ms at the default base setting of 120 ms,
with up to 16 times the bandwidth for large innovations. Palm-frame finger
segment directions have a 225 ms resting constant and the same bounded adaptation;
raw landmarks remain available separately from the filtered control geometry.
There is no extrapolation. Brief detection losses preserve history until a
250 ms gap. The legacy scalar finger-angle and synthetic fixture filters retain
their earlier behavior. See [stability details](stability-and-close-hands.md).
BrainCo preserves wrist position by relaxing forearm guidance first, then palm
orientation if necessary at joint limits. Recorded metadata includes the policy.

Physics uses a fixed shoulder mount, 2 ms timestep and position actuators.
Gravity and collisions are disabled for the imitation prototype. The model is
not collision-safe or ready to command a physical robot.

`runtime.py` coordinates following, recording and independent learned execution.
`learning.py` fits a phase-dependent joint DMP forcing function using regression.
It generates a demonstrated trajectory from fitted parameters, not live visual
observations. This is an imitation-learning foundation, not a VLA semantic policy
or an ability to generalize to unseen tasks.

The default native viewer intentionally has no inset image or telemetry. A
separate 1280×720 window displays live video with joint lines and depth-status
colors. `--diagnostics` makes the
detailed panel/overlays available when debugging.
