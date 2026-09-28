# Sharpa Wave replacement — 2026-09-10

This records the previous Sharpa replacement. The current default is
[BrainCo RevoArm/Revo3](brainco-replacement.md); use `--robot-hand sharpa` to
select the Sharpa Wave hands with slim G1 arm visuals described here. This
addresses the user's request for a more human-shaped robotic hand and the bulky
G1 shells obscuring the hands in the screenshot. The underlying seven-joint G1
arm mechanisms remain; this is a custom simulated assembly, not a manufacturer
G1/Sharpa integration. The previous appearance remains selectable with
`./run.sh --robot-hand inspire`.

![Current open-hand view](../reports/sharpa_open.png)

## Model and mapping

The [official MuJoCo Menagerie Sharpa package](https://github.com/google-deepmind/mujoco_menagerie/tree/main/sharpa_wave)
provides left and right five-finger models with 22 position-controlled joints per
hand. The local checkout is pinned to revision
`8161bba264d7fa7c99ca301e91e7fb44737676ad`; provenance is recorded in
`assets/sharpa_source.json`, and the upstream Apache-2.0 license is retained.
The adapter requires no ROS or MyoSuite installation.

- Combined arms/hands: **58 actuated hinges**, no passive mimic couplings.
- Palm orientation is absolute in the camera-to-robot frame. The same-side
  human and robot frames both use little-to-index X and wrist-to-middle Y;
  their cross product defines Z. Calibration anchors wrist translation and
  hand spacing, without resetting palm facing. The previous relative mapping
  made opposite palm/back starting poses produce the same robot home pose.
- The optical-to-robot rotation matches the default MuJoCo observer's 65-degree
  downward view. Position and orientation share this frame; the former horizontal
  mapping disagreed with the view. Orbiting with the mouse changes your viewpoint,
  not control axes. This is virtual alignment, not measured camera extrinsics.
- Separate MCP spread/flexion, PIP and DIP commands for index, middle, ring and
  pinky. The source model's neutral geometric offsets are accounted for.
- All five thumb hinges are fitted to the three inferred thumb segment
  directions when model landmarks are available. This accommodates different
  bone lengths and is invariant to overall hand rotation/translation/scale.
- The fallback for angle-only inputs uses four thumb proxies, leaving extra MCP
  abduction neutral. Pinky metacarpal cup remains neutral because our input does
  not separately estimate it. Having 22 actuators does not mean 22 independent
  human measurements are available.
- The two sides use symmetric position servos based on the authored left model's
  per-joint gains and damping ratio 0.9. We rebuild them rather than copying the
  generated right model's general-actuator parameters verbatim.
- Source joint transforms, inertias, masses and ranges remain. Names, mount,
  palm site, visual grouping and servos are adapted in memory. Original vendor
  assets and Monster_ws files are not edited.
- Slim sleeves and joint covers are custom visualization geometry with zero
  added mass. They replace the visible G1 mesh shells while retaining the source
  joint tree and inertia. The camera framing and lighting show the hands clearly.

The existing D435i RGB/depth pipeline, separate camera window with joint lines,
wrist-pivot mapping, close-hand identity handling, teach/stop/repeat and tracking
loss holds remain. Source finger velocity values are not supplied by this MJCF;
the 4 rad/s imitation and 1.5 rad/s conservative finger caps are prototype
settings, not manufacturer specifications. No physical robot is controlled.

## Evidence and limitations

**76 automated tests passed** at the Sharpa stage. `reports/pytest.txt` now
reports the latest combined suite, including BrainCo. New checks cover the 58-joint
combined model, source ranges, independent finger joints, symmetric restoring
servos, rigid/scale-invariant thumb fitting, pinch settling, reopening, and wrist
rotation with a stable arm posture. The legacy Inspire and other backend tests
continue to run.

The palm-facing regression checks both sides at -80 and +80 degrees of palm
roll, including calibration in each pose. It compares actual robot knuckle
geometry with the observed camera frame and checks rotation direction about
all three camera axes and settled actuator motion. A separate check compares
MuJoCo's rendered camera axes to the motion mapping, then verifies right/down/
toward-camera wrist displacements. These are synthetic checks, not a claim of
live tracking accuracy. G1 joint limits still bound the achievable orientation.

The offscreen previews below use **model-generated landmark observations** and
the actual retargeter/actuator dynamics. They are not live camera demonstrations.
The pinch fixture settles at about **3.6 mm** thumb/index tip-site separation on
both hands. There are no contact forces: collisions remain disabled in this
imitation prototype.

![Pinch fixture](../reports/sharpa_pinch.png)

[Fist preview](../reports/sharpa_fist.png) and numeric output are in
`reports/sharpa_poses.json`. Reproduce without desktop windows:

```bash
MUJOCO_GL=egl .venv/bin/python scripts/preview_sharpa.py
.venv/bin/python -m pytest -q
.venv/bin/python scripts/headless_smoke.py
```

The headless teach/stop/restart test completed independent execution with Sharpa;
synthetic training reconstruction RMSE was **0.00661 rad**. Synthetic Sharpa
fixtures now use each side's reachable home orientation in camera coordinates
and small translations, because calibration no longer cancels arbitrary poses.
The output is in
`reports/headless_wrist_teach.json`; this is a training-fit result, not human
tracking accuracy.

A five-second actual D435i check (`reports/sharpa_live_headless.json`) processed
150 frames at **29.98 Hz**, with 1280×720 aligned color/depth and ROS off. It
detected **no hands**, so this verifies startup/throughput only. The camera was
released afterwards, and no GUI windows were opened during validation.

A more articulated model does not fix hidden landmarks, missing depth or
head-motion effects. Live clap/pinch matching still needs operator validation.
Joint limits and the G1 arm workspace still apply. Previously recorded Inspire
skills have different dimensions/model hashes and must be retaught for Sharpa.

## Install and run

```bash
bash scripts/fetch_sharpa.sh        # only if the pinned assets are missing
./run.sh --robot-hand sharpa       # both Sharpa hands + real camera
./run.sh --robot-hand inspire       # preceding hand/appearance
./run.sh --hand Right               # one Sharpa hand and arm
```

Controls remain C recalibrate, Space pause/start/stop, T teach, M live following,
Esc close. Start with both hands visible and apart. Automated checks leave no
windows open; the application is left running only on an explicit launch request.
