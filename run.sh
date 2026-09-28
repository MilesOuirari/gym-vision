#!/usr/bin/env bash
set -e
cd -- "$(dirname -- "${BASH_SOURCE[0]}")"
for arg in "$@"; do
  if [ "$arg" = "--ros" ]; then
    source /opt/ros/jazzy/setup.bash
    export ROS_LOG_DIR="${ROS_LOG_DIR:-/tmp/hand-teleop-ros}"
  fi
done
export MPLCONFIGDIR="${MPLCONFIGDIR:-/tmp/hand-teleop-matplotlib}"
export PYTHONNOUSERSITE=1
exec .venv/bin/python -m hand_teleop "$@"
