"""Process-isolated SAM3 backend.

The main project does not import torch. Frames are sent as JPEG lines to the
SAM3 workspace's interpreter and compact masks are returned asynchronously.
"""
from __future__ import annotations

import base64
import json
import os
import subprocess
import threading
from pathlib import Path

import cv2
import numpy as np


PROJECT_ROOT = Path(__file__).resolve().parents[1]
SAM3_ROOT = Path("/home/ghost/SAM3")
SAM3_EXTERNAL = SAM3_ROOT / "external_sam3"
SAM3_PYTHON = SAM3_ROOT / ".venv/bin/python"
SAM3_CHECKPOINT = Path(
    "/home/ghost/.cache/huggingface/hub/models--facebook--sam3/"
    "snapshots/3c879f39826c281e95690f02c7821c4de09afae7/sam3.pt"
)


def sam3_available() -> bool:
    """Check the external environment without loading the large checkpoint."""
    if not (SAM3_PYTHON.exists() and SAM3_CHECKPOINT.exists()):
        return False
    try:
        probe = subprocess.run(
            [str(SAM3_PYTHON), "-c", "import torch; print(int(torch.cuda.is_available()))"],
            stdout=subprocess.PIPE, stderr=subprocess.DEVNULL, text=True,
            timeout=4, check=False)
        return probe.returncode == 0 and probe.stdout.strip().endswith("1")
    except (OSError, subprocess.SubprocessError):
        return False


def _decode_mask(payload: dict) -> np.ndarray | None:
    """Decode the worker's packed boolean mask safely."""
    data, shape = payload.get("mask_b64"), payload.get("mask_shape")
    if not data or not shape:
        return None
    try:
        bits = np.frombuffer(base64.b64decode(data), dtype=np.uint8)
        return np.unpackbits(bits)[:int(shape[0]) * int(shape[1])].reshape(tuple(shape)).astype(bool)
    except (ValueError, TypeError, base64.binascii.Error):
        return None


class Sam3Backend:
    name = "sam3"

    def __init__(self):
        # Keep SAM3's torch version and GPU memory out of the main venv/process.
        env = os.environ.copy()
        paths = [str(PROJECT_ROOT), str(SAM3_EXTERNAL)]
        env["PYTHONPATH"] = os.pathsep.join(paths + ([env["PYTHONPATH"]] if env.get("PYTHONPATH") else []))
        self.proc = subprocess.Popen(
            [str(SAM3_PYTHON), "-m", "hand_teleop.sam3_worker", str(SAM3_CHECKPOINT)],
            cwd=str(PROJECT_ROOT), env=env, stdin=subprocess.PIPE, stdout=subprocess.PIPE,
            stderr=subprocess.DEVNULL, bufsize=1, text=True)
        self._lock = threading.Lock()
        self._inflight = False
        self._latest = None
        self._closed = False
        self.error = None
        self.status = "SAM3 loading"
        self._reader = threading.Thread(target=self._read, daemon=True, name="sam3-reader")
        self._reader.start()

    def _read(self):
        # The worker emits one JSON line per request; this thread never blocks
        # the camera tracker while waiting for model inference.
        try:
            for line in self.proc.stdout:
                try:
                    payload = json.loads(line)
                except json.JSONDecodeError:
                    continue
                if payload.get("ready"):
                    self.status = "SAM3 person mask active"
                    continue
                if payload.get("error"):
                    self.error = str(payload["error"])
                mask = _decode_mask(payload)
                with self._lock:
                    self._inflight = False
                    if mask is not None:
                        self._latest = {"mask": mask, "mask_shape": list(mask.shape),
                                        "score": float(payload.get("score", 0)), "source": self.name}
        finally:
            with self._lock:
                self._inflight = False
                if self.proc.poll() is not None and self.error is None:
                    self.error = f"SAM3 worker exited with code {self.proc.returncode}"

    def submit(self, rgb: np.ndarray):
        """Send at most one compressed frame until the previous one returns."""
        with self._lock:
            if self._closed or self._inflight or self.proc.poll() is not None:
                return
            ok, encoded = cv2.imencode(
                ".jpg", cv2.cvtColor(rgb, cv2.COLOR_RGB2BGR),
                [cv2.IMWRITE_JPEG_QUALITY, 72])
            if not ok:
                return
            # Base64 plus newline keeps the protocol portable across Python
            # versions and avoids mixing binary bytes with text diagnostics.
            payload = base64.b64encode(encoded.tobytes()).decode("ascii") + "\n"
            try:
                self.proc.stdin.write(payload)
                self.proc.stdin.flush()
                self._inflight = True
            except (BrokenPipeError, OSError):
                self._closed = True

    def latest(self):
        with self._lock:
            return dict(self._latest) if self._latest is not None else None

    def close(self):
        """Stop the child process so no model remains after the viewer closes."""
        with self._lock:
            self._closed = True
        if self.proc.poll() is None:
            self.proc.terminate()
            try:
                self.proc.wait(timeout=2)
            except subprocess.TimeoutExpired:
                self.proc.kill()
