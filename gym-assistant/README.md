# Gym Assistant

An Android app that watches an exercise through the phone camera, counts the repetitions and says
whether each one was done correctly. The pose model can be run on any of the processors in a
Qualcomm Snapdragon chip (the CPU cores, the Adreno GPU, the Hexagon NPU), switched live, and a
built-in test runs it on every one of them in turn and checks the answer.

Everything runs on the phone. No picture is stored or sent anywhere.

## What it does

**Coaching screen**

- Live camera picture with the detected skeleton drawn over it. Joints involved in a fault turn red.
- Five exercises: squat, push-up, bicep curl, shoulder press, plank.
- A rep counter that separates good reps from reps with a fault, a range-of-motion gauge, and a
  one-line instruction ("Too shallow — thighs down to parallel"). The verdict on each rep can also
  be spoken.
- A processor switch: **CPU** (1, 2, 4 or all threads), **GPU**, **NPU**. The status line shows
  what the model is really running on, the time per frame and the frame rate. If the chosen
  processor is not available the app says why and carries on with the CPU.
- A strip with the current frequency of every CPU core, grouped by cluster.

**Processor test screen** ("Test every core, the GPU and the NPU")

Runs the pose model on a drawn test figure whose joint positions are known, and for every
processor reports PASS or FAIL (did it find the joints?), the time per run and runs per second:

| Section | What is run |
| --- | --- |
| CPU cores, one at a time | One thread pinned to each core in turn, so every core is exercised by itself |
| CPU cores together | 1, 2, 4 and all threads, plus the integer model on all threads |
| Adreno GPU | The float model through the GPU delegate |
| Hexagon NPU | The integer model and the float model through Qualcomm's QNN delegate; each row says how much of the model the NPU ran |

A processor the phone does not have, or that refuses the model, is shown as "N/A" with the reason.

### What is checked in each exercise

| Exercise | Camera | A rep counts as correct when | Faults reported |
| --- | --- | --- | --- |
| Squat | side or front | thighs reach parallel and you stand fully up | too shallow, not standing up, knees caving in (front), leaning too far forward (side) |
| Push-up | side | elbows bend to about 90° and lock out | too shallow, no lockout, hips sagging, hips too high |
| Bicep curl | side | forearm comes all the way up and back down | partial curl, arm not straightened, elbow drifting forward, swinging the body |
| Shoulder press | front | arms lock out overhead and return to the shoulders | no lockout, not lowering, uneven arms, leaning back |
| Plank | side | — (timed hold) | time only runs while shoulders, hips and ankles are in a line; hips sagging, hips too high |

The thresholds are in the analyzers under `app/src/main/java/com/gymassistant/exercise/`. This is a
demonstration, not medical or training advice.

## Install on a phone

1. Build the APK (below) or use one that was built for you.
2. On the phone enable *Developer options → USB debugging*, connect it, and run

   ```bash
   adb install -r app/build/outputs/apk/release/app-release.apk
   ```

   or copy the APK to the phone and open it (allow "install unknown apps").
3. Open **Gym Assistant**, allow the camera, prop the phone up 2–3 m away so your whole body is
   in the picture, and pick an exercise.

Android 8.0 or newer, 64-bit ARM. The APK is large (about 118 MB) because it carries Qualcomm's
NPU runtime for every supported Hexagon generation.

## Build

Needs JDK 17 or newer and the Android SDK (platform 36, NDK 27.0.12077973). Android Studio installs
both; point `local.properties` at the SDK (`sdk.dir=/path/to/Android/Sdk`) if you build from the
command line.

```bash
cd gym-assistant
./gradlew :app:testDebugUnitTest     # logic tests, no phone needed
./gradlew :app:assembleRelease       # app/build/outputs/apk/release/app-release.apk
```

The first build downloads the four MoveNet models (about 27 MB) from TensorFlow Hub and verifies
their SHA-256 checksums (`app/models.gradle.kts`). The release build is signed with the debug key
so that it installs directly; use your own key before publishing anywhere.

## How it works

```
camera frame ─► crop around the body ─► MoveNet (CPU / GPU / NPU) ─► 17 joints
            ─► smoothing ─► exercise analyzer ─► rep counter ─► overlay, verdict, voice
```

