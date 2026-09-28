# License and asset inventory

Inspected 2026-09-07, updated 2026-09-08. This inventory records evidence and unresolved distribution
questions; it is not legal clearance. The local prototype has not been published.

| Component | Version / origin | License evidence and implications |
|---|---|---|
| BrainCo RevoArm/Revo3 descriptions and meshes | Official `BrainCoTech/brainco-description`, revision `f332a6f0dc944e26b82976b637074b03f7ee8a2c` | No LICENSE file at this revision. Upstream README says license information will be provided with the public release. Local asset fetch only; source files unmodified, adapter generated in memory, no redistribution rights assumed. [Source](https://github.com/BrainCoTech/brainco-description). |
| Hand Studio Python + primitive MJCF | Newly authored in this directory | No external robot mesh/code copied into the generated model. No public distribution license has been selected for the project's own source. |
| Earlier procedural five-finger attachment (`--robot-hand five`) | Original procedural hand from `model.py`, attached in `g1.py` | No additional downloaded robot hand assets. G1 arm meshes retain Unitree's existing license; the five-finger hand is a custom simulation attachment, not stock G1 hardware. |
| MediaPipe code | 0.10.21 | Apache-2.0; [upstream](https://github.com/google-ai-edge/mediapipe/blob/master/LICENSE). Preserve notices when distributing. |
| Hand Landmarker weights | Official float16 version 1 task bundle | Google's [model card](https://storage.googleapis.com/mediapipe-assets/Model%20Card%20Hand%20Tracking%20%28Lite_Full%29%20with%20Fairness%20Oct%202021.pdf) identifies Apache-2.0 for the hand tracking pipeline. The task bundle is linked by the [official task guide](https://developers.google.com/edge/mediapipe/solutions/vision/hand_landmarker). Keep the exact model hash; review bundled detector/landmark metadata and current distribution notices before release rather than assuming the code license alone covers all assets. |
| Pose Landmarker Lite weights | Official float16 version 1 bundle | Download selected from the [official Pose task guide](https://developers.google.com/edge/mediapipe/solutions/vision/pose_landmarker). Exact weight-bundle redistribution terms are **not independently confirmed** here; do not infer them solely from the MediaPipe code license. Review the model card and bundled model notices before commercial distribution. SHA256 below. |
| MuJoCo Python + engine | 3.3.7 | Apache-2.0; [upstream](https://github.com/google-deepmind/mujoco/blob/main/LICENSE). |
| RealSense SDK/Python | pyrealsense2 2.57.7.10387; ROS SDK 2.58.1 | Apache-2.0; [upstream](https://github.com/realsenseai/librealsense/blob/master/LICENSE). Existing SDK/firmware reused. Firmware redistribution was not assessed or performed. |
| RealSense ROS driver | 4.58.1 installed, not launched by prototype | Apache-2.0; [upstream](https://github.com/realsenseai/realsense-ros/blob/ros2-master/LICENSE). Camera acquisition here uses the SDK directly. |
| NumPy / SciPy | 1.26.4 / 1.11.4 | BSD-3-Clause; installed package metadata retained in `reports/dependency_licenses.json`. |
| OpenCV contrib Python | 4.11.0.86 | Wheel wrapper metadata: MIT; OpenCV code Apache-2.0 with bundled third-party components. Review wheel notices if redistributing binaries. |
| PyQt5 | Optional legacy dashboard only, Ubuntu 5.15.10 | **Not imported by the default simple viewer.** GPLv3 or a commercial Riverbank license, not LGPL. Retained legacy UI code needs a compatible route if distributed. [Official licensing](https://riverbankcomputing.com/software/pyqt/), [commercial terms](https://riverbankcomputing.com/commercial/pyqt). No commercial license was purchased. |
| Qt 5 | Existing Ubuntu runtime | Separate Qt LGPL/GPL/commercial terms and module-specific notices apply; PyQt's license is an additional condition. |
| ROS 2 Jazzy | Existing system packages | ROS is multi-package software with per-package licenses; `rclpy`, geometry/sensor/std messages and TF are used. Preserve package notices; inventory the deployed subset before distribution. |
| Inspire FTP five-finger hands (previous default) | Local `inspire_hand/FTP_left_hand.urdf`, `FTP_right_hand.urdf` and referenced STL meshes under the existing Unitree repository | Loaded read-only, with original transforms, inertias, limits and mimic ratios. No downloaded assets or source repository modifications. Repository LICENSE is the available provenance; no separate Inspire asset license was independently established. |
| Sharpa Wave hands (optional legacy backend) | MuJoCo Menagerie revision `8161bba264d7fa7c99ca301e91e7fb44737676ad`, `sharpa_wave/` | Apache-2.0; upstream LICENSE retained in `assets/mujoco_menagerie/sharpa_wave/LICENSE`. Models and meshes remain untouched. The local adapter namespaces and mounts them in memory and rebuilds symmetric position actuators from authored gains. Slim G1 arm visuals are custom; source arm joints/inertias remain. [Upstream model](https://github.com/google-deepmind/mujoco_menagerie/tree/main/sharpa_wave), provenance in `assets/sharpa_source.json`. |
| Installed Unitree G1 models | `/home/ghost/Monster_ws/src/unitree_ros` | Repository LICENSE is BSD-3-Clause, Unitree Robotics, 2016–2022. The G1 backend now loads these local meshes and an in-memory modified XML; original assets are not modified or copied into the project. Preserve upstream notices if later bundling; review asset-specific notices/trademarks for distribution. |
| SAM 2 / SAM 3 | Not used or installed for this project | No SAM weights copied. SAM 3 has its own [SAM License](https://github.com/facebookresearch/sam3/blob/main/LICENSE); evaluate it if later selected. |
| MyoSim anatomical arm model | MyoHub `myo_sim`, commit `93b0ca8f4ec90c9899ee7f05fee561e9911da91b` | Apache-2.0; upstream `LICENSE` is retained in `assets/myo_sim/LICENSE`. The prototype composes the mirrored arm model and replaces muscle actuators with in-memory position servos; upstream source files are not modified. [Upstream](https://github.com/MyoHub/myo_sim). |

`reports/dependency_licenses.json` preserves version/license/classifier fields
from installed packages, including transitives. These fields are evidence, not
a complete SBOM or full license audit. `requirements-venv.lock` lists the exact
isolated packages; system packages are recorded in `reports/machine.md`.

Official downloaded weights:

```text
https://storage.googleapis.com/mediapipe-models/hand_landmarker/hand_landmarker/float16/1/hand_landmarker.task
SHA256 fbc2a30080c3c557093b5ddfc334698132eb341044ccee322ccf8bcf3607cde1

https://storage.googleapis.com/mediapipe-models/pose_landmarker/pose_landmarker_lite/float16/1/pose_landmarker_lite.task
SHA256 59929e1d1ee95287735ddd833b19cf4ac46d29bc7afddbbf6753c459690d574a
```

No GHUM model files or training datasets are redistributed. The model card's
description of training with GHUM does not itself grant rights to a separate
GHUM asset. Training datasets, future robot meshes, and eventual captured human
demonstrations require their own provenance and permissions review.

## Shadow candidate evaluated 2026-09-25

Shadow Hand E3M5, left and right, comes from MuJoCo Menagerie revision
`8161bba264d7fa7c99ca301e91e7fb44737676ad`, `shadow_hand/`. It is Apache-2.0;
`assets/mujoco_menagerie/shadow_hand/LICENSE` is retained and upstream files
remain unchanged. The candidate preview changes gravity and root display
orientation in memory only. Provenance: `assets/shadow_candidate_source.json`.
This is an evaluated candidate, not the active camera-controlled backend.
