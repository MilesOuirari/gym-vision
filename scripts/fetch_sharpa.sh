#!/usr/bin/env bash
set -euo pipefail
cd -- "$(dirname -- "${BASH_SOURCE[0]}")/.."
sharpa_repository='assets/mujoco_menagerie'
sharpa_revision='8161bba264d7fa7c99ca301e91e7fb44737676ad'
if [ ! -d "$sharpa_repository/.git" ]; then
  git clone --depth 1 --filter=blob:none --sparse \
    https://github.com/google-deepmind/mujoco_menagerie.git "$sharpa_repository"
fi
if ! git -C "$sharpa_repository" cat-file -e "$sharpa_revision^{commit}"; then
  git -C "$sharpa_repository" fetch --depth 1 origin "$sharpa_revision"
fi
git -C "$sharpa_repository" sparse-checkout set sharpa_wave
git -C "$sharpa_repository" checkout --detach "$sharpa_revision"
test -f "$sharpa_repository/sharpa_wave/LICENSE"
test -f "$sharpa_repository/sharpa_wave/right_hand.xml"