- **Pose model** — MoveNet single-pose, "Fast" (Lightning, 192 px) or "Accurate" (Thunder, 256 px),
  each as a float and an integer (int8) file. Each frame is cropped around where the body was in
  the previous frame.
- **CPU** — LiteRT with XNNPACK. The per-core test pins the inference thread to one core with
  `sched_setaffinity` (a few lines of C in `app/src/main/jni`).
- **GPU** — LiteRT GPU delegate (OpenCL / OpenGL on Adreno).
- **NPU** — Qualcomm AI Engine Direct (QNN) LiteRT delegate on the HTP backend. The integer model
  is tried first, because every Hexagon NPU runs it; the float model needs a newer chip. The NPU
  is given the neural network only; the model's last steps, which turn heat maps into joint
  coordinates, stay on the CPU (`MoveNetGraph` in `inference/Compute.kt`).
- **Self-check** — a GPU or NPU can accept a model and still compute it wrongly. Before either is
  used for coaching, the app runs the drawn test figure through it and compares the joints with
  the known answer; if they are wrong it says so and uses the CPU.
- **Form checking** — plain Kotlin geometry on the joints (angles, ratios, alignment) feeding a
  small state machine that decides when a rep starts, reaches full range and ends. No second
  neural network is involved.

Source layout, under `app/src/main/java/com/gymassistant/`:

| Package | Contents |
| --- | --- |
| `pose` | joints, model output decoding, body crop, smoothing |
| `exercise` | one analyzer per exercise, rep state machine, voice phrases |
| `inference` | model loading per processor, camera frame preparation, pipeline, processor test |
| `soc` | chip name, CPU cores and clusters, core pinning, GPU name |
| `ui` | the two screens and the skeleton overlay |

## What has been verified, and what has not

Verified where this was written (no Snapdragon phone was available):

- 70 unit tests pass. They drive every analyzer with simulated movement (good reps, each fault,
  jitter, people leaving the frame) and cover the rep state machine, pose decoding, cropping,
  smoothing, CPU topology parsing and the pass/fail rule of the processor test.
- The squat checker was replayed on real footage: the poses each of the four models produced on a
  video of two barbell squats (see credits) give exactly two good reps and no false faults.
- All four models find the processor test's drawn figure (mean joint error 2–3 % of the image).
- The release APK builds, installs and starts on an Android 13 emulator: the camera opens, the
  model loads on the CPU, and frames flow from the camera through the model to the screen.
- On that emulator, which has no Qualcomm hardware, choosing the NPU does what it should on an
  unsupported device: the app reports that the NPU is unavailable and carries on with the CPU.

Not verified, and to be checked on a real phone:

- The GPU and NPU paths have never run on real Adreno / Hexagon hardware here. They follow
  Qualcomm's and Google's documentation, and any failure is caught and shown as a message, but
  whether your chip accepts the model — and how fast it is — can only be seen on the device. The
  processor test screen is the quickest way to find out.
- How much of the model each delegate takes. A GPU or NPU delegate runs the layers it supports
  and leaves the rest (typically the last few post-processing steps) on the CPU; the app shows
  the processor it asked for, not a per-layer breakdown. `adb logcat -s tflite` prints how many
  nodes were handed over.
- Per-core pinning, the core frequency strip and the chip name, which depend on what the phone's
  kernel exposes.
- How the screens look: the emulator available here could not draw them, so the layout was only
  checked structurally.
- Push-up, curl, press and plank checking on real people (only the squat was replayed on footage),
  and the voice output.

## Credits and licences

- MoveNet models: Google, Apache 2.0, downloaded at build time from TensorFlow Hub.
- LiteRT and its GPU delegate: Google, Apache 2.0.
- QNN runtime and LiteRT delegate (`com.qualcomm.qti:qnn-runtime`, `qnn-litert-delegate`):
  Qualcomm, under the Qualcomm AI Hub Model License. They are fetched from Maven and packaged
  into the APK; read that licence before you distribute the APK.
- `app/src/test/resources/squat_clip_*.csv` hold joint coordinates only (no images), computed
  from "Squat – exercise demonstration video" by FitnessScape, CC BY 3.0, via Wikimedia Commons.
