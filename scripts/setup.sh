#!/usr/bin/env bash
set -euo pipefail
cd -- "$(dirname -- "${BASH_SOURCE[0]}")/.."
python3 -m venv --system-site-packages .venv
.venv/bin/python -m pip install -r requirements.txt
mkdir -p assets
if [ ! -f assets/hand_landmarker.task ]; then
  curl -L --fail --output assets/hand_landmarker.task.part https://storage.googleapis.com/mediapipe-models/hand_landmarker/hand_landmarker/float16/1/hand_landmarker.task
  mv assets/hand_landmarker.task.part assets/hand_landmarker.task
fi
sha256sum --check assets/hand_landmarker.sha256
bash scripts/fetch_sharpa.sh
echo 'Ready: ./run.sh'
