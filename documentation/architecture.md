# Architecture

The live path is intentionally small:

```text
RealSense D435i
  -> camera.py (aligned RGB + depth mailbox)
  -> tracking.py (MediaPipe two-hand landmarks, filters, depth geometry)
  -> runtime.py (validity, calibration, teach/repeat, cube updates)
  -> bimanual.py (two G1 arms with Sharpa hands)
  -> simple_viewer.py (MuJoCo window + separate camera window)
```

`hand_detection.py` keeps left/right identity through palm flips, close hands,
and re-entry after a hand leaves the frame. `segmentation.py` applies a
rate-limited person mask to prevent keyboard edges or held objects becoming arm
joints. `object_tracking.py` tracks red and blue cubes independently from hand
landmarks and maps their metric points into MuJoCo mocap bodies.

The simulation uses camera-relative palm translation and orientation. The first
valid hand frame calibrates the neutral pose; subsequent movement is filtered and
rate-limited before being applied to the G1/Sharpa actuators. No ROS node or
PyQt dashboard is involved in the supported launch.
