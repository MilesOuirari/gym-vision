# Steady hands and close-hand following — 2026-09-10

The controller previously sent raw landmark geometry into the BrainCo finger
solver even though a separate finger-angle stream was filtered. Small landmark
changes therefore produced large finger-command jumps. The wrist-pose objective
also traded away hand position when palm rotation approached a robot joint limit.

## Changes

- The tracker retains raw `landmarks_model_m` and produces separate
  `landmarks_control_m` for retargeting. Finger directions are filtered in the
  palm frame, so wrist rotation does not drag a smoothed hand shape behind it.
  BrainCo and the optional G1 backends consume this control geometry, including
  during finger-only tracking without depth.
- Wrist position and palm rotation use stronger smoothing for small changes and
  faster response for large movement. Soft deadbands suppress tiny innovations:
  1.5 mm wrist position, 0.025 rad palm rotation and approximately 0.03 rad finger
  direction. They bound the small tracking offset; they do not predict motion.
- Brief missed detections preserve filter history while commands hold. A gap
  longer than 250 ms resets the filters on the next valid observation.
- A stronger preference for the preceding arm pose reduces redundant-joint
  wandering. Changes in elbow visibility alone no longer trigger alternate IK
  branches.
- Wrist pose takes priority over measured forearm guidance. If the complete pose
  remains infeasible, orientation weight is reduced to preserve hand position.
  The relaxed objective stays stable for a steady target and retries full pose
  matching after 1 cm translation or 0.05 rad rotation from its entry pose.
  The overlay continues to report a wrist limit when orientation cannot match.

Shoulder attachment positions remain fixed; arm hinges articulate to reach the
hands. Source joint limits, force limits and position servos are unchanged. No ROS,
PyQt or added diagnostic window is required.

## Reproducible evidence

The deterministic noise fixture uses 180 frames at 30 Hz, discards 30 startup
frames, and adds independent Gaussian noise with standard deviations of 2 mm to
wrist position, 0.035 rad to palm rotation and 0.7 mm to finger landmarks.

| Right-hand fixture metric | Before | After |
|---|---:|---:|
| Largest finger-command change per frame | 23.94° | 2.95° |
| Largest arm-command change per frame | 7.20° | 2.46° |
| Largest stationary finger-joint standard deviation | 5.30° | 1.31° |
| Largest stationary arm-joint standard deviation | 1.57° | 0.67° |

See [before](../reports/brainco_stability_before.json) and
[after](../reports/brainco_stability_after.json). Both hands are included in the
current report; the saved baseline fixture measured the right hand.

In the close-hand fixture with a 30° requested palm rotation, first-update wrist
error decreased from about 28.6 mm to about 2.1 mm. This is a position-priority
tradeoff at a joint limit: orientation error is still reported, not hidden or
claimed to match exactly. Contact response remains disabled, so these checks
measure approach rather than a physical clap impact.

Regression tests pass noisy observations through `HandEstimator`, retargeting and
MuJoCo dynamics for both sides. Additional checks cover 15/30/60 Hz filtering,
slow motion crossing the deadband, a 10 cm step reaching within 5 mm in 100 ms,
fist closing/reopening within 0.1 rad in 500 ms, brief detection loss, and a steady
close-hand target with an incompatible palm angle. These are synthetic checks;
live human tracking accuracy and end-to-end camera/display delay require a live
trial. Complete overlap can still obscure a hand.

```bash
.venv/bin/python -m pytest -q
.venv/bin/python scripts/validate_brainco_stability.py
.venv/bin/python scripts/headless_smoke.py
MUJOCO_GL=egl .venv/bin/python scripts/preview_brainco.py
```

Validation leaves camera and simulator windows closed. Use `./run.sh` when ready
to try the real D435i again. Existing gestures preserve their recorded targets;
reteach to record the improved live following.
