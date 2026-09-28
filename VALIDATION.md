# Historical validation results — updated 2026-09-08

The current two-arm Inspire implementation is documented in
[documentation/validation.md](documentation/validation.md). Results below are
retained for earlier versions and are not the current defaults.

## Historical procedural five-finger arm, live mirroring, no ROS

The default now attaches the original procedural **five-finger hand** to the
extracted G1 arm: 27 actuated hinge DOFs (7 arm + 20 hand). The original three-finger
hand remains selectable with `--robot-hand g1`. This is a custom simulation hand,
not a claim about the installed G1 hardware.

**29 tests passed** after the change. New checks run both left and right attachments,
verify all 20 finger actuators converge to independent targets, verify ring/little
independence, and test default automatic calibration/mirroring and tracking-loss hold.
They also verify that the ROS bridge is not imported by the default runtime.

`reports/five_finger_no_ros.json` was generated with ROS environment variables
removed and a shell that did not source ROS: **150/150 valid synthetic frames**,
**29.99 Hz**, physics RTF **0.9993**, `ros_enabled: false`. This is synthetic
validation; it does not establish human imitation accuracy.

Earlier measurements below apply to their explicitly labelled previous versions.

## Historical minimal single-arm demo

The default application now uses OpenCV and native MuJoCo, **without PyQt**.
The model contains exactly one shoulder/arm/hand subtree: **14 DOFs**, no torso,
legs or opposite arm. Perception now combines Pose Lite shoulder/elbow/wrist
landmarks with full hand tracking; elbow position is included in retargeting.

`reports/simple_full_arm.json`: a synthetic full-arm demonstration was taught
while the simulated arm held still, then fitted and executed with tracking
disabled. Start/stop/restart passed and independent execution completed. Training
reconstruction RMS was **0.00609 rad (0.35°)**. Measured throughput **29.57 Hz**,
viewer synchronization **29.51 FPS**, physics RTF **0.9823**, including fitting.
These are synthetic motion tests, not your intended gesture's accuracy.

`reports/full_arm_live.json`: a real 20-second camera + both estimators + isolated
G1 arm + native viewer + ROS + numeric-recording run processed **596 frames** at
**29.60 Hz**, viewer sync **29.85 FPS**, RTF **0.9933**. Mean processing **27.26 ms**,
P95 processing **37.79 ms**, P95 receive→processed **57.02 ms**. There were **16
valid arm frames**, **260 valid hand poses**, and only **2 valid combined control
frames**. Most rejection reasons were missing shoulder/elbow/wrist depth or no
body pose in view. This is a working hardware pipeline smoke test, **not usable
full-arm demonstration validation yet**: camera framing/operator positioning
must be corrected before teaching. The historical `valid_palm_frames` field in
that report means combined control validity; current code names it explicitly
`valid_control_frames`.

**25 tests passed**, including two new full-arm checks: no non-selected robot
bodies exist, and moving the observed elbow while holding the same palm pose
changes G1 arm targets. Missing full-arm measurements prevent teaching. Latest
test output: `reports/pytest.txt`. Default viewer import check confirmed that no
`PyQt*` Python modules were imported.

The following sections preserve historical measurements from earlier iterations.
They do not describe the current UI or establish current full-arm accuracy.

The final requested workflow uses the installed **G1 model** and learns a motion
skill from teaching. Earlier floating-hand results remain in `reports/` and are
identified separately; they are not presented as G1 results.

## G1 learning and simulation

`scripts/g1_learning_smoke.py` exercised the GUI with synthetic input:

- Started teaching with valid synthetic palm/finger measurements.
- Verified G1's command targets stayed fixed while teaching samples were captured.
- Fitted a DMP forcing function to retargeted G1 arm/hand samples and saved weights.
- Disabled tracking, then executed the learned gesture on the actual G1 model.
- Verified movement occurred after teaching and execution finished with camera
  validity false. This establishes independence from live mirroring.
- Initial run training reconstruction RMS: **0.00520 rad ≈ 0.30°**. This is a
  training fit measurement, not human imitation accuracy or held-out evaluation.
- GUI around **29.3 FPS**; simulation real-time factor **0.975** across teaching,
  saving/fitting and execution. Synchronous fitting/export caused some lost wall
  time. Latest repeat and provenance: `reports/g1_learning.json`.
- The saved synthetic skill was also executed using `--skill ... --headless
  --no-ros`, with no camera acquisition. See `g1_skill_camera_free.json`.

