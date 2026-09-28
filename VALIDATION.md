# Validation

Run the focused suite with:

```bash
.venv/bin/python -m pytest -q
```

It covers the bimanual Sharpa model, camera/depth geometry, hand identity
recovery, smooth motion, cube tracking, teaching/replay, and viewer overlays.
The live camera is hardware-dependent; keep both hands inside the D435i view
when calibrating.
