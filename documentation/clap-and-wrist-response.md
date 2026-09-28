# Clapping, close approach and wrist/finger response — 2026-09-09

This records the preceding Inspire-hand correction. The current default and
latest teach/check reports now use [Sharpa Wave](sharpa-replacement.md).

The reported failures were a loose wrist, arms failing to follow close approach,
and no recognizable clap/finger close. Four concrete software causes were found:

1. Identity rejected both hands whenever their wrists were within 0.065 normalized
   image units. Recovery also discarded detections with nearby wrists, even when
   the full skeletons differed. Both rules could suppress a visible clap.
2. A 22 cm translation-box limit held the previous arm command, even if only one
   movement axis exceeded it. A direct 25 cm approach produced **zero arm motion**.
3. Translation required three palm depth anchors even if the wrist itself had
   good depth. An edge-on palm or fist could therefore stop otherwise measurable
   wrist movement.
4. The wrist position servo lagged behind commands, and Inspire fingers were
   limited to the source URDF's 1 rad/s, making a rapid close look unresponsive.

## Current behavior

- Identity compares the full 21-point hand shapes and wrist continuity. Distinct
  tracked hands remain assigned at close approach, including coincident wrists
  when shape establishes identity. Duplicate/ambiguous detections remain held;
  they are drawn as red skeletons instead of disappearing from the camera overlay.
- Hands-mode IK keeps its best bounded solution at a reach limit. Motion along
  reachable axes continues. It reports a limit instead of freezing the entire arm.
- A fresh, valid wrist-depth patch can anchor translation independently of the
  other palm depths. Missing depths remain explicitly missing; this does not
  generate new measured finger/palm coordinates. With all usable position depth
  lost, position holds while detected orientation and finger geometry continue.
- The default **imitation** profile tunes wrist kp/kv to 240/6 and Inspire finger
  kp/kv to 12/0.18. Command rates are 2.5 rad/s for shoulder/elbow, 6 for wrists and
  4 for fingers. Physics still runs normally; joint coordinates are not teleported.
- `./run.sh --motion-profile source` retains the previous rates and gains,
  including source-URDF finger speed of 1 rad/s. The imitation profile deliberately
  exceeds that finger speed for visual simulation; it is not a hardware controller
  or a claim about achievable physical Inspire hand speed. Joint ranges, effort
  limits, meshes, and mimic couplings are retained. Original Monster_ws files are
  unchanged.

The new actuator settings change the default model hash. Teach fresh skills for
this profile; incompatible saved skills remain rejected. No ROS, dashboard or
extra numerical overlays are introduced. Camera status distinguishes lost depth,
uncertain identity and reach/wrist limits.

## Validation

**66 tests passed.** The added regressions exercise both left/right wrist and
finger dynamics, opening after closing, settled velocity and mimic consistency,
close-hand identity, duplicate rejection, measured wrist-only depth, saturation
without freezing or continual drift, return from the reach boundary, source
speed limits, and uncertain camera lines.

`reports/clap_response_before.json` and `reports/clap_response_after.json` use
the same synthetic commands and MuJoCo dynamics:

| Check | Before | After |
|---|---:|---:|
| 60° wrist command, actual angle after 0.30 s | 43.10° | 59.93° |
| Finger-close command, index proximal angle after 0.50 s | 25.48° | 76.62° |
| Direct 25 cm approach, arm-target change norm | 0 rad | 1.54 rad |
| Ideal detected clap, palm-site gap after 1 s | 7.3 mm | 12.4 mm |

The ideal clap already worked when supplied uninterrupted synthetic detections;
the new changes address real tracking gates and response. The small gap is a
kinematic/dynamic result, **not a simulated contact event**: collisions remain off.
Synthetic results do not measure live gesture accuracy or total camera latency.

`reports/clap_live_headless.json` records a real 12-second D435i check at 1280×720
RGB/depth: 359 processed frames, 29.92 Hz tracking, 24.46 ms mean processing and
0.9996 physics real-time factor. No hands were detected, so it establishes
throughput only. The camera was released and no windows opened.

`reports/clap_video_review.json` rechecks the user's annotated screencast. On 105
sampled crops, the current detector assigns both hands in 20 frames, unchanged
from the preceding recovery implementation and up from 6 in the original
label-only pipeline. These are assignment counts, not accuracy. This comparison
does **not** establish improved detection during fully occluded contact.

The headless teach/stop/restart check completed with the new model and tracking
disabled during execution; synthetic fit RMSE is 0.00966 rad. Full detection loss
and genuinely ambiguous overlap still hold commands. Live clapping and rapid
fist/pinch fidelity require an operator check; hidden joints remain estimates.