The source G1 model compiles as 43 actuated hinge DOFs with a fixed base. The
selected side exposes 14 commands: seven arm and seven hand joints. Synthetic
small 6D palm displacement testing achieved approximately **1.34 mm** position
and **0.00992 rad** orientation residual in the IK solver; these are model-space
residuals, not camera measurement accuracy. Unreachable targets retained the
previous reachable arm target. All selected finger actuators followed test
commands within the asserted 0.025 rad tolerance after settling.

## Actual plugged-in D435i + G1 GUI + ROS + numeric recording

A 20-second live run used the actual camera and actual G1 backend, in default
hold/teaching-ready mode (`reports/g1_live.json`):

| Measurement | Result |
|---|---:|
| Processed RGB frames | 600 |
| Valid palm frames | 491 |
| Tracking throughput | 29.98 Hz |
| Embedded visualization | 30.03 FPS |
| MuJoCo real-time factor | 0.9992 |
| Mean inference/pose processing | 25.88 ms |
| P95 processing | 39.01 ms |
| P95 host receive→processed | 47.57 ms |
| Color-frame-number gaps | 28 |
| Capture mailbox replacements | 1 |
| Result mailbox replacements | 19 |

The scene was not a controlled gesture benchmark. Valid/invalid frame counts
reflect whether the selected hand and acceptable palm depth were available, not
a measured tracking-accuracy rate. Frame-number gaps are observed SDK sequence
gaps, not independently measured USB packet loss. Device/mailbox counters include
startup while rate timing starts at the first runtime tick. ROS, simulation,
rendering and numeric recording ran together. Raw RGB/depth compression was off.

An earlier 100-second live floating-hand run produced 2,996 measurements and
1,127 valid palm poses. An independent ROS subscriber received 125 status
messages, 124 robot joint messages, 186 TF messages and 60 valid palm poses over
five seconds (`ros_subscriber.json`). This independently tested the shared ROS
transport; final G1 joint-name/count changes have separate checks.

## Automated tests

The earlier `tests/` checkpoint covered 23 tests:

- Palm rigid-transform equivariance, orthonormal frames and normalized quaternions.
- Finger-angle invariance under palm rotation and individual finger spread.
- Degenerate geometry, metric deprojection, depth holes, depth discontinuities.
- Quaternion angular velocity across the ±180° Euler boundary.
- Loss/recovery derivative validity, camera error hold, and stale-frame watchdog.
- Bounded newest-frame mailboxes; no unlimited camera queue.
- Floating five-finger actuator tracking, joint/workspace/command-speed limits.
- G1 model/actuator inventory, finger coupling/signs, arm IK and unreachable hold.
- DMP fitting, closed start/goal gestures, execution at changed tempo, independent
  start-pose preparation, malformed/gapped/stationary demonstration rejection.
- JSONL/CSV recording, strict finite JSON, replay validation and overwrite refusal.

Run `.venv/bin/python -m pytest -q`; latest output is saved in `reports/pytest.txt`.
Python compilation and `pip check` also passed on the installed environment.

## Earlier floating-backend regression results

The 30-second final floating run achieved 29.78 Hz tracking, 30.01 FPS UI,
0.9993 simulation RTF and 50.23 ms P95 receive→processed time
(`reports/live_final.json`). The first UI scheduler produced only 25 FPS; a
deadline-based scheduler fixed that. A synthetic 10-second recording and
12-second raw replay passed. `ui_controls.json` records calibration/follow,
tracking stop/hold/restart, save/load/replay checks. These preserve coverage for
the optional earlier backend, not the requested G1 learning outcome.

## Not yet validated

- **Your deliberate gesture has not yet been taught and assessed.** You requested
  automated checks for now. Synthetic skill tests do not replace operator review.
- Open/close every human finger, independent spread, thumb opposition/pinch,
  translation/rotation with unchanged finger posture, and deliberate occlusion
  need a structured operator session with reference measurements.
- Camera metric accuracy and anatomical finger angles lack external ground truth.
- Left-side mapping has not been physically checked with a left-hand demonstration.
- No claim of full five-finger G1 imitation: the installed hand has three fingers.
- Raw RGB/depth recording compression throughput has not been benchmarked.
- No collision avoidance, balance, physical robot, object manipulation, contact
  validation, held-out policy learning, or camera-to-display latency measurement.
- PyQt commercial distribution and robot/weight notices need review before release.
