"""Optional SAM2 adapter.

SAM2 is selected only when a local ``sam2`` install and checkpoint are
provided. The current workspace has SAM3 but no SAM2 package/checkpoint, so
auto mode uses the OpenCV backend. The gate does not need to change when SAM2
is installed later.
"""
from __future__ import annotations

import importlib.util
import os
from pathlib import Path


class Sam2Backend:
    name = "sam2"

    @staticmethod
    def available() -> bool:
        # SAM2 needs both its Python package and a user-provided checkpoint;
        # neither is silently downloaded during a camera launch.
        checkpoint = os.environ.get("SAM2_CHECKPOINT")
        return importlib.util.find_spec("sam2") is not None and bool(checkpoint and Path(checkpoint).exists())

    def __init__(self):
        if not self.available():
            raise RuntimeError("SAM2 is not installed; set SAM2_CHECKPOINT after installing its local checkpoint")
        raise RuntimeError("SAM2 adapter is not configured for this workspace; use SAM3 or OpenCV")
