#!/usr/bin/env bash
set -euo pipefail
cd -- "$(dirname -- "${BASH_SOURCE[0]}")/.."
brainco_repository='assets/brainco-description'
brainco_revision='f332a6f0dc944e26b82976b637074b03f7ee8a2c'
if [ ! -d "$brainco_repository/.git" ]; then
  git clone --depth 1 --filter=blob:none --sparse \
    https://github.com/BrainCoTech/brainco-description.git "$brainco_repository"
fi
if ! git -C "$brainco_repository" cat-file -e "$brainco_revision^{commit}"; then
  git -C "$brainco_repository" fetch --depth 1 origin "$brainco_revision"
fi
git -C "$brainco_repository" sparse-checkout set revoarm_system/mjcf revoarm_system/meshes
git -C "$brainco_repository" checkout --detach "$brainco_revision"
test -f "$brainco_repository/revoarm_system/mjcf/revoarm_bimanual_revo3.xml"
