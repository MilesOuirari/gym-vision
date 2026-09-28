# Validation — updated 2026-09-10

## Automated checks

**105 tests passed** (`reports/pytest.txt`). The suite checks BrainCo RevoArm/Revo3 as the default, including source
ranges and force bounds, wrist-driven approach with unseen elbows, partial-arm tracking, joint-limit
recovery, settled finger motion, wrist flips, shared camera
coordinates and approaching-clap poses. The real D435i check ran at 30 Hz with
1280×720 aligned color/depth, but no hands were detected. See
[latest stability and close-hand validation](stability-and-close-hands.md),
[current BrainCo validation and previews](brainco-replacement.md),
[previous Sharpa validation](sharpa-replacement.md),
[clap and response evidence](clap-and-wrist-response.md),
[motion-response evidence](natural-hand-motion.md) and
[the wrist correction report](video-flip-fix.md). Coverage includes:

- Source-URDF limits and left/right five-finger coupled-joint dynamics.
- Sharpa source limits, independent knuckles/spread, symmetric dissipative
  servos, thumb direction fitting, pinch settling and opening again.
- Independent ring control and all passive mimic ratios after physics settling.
- Independent two-arm IK with no visible human shoulders.
- One-hand tracking loss holding that side while the other continues.
- Two-arm recording/replay and current default ROS-free initialization.
- Existing geometry, depth validation, filtering, original hand backends and DMP checks.
- Motion response at 15/30/60 Hz, stationary depth-noise suppression, independent
  finger filtering, rotation wrap, loss recovery and first-person hand screen sides.
- Distinct hands with coincident wrists, duplicate-skeleton rejection, measured
  wrist-only depth, continuous workspace saturation, wrist/fist settling and the
  source-speed profile. Unassigned detections remain visible as red camera lines.

Run from the project root:

```bash
.venv/bin/python -m pytest -q
.venv/bin/python scripts/headless_smoke.py  # no camera or windows
MPLCONFIGDIR=/tmp/hand-teleop-matplotlib .venv/bin/python scripts/simple_smoke.py
```

`reports/bimanual_inspire_teach.json` records a real GUI/physics test using
**synthetic observations**: Teach, Start, Stop and restart succeeded; both arms
held during teaching and completed learned execution with tracking disabled.
Training reconstruction RMSE was **0.01272 rad**, tracking **29.23 Hz**, viewer
**29.17 FPS**, physics real-time factor **0.971**. This tests control and learning
plumbing, not human gesture accuracy.

## Earlier plugged-in camera test

`reports/bimanual_inspire_live.json` used the real D435i, both hand estimators and
the native MuJoCo viewer for **30.14 seconds**. ROS was disabled.

| Metric | Measured |
|---|---:|
| Processed frames | 849 |
| Tracking rate | 28.17 Hz |
| Viewer synchronization rate | 29.89 FPS |
| Physics real-time factor | 0.995 |
| Mean / P95 processing | 29.76 / 45.75 ms |
| P95 receive-to-processed | 71.89 ms |
| Frames with at least one valid palm | 33 |
| Valid complete human-arm frames | 0 |

The camera pipeline and simulation ran successfully, but valid palm tracking
was intermittent. **Continuous two-hand live imitation is not yet operator
validated.** This first report did not count left/right or simultaneous validity
separately; current reports additionally expose `valid_frames_by_hand` and
`both_hands_valid_frames`. The interactive run writes
`reports/bimanual_inspire_interactive.json` when the user closes it.

Timing excludes exposure, USB transport and display latency. Viewer rate is
synchronization rate rather than a measured monitor presentation rate. No
end-to-end optical latency or joint-pose ground-truth accuracy was measured.

## Remaining live checks

With the head-mounted camera aimed at both hands, verify which overlay is Left
and Right, then move only one hand at a time. Open/close, rotate and translate each
hand; confirm the corresponding robot wrist and fingers respond. Take one hand
out of view and verify the other keeps responding. Check both hands together,
then a smooth short Teach/Start demonstration. Keep the head steady initially.

