# Segmentation backends

The arm pose detector and the hand detector solve different problems. MediaPipe
Hands provides the 21 finger landmarks used for hand and finger control. Pose
Lite proposes shoulder, elbow and pose-wrist points, but it can sometimes fit a
background edge or a held object. The person mask is a second opinion used only
before arm points are accepted.

```mermaid
flowchart LR
    F[RGB frame] --> G[PersonSegmentationGate]
    G --> O[OpenCV backend]
    G --> S2[Optional SAM2 adapter]
    G --> S3[SAM3 worker process]
    G --> V[Compact 160 x 90 mask]
    V --> A[Arm landmark validation]
    A --> I[MuJoCo arm IK]
```

`PersonSegmentationGate` is the only class imported by the tracker. Every
backend returns the same compact boolean mask and status fields. This keeps
segmentation model changes out of the kinematics and makes failures safe: a
missing or stale mask holds arm motion instead of accepting an uncertain elbow.

The default is `--segmentation auto`. It starts with the OpenCV backend so the
camera is ready immediately. The OpenCV backend uses MediaPipe's foreground
probability map, then applies OpenCV morphology and resizing in its own worker
thread. This is the fast path for normal teleoperation: the hand/pose tracker
never waits for a segmentation inference.

`--segmentation sam3` starts `segmentation_sam3.py`, which sends compressed JPEG
frames to `sam3_worker.py` in `/home/ghost/SAM3`. The worker owns torch and the
large SAM3 checkpoint. The parent receives compact masks asynchronously, so a
slow model cannot block hand tracking. SAM3 is optional and explicit because it
has a higher startup and memory cost.

`segmentation_sam2.py` is the adapter boundary for SAM2. The current workspace
does not contain the SAM2 package or a checkpoint, so selecting `sam2` reports
the missing dependency and falls back to OpenCV. No checkpoint is downloaded
automatically.

For each shoulder, elbow and pose-wrist pixel, the gate maps the point into the
compact mask and checks a 3x3 neighborhood. All points must be foreground and
the mask must be younger than the allowed age. This neighborhood vote handles
small segmentation edges while rejecting keyboard/object landmarks. Finger
tracking remains independent, so closing a hand can still update the robot hand
when arm validation is held.

Useful commands:

```bash
./run.sh --segmentation auto      # fast default
./run.sh --segmentation opencv    # explicit OpenCV backend
./run.sh --segmentation sam3      # explicit cached SAM3 worker
./run.sh --segmentation sam2      # checks for SAM2, then safely falls back
./run.sh --segmentation off       # diagnosis only; disables arm gating
```

The camera footer shows the active backend and whether an arm was held because
its pose points were outside the person mask. The live camera window also shades
the accepted person region and outlines its contour, so you can see whether the
keyboard or an object has been excluded before judging the robot motion.
