# Wrist-driven arms with fixed shoulder attachments

Updated 2026-09-10 after the 15:54 screenshot. The preceding hidden-joint hold
rule prevented both hands from moving closer together whenever the head camera
could not see the elbows. That rule has been replaced.

| Tracking available | Live control |
|---|---|
| Depth-supported hand pose, elbows unseen (live D435i) | Hold shoulder/elbow and wrist translation; wrist rotation and fingers may still follow. No human elbow path is invented. |
| Matched elbow and depth-supported wrist | The measured forearm direction additionally guides the arm, even without a visible shoulder. |
| Missing wrist depth, fresh hand orientation/fingers | Keep the last measured wrist-position target while updating orientation and fingers. Do not combine a fresh elbow with a stale wrist as a measured forearm. |
| Hand tracking lost | Hold commands for that side; resume with fresh valid observations. |

## Mechanics

The shoulder **attachment positions** stay fixed in the MuJoCo model. In the live
head-mounted hands-only mode, shoulder/elbow joints are held unless the camera
provides an elbow measurement. This avoids inventing a human elbow trajectory
from a palm alone. Once the elbow is visible, all seven arm hinges can solve the
measured forearm and wrist pose.

A bounded least-squares solve respects the source joint ranges. A weak preference
for the previous joint solution stabilizes redundant arm posture. Error-reducing
steps and alternate starting poses handle difficult joint-limit branches. Physical
reach, wrist limits and finite actuator response still apply. Both hands share one
camera origin and rotation, preserving their metric separation at motion gain 1.

Finger estimates drive the 21 hand hinges independently of the arm pose objective.
An unseen elbow is intentionally not treated as a measured human elbow. Different
people can have different elbow positions at the same wrist pose; the camera
must see the elbow to constrain that difference. Synthetic regression fixtures
still exercise the older inferred-IK path so reachable-arm behavior remains
covered independently of the live camera policy.

The custom fixed mount, crossbar and floor remain visible. They add no actuated
coordinates and are not an imported BrainCo torso.

## Camera

Matched elbow guidance requires valid depth, pose confidence, plausible forearm
length and association with the selected hand. It does not require a visible
shoulder. The overlay says `elbow held: not detected` or `measured elbow
guidance`; only measured elbow/wrist pairs get the green connecting line. No
offscreen elbow is drawn as if it were detected. Each hand retains its own status line.

The default remains the real D435i, aligned 1280×720 RGB/depth, with separate camera
and MuJoCo windows. No ROS or PyQt is required. `--tracking-mode full-arm` remains an
explicit stricter mode requiring shoulder/elbow observations.

## Validation

- Palm-only live packets drive the wrist position through full-arm IK while a
  continuity preference stabilizes shoulder/elbow motion. Synthetic approach
  fixtures still verify inferred elbow motion separately.
- Changing fingers at the settled pose cannot drift arm targets by more than
  0.002 rad. Wrist roll and a closing pose still work while the live elbow is
  held as unseen.
- Measured elbow guidance appears and disappears without freezing the hand or
  introducing a large command discontinuity along the tested trajectory.
- Depth loss retains the previous wrist target. Tracking recovers from a joint-limit
  starting pose with both visible and unseen elbows, including re-entry at a new
  image position.

The current validation also exercises noisy tracking and position priority at
rotation limits. See [stability and close-hand following](stability-and-close-hands.md)
and the latest reports below.

These are synthetic regression checks through retargeting and MuJoCo dynamics,
not proof of live human tracking accuracy. See `reports/pytest.txt`,
`reports/brainco_poses.json` and [validation](validation.md).

![Hands approaching with unseen elbows](../reports/brainco_approach.png)

`scripts/preview_brainco.py` renders the approach, fist, palm-flip and closing
fixtures without camera or GUI windows. Its fixtures now provide hand observations
only. Existing recordings retain their recorded motion; reteach a gesture to capture
the corrected arm-following behavior.
