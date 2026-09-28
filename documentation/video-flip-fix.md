# Hand-flip and loose-arm correction — 2026-09-09

This records the first wrist correction. The later
[clap and wrist-response fix](clap-and-wrist-response.md) supersedes its close-hand
rejection, depth-anchor fallback and default actuator speed/dynamics settings.

The user's 24.75-second screencast shows missing hand markers around 12–13
seconds, followed by mismatched wrist poses and excessive arm movement. The
screencast contains rendered video and annotations, not raw depth or joint logs.

## Changes

1. **Canonical robot palm axes.** The Inspire palm site now uses the same axis
   convention as the tracked human palm: X little-to-index, Y toward the fingers,
   Z = X cross Y. Orientation uses `robot_neutral * inverse(human_neutral) * human`,
   rather than applying the translation's camera-to-base rotation to wrist flips.
2. **Stable arm posture.** Wrist translation determines a reference shoulder/elbow
   posture. The final solve strongly favors that posture and uses the wrist joints
   for hand rotation. Repeated flips no longer redistribute rotation across the
   whole arm when the wrist can perform it.
3. **Rotation survives depth holes.** Orientation comes consistently from filtered
   hand-model geometry. A fresh detected hand can rotate and move its fingers while
   wrist translation holds at the last valid metric position. A missing detection
   or stale camera still holds commands; hidden movements are not extrapolated.
4. **Hand identity and reacquisition.** Spatial continuity assigns detections across
   handedness-label changes. Close overlap or equally plausible assignments remain
   unassigned. Bootstrap after a long loss assumes a head-mounted camera and hands
   separated in image-left/image-right order. This is not suitable for initially
   crossed arms or an externally facing camera without adjusting that assumption.
   When a hand is missing, an independent detector retries a left/right crop at
   most once every 80 ms. Primary detection/presence thresholds are 0.5.
5. **Wrist response.** Simulated wrist commands are limited to 4 rad/s, while the
   first four arm joints retain 1.5 rad/s and Inspire fingers retain their source
   1 rad/s limit. The installed URDF wrist-roll limit is 37 rad/s; no physical robot
   is commanded. Position actuator dynamics still produce some lag.
6. **Joint limits remain active.** If the exact rotation is impossible, the solver
   keeps the best bounded wrist pose instead of freezing all seven joints. The
   camera status displays `wrist limit`. G1 wrist roll is about ±113 degrees from
   its zero pose: a full 180-degree turn from a zero-roll calibration cannot be
   reproduced by that joint alone. Calibration near the middle of the intended
   palm-up/palm-down movement gives room in both directions.

The corrected site axes change the model hash. Previously saved skills must be
retaught; incompatible skills are rejected rather than silently remapped.

## Evidence

**51 tests passed**, including:

- Both palms rotating from zero to +100°, through −100°, then back to zero under
  an arbitrary starting camera rotation: wrist roll follows within 0.2°, with
  shoulder/elbow changes under 0.1°. A measured 100° case moved them less than 0.03°.
- A 90° wrist command reached approximately 87.6° after 0.66 simulated seconds,
  with shoulder/elbow positions held within the tested tolerance.
- Fresh orientation continues during metric depth loss; loss of detection holds.
- Same-label detections retain identity, an incorrect initial handedness label
  cannot seed a swapped pair, and overlap is rejected as ambiguous.
- Rotation limits remain bounded and do not block a subsequent translation.
- Current teach/stop/restart completes with tracking disabled and no GUI/camera.
  The subsequent motion-filter check has synthetic training reconstruction RMSE
  about 0.00966 rad; see [motion response](natural-hand-motion.md).

`reports/video_flip_review.json` compares the previous and corrected detector/
identity paths on the same 105 sampled screencast crops (first 21 seconds, every
sixth frame): two raw detections increased from 16 to 20 frames, and two usable
identity assignments increased from 6 to 20. These are **assignment counts, not
accuracy scores**. Screen annotations, borders, resizing and compression affect
inference, and there are no ground-truth identities or depth frames. Contact/
overlap still has a detection gap; it is not claimed fixed by prediction.

Reproduce without opening windows:

```bash
.venv/bin/python -m pytest -q
.venv/bin/python scripts/headless_smoke.py
.venv/bin/python scripts/review_screencast.py \
  '/home/ghost/Videos/Screencasts/Screencast from 2026-09-09 19-18-34.mp4' \
  --crop 265,601,1280,720
```

`reports/flip_fix_live_headless.json` records a 15-second real D435i check with
1280×720 color and depth at 30 Hz: 448 processed frames, 29.86 Hz tracking,
24.66 ms mean processing time and 0.999 simulation real-time factor. No hands
were detected during this headless check, so it verifies pipeline throughput
only. Live flip/clap imitation still requires operator validation;
neither synthetic tests nor the rendered recording establish end-to-end accuracy.
All test windows remain closed unless the user requests a launch.
