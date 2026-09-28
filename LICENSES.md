# Asset and dependency provenance

- Sharpa Wave model: Google DeepMind MuJoCo Menagerie, pinned by
  `assets/sharpa_source.json`; fetched by `scripts/fetch_sharpa.sh`.
- Hand landmark model: MediaPipe model downloaded by `scripts/setup.sh`; its
  checksum is recorded in `assets/hand_landmarker.sha256`.
- MuJoCo, MediaPipe, OpenCV, SciPy, NumPy, and pyrealsense2 are installed from
  `requirements.txt`.

Review the upstream licenses before redistributing vendor assets.
