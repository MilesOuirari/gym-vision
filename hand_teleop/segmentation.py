"""Backend-neutral person mask gate for arm landmark validation.

Only this small module is used by ``tracking.py``. Backends produce the same
160x90 boolean mask, so changing the segmentation model never changes arm IK.
"""
from __future__ import annotations

import time
from typing import Any

import numpy as np

from .segmentation_opencv import OpenCVPersonBackend
from .segmentation_sam2 import Sam2Backend
from .segmentation_sam3 import Sam3Backend


class PersonSegmentationGate:
    """Rate-limited mask backend plus conservative image-space validation."""

    def __init__(self, mode: str = "auto", interval_s: float = .12):
        # The mask is deliberately slower than the 30 Hz hand tracker.  The
        # latest mask remains valid briefly so a slow model cannot block poses.
        self.requested_mode = mode
        self.interval_s = max(.05, float(interval_s))
        self.mode = "off"
        self.status = "off"
        self.error = None
        self.last = None
        self.last_update = 0.0
        self._last_submit = 0.0
        self._backend: Any = None
        if mode != "off":
            self._select_backend(mode)

    def _select_backend(self, mode: str):
        """Choose a backend without coupling model code to arm IK."""
        candidates = []
        # Keep auto mode lightweight. SAM3 is available as an explicit opt-in;
        # SAM2 is selected automatically only after a real local install is
        # detected. Otherwise OpenCV starts immediately with the camera.
        if mode == "sam3":
            candidates.append(("sam3", Sam3Backend))
        if mode in ("auto", "sam2") and Sam2Backend.available():
            candidates.append(("sam2", Sam2Backend))
        if mode in ("auto", "opencv", "person"):
            candidates.append(("opencv", OpenCVPersonBackend))
        if mode == "sam3" and not candidates:
            candidates.append(("sam3", Sam3Backend))
        if mode == "sam2" and not candidates:
            candidates.append(("sam2", Sam2Backend))
        if not candidates:
            self.error = f"Unknown or unavailable segmentation backend: {mode}"
            return
        for name, factory in candidates:
            try:
                # Backends are constructed lazily; importing torch is never
                # required just to start the normal OpenCV camera path.
                self._backend = factory()
                self.mode = name
                self.status = getattr(self._backend, "status", f"{name} loading")
                return
            except Exception as exc:
                self.error = str(exc)
        # A failed model startup must never leave the arm permanently unusable.
        if mode in ("auto", "sam3", "sam2"):
            try:
                self._backend = OpenCVPersonBackend()
                self.mode = "opencv"
                self.status = "OpenCV person mask fallback"
            except Exception as exc:
                self.error = str(exc)

    @property
    def enabled(self) -> bool:
        return self._backend is not None and self.mode in {"opencv", "sam2", "sam3"}

    def update(self, rgb: np.ndarray, now: float | None = None) -> dict:
        """Run or submit one mask update and return displayable metadata."""
        now = time.monotonic() if now is None else now
        if not self.enabled or now - self._last_submit < self.interval_s:
            return self.snapshot(now)
        self._last_submit = now
        if hasattr(self._backend, "submit"):
            # Both SAM3 and OpenCV submit work asynchronously. ``latest`` is
            # non-blocking and returns the previous mask while inference runs.
            self._backend.submit(rgb)
            if self._backend.error:
                self.error = self._backend.error
                self._backend.close()
                self._backend = None
                self._select_backend("opencv")
                return self.snapshot(now)
            result = self._backend.latest()
        else:
            result = self._backend.segment(rgb)
        if result is not None:
            result["updated_monotonic"] = now
            self.last, self.last_update = result, now
            self.status = getattr(self._backend, "status", f"{self.mode} person mask active")
        return self.snapshot(now)

    def snapshot(self, now: float | None = None) -> dict:
        """Return status fields copied into the camera overlay and recordings."""
        now = time.monotonic() if now is None else now
        result = dict(self.last or {})
        result.update(segmentation_mode=self.mode, segmentation_status=self.status,
                      segmentation_age_ms=(now - self.last_update) * 1000 if self.last else None,
                      segmentation_error=self.error)
        return result

    def mask_for_display(self, max_age_s: float = .65):
        """Return the current compact mask without exposing backend internals."""
        if self.last is None or time.monotonic() - self.last_update > max_age_s:
            return None
        mask = self.last.get("mask")
        return None if mask is None else np.asarray(mask, dtype=np.uint8).copy()

    def accepts(self, points_uv: np.ndarray, frame_shape: tuple[int, int], max_age_s: float = .65) -> bool:
        """Accept points only when their 3x3 mask neighborhood is foreground."""
        if not self.enabled or self.last is None or time.monotonic() - self.last_update > max_age_s:
            return False
        mask = self.last.get("mask")
        if mask is None:
            return False
        h, w = frame_shape[:2]
        mh, mw = mask.shape[:2]
        for x, y in np.asarray(points_uv, dtype=float).reshape(-1, 2):
            if not (np.isfinite(x) and np.isfinite(y) and 0 <= x < w and 0 <= y < h):
                return False
            # Convert full-resolution landmark pixels into the compact mask.
            mx = int(np.clip(round(x / max(w - 1, 1) * (mw - 1)), 0, mw - 1))
            my = int(np.clip(round(y / max(h - 1, 1) * (mh - 1)), 0, mh - 1))
            x0, x1 = max(0, mx - 1), min(mw, mx + 2)
            y0, y1 = max(0, my - 1), min(mh, my + 2)
            # Vote over a neighborhood so a one-pixel segmentation edge does
            # not make a valid elbow disappear.
            if float(mask[y0:y1, x0:x1].mean()) < .34:
                return False
        return True

    def close(self):
        if self._backend is not None and hasattr(self._backend, "close"):
            self._backend.close()
