# Two-arm imitation prototype

The current default uses the plugged-in **Intel RealSense D435i**, tracks **both
hands**, and drives two **BrainCo RevoArm arms with Revo3 five-finger hands** in
one native MuJoCo scene. The default shows the moving robot and a separate 1280×720 camera window with joint lines and depth-status colors.
MuJoCo stays free of numerical overlays and camera insets. ROS and PyQt are not used by the default application.
Use `--diagnostics` only when you want the detailed troubleshooting display.
Both arms and both hands use the BrainCo model, with 56 actuated coordinates.

The experimental MyoSim backend is available for joint research, but its
musculoskeletal geometry is skeleton-like. Use the BrainCo model above for the
realistic robot presentation. MyoSim can still be launched explicitly:

```bash
.venv/bin/python -m hand_teleop \
  --backend myo --robot-hand myo --hand Both
```

- [Latest: realistic hand-model evaluation](hand-model-evaluation.md)
- [Steady hands and close-hand following](stability-and-close-hands.md)
- [Wrist-driven arms with fixed shoulder mounts](observed-arm-control.md)
- [Setup and controls](setup-and-controls.md)
- [Current BrainCo model, previews and validation](brainco-replacement.md)
- [Previous Sharpa replacement](sharpa-replacement.md)
- [Tracking, robot model and architecture](architecture.md)
- [Measurements and data formats](measurements.md)
- [Validation and known limits](validation.md)
- [Hand-flip/video diagnosis and fixes](video-flip-fix.md)
- [First-person view and natural hand motion](natural-hand-motion.md)
- [Clapping, close approach and wrist/finger response](clap-and-wrist-response.md)
- [Asset and dependency provenance](../LICENSES.md)

![BrainCo arms and hands, model-generated pose](../reports/brainco_open.png)

This is simulated live imitation, recording/replay and a demonstrated-motion
learning prototype. It does not control physical robot hardware. The learned
motion primitive is not a trained vision-language-action policy.