Known limits: hand occlusion/depth holes, approximate thumb mapping, coupled
Inspire fingers, IK workspace bounds, no head-motion compensation, and no
physical collisions or gravity. These are prototype limits, not hidden fallback
measurements. The older reports and root `VALIDATION.md` preserve earlier
single-arm / procedural-hand results and do not describe the current default.

## Depth-assisted fist fix and robot-only viewer

New regressions cover deep proximal flexion beyond 90 degrees, metric position
changing with actual depth input, partial palm anchors, rejecting occluded finger
surfaces, retaining finger inference when palm depth disappears, full open/close
of all five Inspire fingers on both sides, and stale-camera hold in fingers-only
mode. Physics tests exercise both actuated and coupled finger joints.

`reports/depth_fist_live.json`: the real D435i and robot-only MuJoCo viewer ran
for 20.04 seconds, 582 processed frames, **29.04 Hz**, viewer synchronization
**29.99 FPS**, physics RTF **0.998**, ROS disabled. The left hand had 293 frames
with finger tracking versus 252 with valid metric palm pose; the right had
5 versus 1. Thus finger commands were available on additional frames where
palm-depth validity previously blocked them. These numbers do not prove correct
open/close imitation: this run did not contain a labelled human fist sequence,
and only one frame had both valid metric palms simultaneously.

The interactive run writes `reports/depth_fist_interactive.json` on
exit. The current UI has a separate 1280×720 joint-overlay camera window beside
MuJoCo, which remains free of numerical overlays and camera insets. Use `--diagnostics` when investigating tracking failures.

## Wrist pivot, clap-like approach and HD camera

New regressions test both wrists rotating 45 degrees around a fixed measured
wrist position. The corrected mapping stays reachable with <15 mm palm error
and <3 degree orientation error. Before correction the same fixed-palm rotation
was rejected with about 67.5 mm error. The checked x-axis rotation now has about
11 mm position and 1.76 degree orientation error. This is kinematic model evidence,
not ground-truth human wrist accuracy.

A gradual synthetic two-hand closing motion reduces simulated palm-center
separation from 394.7 mm to 38.9 mm without rejected IK targets. This validates
the movement mapping, not physical contact or a human clap at full speed.

Camera-overlay regressions verify marker color changes for usable depth, missing
depth and stale/uncertain detections, without mutating captured RGB data. The
D435i's profiles were queried: both RGB8 and Z16 support 1280×720 at 30 Hz.
`reports/hd_wrist_live.json` records the corresponding hardware/GUI test.

The 720p hardware run processed 600 frames in 20.13 seconds: 29.80 Hz tracking,
29.85 viewer synchronizations/s, physics RTF 0.994, and ROS disabled. Both streams
were configured at 1280×720/30 Hz. No hand was detected in this short run, so it
validates camera configuration/GUI throughput only, not live gesture accuracy.
The ongoing user test writes `reports/hd_joint_overlay_interactive.json` on exit.

## Current headless teach/stop/repeat check — 2026-09-09

`reports/headless_wrist_teach.json` confirms the current default two-arm model,
full motion gain and wrist-pivot mapping work through teaching and independent
execution. The synthetic source now supplies separate left/right wrist positions,
so this run exercises the wrist-pivot path rather than the older palm-only path.

Both arms held during recording, fitting succeeded, and execution completed after
a stop/restart with tracking disabled. Training reconstruction RMS was
See `reports/headless_wrist_teach.json` for the latest BrainCo training-fit
error with absolute orientation mapping. The synthetic fixture uses reachable same-side
palm orientations and small wrist displacements. This is
reconstruction of synthetic training data, not a measurement of live human
imitation accuracy. That earlier run passed 90 tests; the current result is above.

No camera device, MuJoCo viewer or application windows were opened. The script
asserts camera/ROS absence and closes runtime resources in a `finally` block.

Per the user's working preference, automated checks should stay headless when
possible. Any GUI test windows must be closed after testing; do not leave them
open unless the user explicitly requests it.

## Video-flip corrections — 2026-09-09

See [video-flip-fix.md](video-flip-fix.md) for current behavior and evidence.
`reports/video_flip_review.json` compares identical screencast crops;
`reports/headless_wrist_teach.json` has been refreshed for the corrected model.
Historical fixed-palm/global-axis behavior and older skill results above do not
represent the current orientation mapping.
