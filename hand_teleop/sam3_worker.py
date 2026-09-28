"""SAM3 worker used by :mod:`hand_teleop.segmentation`.

The worker is deliberately isolated from the main project virtualenv: the
user's SAM3 workspace owns torch and the large checkpoint.
"""
from __future__ import annotations

import base64
import json
import sys

import cv2
import numpy as np
from PIL import Image


def _emit(payload):
    # stdout is the protocol channel; flush every response for low latency.
    sys.stdout.write(json.dumps(payload, separators=(",", ":")) + "\n")
    sys.stdout.flush()


def main(checkpoint: str):
    from sam3.model_builder import build_sam3_image_model
    from sam3.model.sam3_image_processor import Sam3Processor
    import torch

    # This decision happens inside the SAM3 environment, where torch is
    # installed. The parent process does not need to know torch details.
    device = "cuda" if torch.cuda.is_available() else "cpu"
    model = build_sam3_image_model(device=device, checkpoint_path=checkpoint,
                                   load_from_HF=False, eval_mode=True)
    processor = Sam3Processor(model, device=device, confidence_threshold=.55)
    _emit({"ready": True})
    for line in sys.stdin:
        try:
            # Decode one JPEG request and return one compact person mask.
            encoded = base64.b64decode(line.strip())
            bgr = cv2.imdecode(np.frombuffer(encoded, np.uint8), cv2.IMREAD_COLOR)
            if bgr is None:
                continue
            rgb = cv2.cvtColor(bgr, cv2.COLOR_BGR2RGB)
            state = processor.set_image(Image.fromarray(rgb))
            # A text prompt avoids treating arbitrary keyboard/object regions
            # as arm landmarks; only the person mask is sent to the parent.
            output = processor.set_text_prompt(prompt="person", state=state)
            masks = output.get("masks")
            scores = output.get("scores")
            if masks is None or len(masks) == 0:
                _emit({"mask_b64": "", "mask_shape": [90, 160], "score": 0.0})
                continue
            if hasattr(masks, "detach"):
                masks = masks.detach().cpu().numpy()
            masks = np.asarray(masks)
            if masks.ndim == 4:
                masks = masks[:, 0]
            score_values = scores.detach().cpu().numpy() if hasattr(scores, "detach") else np.asarray(scores)
            index = int(np.argmax(score_values)) if len(score_values) else 0
            full = masks[index] > .5
            low = cv2.resize(full.astype(np.uint8), (160, 90), interpolation=cv2.INTER_AREA) > .25
            packed = base64.b64encode(np.packbits(low.reshape(-1)).tobytes()).decode("ascii")
            _emit({"mask_b64": packed, "mask_shape": list(low.shape),
                   "score": float(score_values[index]) if len(score_values) else 0.0})
        except Exception as exc:
            _emit({"error": str(exc)})


if __name__ == "__main__":
    if len(sys.argv) != 2:
        raise SystemExit("usage: sam3_worker.py CHECKPOINT")
    main(sys.argv[1])
