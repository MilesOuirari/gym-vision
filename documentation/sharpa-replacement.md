# Sharpa Wave model

The project attaches the pinned Sharpa Wave five-finger hand to each G1 wrist
and removes the original hand subtree in memory. Left and right models share the
same actuator mapping and are mirrored through the bimanual MuJoCo scene.

The external model is fetched by `scripts/fetch_sharpa.sh` at revision
`8161bba264d7fa7c99ca301e91e7fb44737676ad`. Vendor assets stay outside the Git
working tree and are reproducible from that script.

The supported launch is:

```bash
./run.sh --robot-hand sharpa --hand Both
```

Sharpa arm and finger targets are filtered and rate-limited. The hand joints are
retargeted from human finger segment geometry; occluded joints remain inferred
from the model rather than fabricated depth.
