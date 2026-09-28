# Inspected local environment — 2026-09-07

- Ubuntu 24.04.4 LTS, Linux 7.0.0-31-generic, x86_64.
- AMD Ryzen AI 7 350, 8 physical cores / 16 threads; 30 GiB usable RAM; 8 GiB swap.
- NVIDIA GeForce RTX 5060 Laptop GPU, 8151 MiB; driver 580.173.02,
  `nvidia-smi` reports CUDA compatibility 13.0. GPU/USB probes failed inside the
  agent sandbox and succeeded with host access. No driver changes were made.
- ROS 2 Jazzy at `/opt/ros/jazzy`; Python 3.12.3.
- Connected Intel RealSense D435i, serial 035422073570, firmware 5.17.0.10,
  USB 3.2. Selected supported profiles: RGB8 and Z16, 640×480 at 30 Hz.
  SDK alignment outputs depth in color coordinates.
- Other enumerated profiles included 1280×720 RGB/depth at 30 Hz, 848×480,
  and 640×480 depth up to 90 Hz. Accelerometer 63/250 Hz and gyroscope
  200/400 Hz were enumerated but are not used for hand measurement.
- Installed Debian packages: `ros-jazzy-librealsense2 2.58.1-1noble.20260524.190754`,
  `ros-jazzy-realsense2-camera 4.58.1-1noble.20260615.150439`,
  `python3-numpy 1:1.26.4+ds-6ubuntu1`, `python3-scipy 1.11.4-6build1`,
  `python3-pyqt5 5.15.10+dfsg-1build6`.
- Existing `/home/ghost/realsense_test` and `/home/ghost/SAM3/.venv` have
  pyrealsense2 2.57.7.10387. They were inspected and left unchanged.
- MuJoCo and MediaPipe were not importable from the default Python or those
  inspected environments. A MuJoCo Python installation was not located in the
  searched G1 workspaces. This does not rule out a separate C++ or other external
  simulation installation. Pinned wheels were installed only in this project's venv.
- G1 assets found in `/home/ghost/Monster_ws/src/unitree_ros/robots/g1_description`
  and G1 scene repositories under `/home/ghost/humainoid_ws/g1-ros2`,
  `g1-ros2-jazzy`, and `YOUR_REPOSITORY_NAME`.
- Selected inspection model: `g1_29dof_with_hand.xml` in the Monster workspace.
  Exact joint/actuator attributes: `g1_hand_inventory.json`. Both hands have
  thumb/index/middle only, seven motors per hand. No five-finger claim is made.
- Project isolation: all new source/assets/dependencies live under
  `/home/ghost/realsense_vla_ws/src/hand_teleop`; temporary checks use `/tmp`.
  Existing G1, SAM3, ROS and RealSense projects were not modified.
