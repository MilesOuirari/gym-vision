# First-person view and motion response — 2026-09-09

This records the view/filter update. The subsequent
[clap and wrist-response correction](clap-and-wrist-response.md) changes default
actuator response and speed limits; its validation is the current result.

The request is to make the robot feel more like the user's own hands. The
prototype retains the installed G1 arms and Inspire FTP hands, the real aligned
RGB/depth input, the separate annotated camera window, and the clean MuJoCo view.

## Changes

- The default virtual camera sits behind and above the shoulders, looking
  forward/down toward the hands. Left hand appears on the left. The old external
  angle remains available with `./run.sh --view orbit`; mouse orbit/zoom still work.
- Filters smooth small resting noise but respond faster to larger movements.
  Bandwidth increases by at most four times, using separate scales for metres
  and radians. No movement is predicted, and detection loss still holds commands.
- Each finger coordinate adapts independently: moving one finger does not
  weaken filtering on a stationary finger or on the other hand.
- Position interpolation preserves vector direction in the palm pose filter;
  orientation follows the shortest quaternion rotation, including Euler wrap.
  Existing wrist-pivot IK, arm-posture regularization and speed limits remain.

The camera preset is an anatomical viewing direction, not a measurement of the
head camera's extrinsics. Initial orientation is still calibrated relative to a
robot neutral pose. It is not an exact image registration or human-sized replica.
Model XML and physical joint limits are unchanged by these particular changes;
skills recorded after the preceding palm-frame correction stay compatible.

## Evidence

**58 tests pass.** New coverage includes moving fingers at 15/30/60 Hz,
stationary depth noise, independent finger filtering, shortest-path rotation,
recovery after loss, and the actual MuJoCo scene camera's forward direction and
left/right palm placement. An offscreen 1280×720 render was visually inspected.
No desktop windows or camera stream were opened for these checks.

`reports/motion_response.json` measures filtering alone for a synthetic
1.2 rad/s ramp with a 60 ms resting time constant:

| Input rate | Previous filter lag | Adaptive filter lag |
|---|---:|---:|
| 15 Hz | 32.7 ms | 15.7 ms |
| 30 Hz | 44.9 ms | 29.1 ms |
| 60 Hz | 52.1 ms | 37.5 ms |

These are equivalent temporal offsets from steady ramp tracking error, **not
end-to-end camera-to-robot latency**. At 30 Hz, the measured filter contribution
fell by about 35%. Actuator dynamics and source joint speed limits add lag.

The headless teach/stop/restart check completed independent learned execution
again (`reports/headless_wrist_teach.json`), with synthetic fit RMSE 0.00966 rad.
The prior real D435i throughput check is documented in [the wrist report](video-flip-fix.md);
it predates this filter change and did not contain detected hands. Live human
movement accuracy after these changes remains unmeasured.

## What prevents an exact human-hand copy

The Inspire hand has six independent actuators for five fingers; distal bends
are mechanically coupled and four fingers have no independent spread actuator.
The source finger command speed is 1 rad/s. The subsequent default imitation
profile permits faster simulated fingers; `--motion-profile source` retains that
source limit. G1 wrist limits still bound palm flips. Occluded
finger joints remain model estimates, and hand overlap can interrupt detection.
Head movement changes camera-relative motion because no world-frame head tracking
is implemented. These constraints are not removed by the visual/filter changes.

On the next requested launch, keep both hands apart and visible for calibration,
then compare slow opening/closing, wrist rotation and translations with a steady
head. Press C to recalibrate after deliberately changing the starting pose.
