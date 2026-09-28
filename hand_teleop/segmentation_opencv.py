"""Low-latency person mask backend.

MediaPipe supplies the person probability map and OpenCV cleans and downsizes
it. Keeping this backend independent makes it a useful fallback when the
larger promptable models are unavailable.
"""
from __future__ import annotations

import cv2
import numpy as np
import threading
import time


class OpenCVPersonBackend:
    name = "opencv"
    status = "OpenCV person mask active"

    def __init__(self):
        # MediaPipe supplies the foreground probability; OpenCV is used for
        # deterministic cleanup and for the small mask sent to the gate.
        import mediapipe as mp
        self._segmenter = mp.solutions.selfie_segmentation.SelfieSegmentation(model_selection=1)
        # The safety mask is only a coarse 160x90 gate.  Running the model on
        # the full 1280x720 camera image competes with two-hand tracking and
        # can make the live camera window appear frozen on laptop CPUs.
        self._max_input_width = 640
        self._lock = threading.Lock()
        self._pending = None
        self._latest = None
        self._closed = False
        self.error = None
        self._worker = threading.Thread(target=self._run, daemon=True, name="opencv-segmentation")
        self._worker.start()

    def segment(self, rgb: np.ndarray) -> dict:
        """Run one segmentation inference; normally called by the worker."""
        image = rgb
        h, w = rgb.shape[:2]
        if w > self._max_input_width:
            input_h = max(1, int(round(h * self._max_input_width / w)))
            image = cv2.resize(rgb, (self._max_input_width, input_h), interpolation=cv2.INTER_AREA)
        result = self._segmenter.process(image)
        # Keep only confident foreground pixels before closing small holes.
        mask = np.asarray(result.segmentation_mask, dtype=np.float32) > .60
        mask = cv2.morphologyEx(mask.astype(np.uint8), cv2.MORPH_CLOSE,
                                np.ones((5, 5), np.uint8)) > 0
        # A fixed compact mask makes all backends interchangeable and cheap to
        # retain in a live recording.
        low = cv2.resize(mask.astype(np.uint8), (160, 90),
                         interpolation=cv2.INTER_AREA) > .25
        return {"mask": low, "mask_shape": list(low.shape),
                "score": float(mask.mean()), "source": self.name}

    def submit(self, rgb: np.ndarray):
        """Queue only the newest frame and return without waiting for inference."""
        with self._lock:
            if self._closed or self._pending is not None:
                return
            # The capture mailbox may overwrite this frame immediately after
            # return, so the worker owns a private copy.
            self._pending = np.asarray(rgb).copy()

    def _run(self):
        while True:
            with self._lock:
                if self._closed:
                    return
                frame, self._pending = self._pending, None
            if frame is None:
                time.sleep(.002)
                continue
            try:
                result = self.segment(frame)
                with self._lock:
                    self._latest = result
            except Exception as exc:
                self.error = str(exc)

    def latest(self):
        with self._lock:
            return dict(self._latest) if self._latest is not None else None

    def close(self):
        with self._lock:
            self._closed = True
        self._worker.join(timeout=2)
        self._segmenter.close()
