# Gym Assistant

An Android app that watches an exercise through the phone camera, counts the repetitions and says
whether each one was done correctly. The pose model can be run on any of the processors in a
Qualcomm Snapdragon chip (the CPU cores, the Adreno GPU, the Hexagon NPU), switched live, and a
built-in test runs it on every one of them in turn and checks the answer.

Everything runs on the phone and no picture leaves it. The only ones that are kept are the photos you
take of your own body, in the app's private storage, until you delete them. The app uses the internet for
one thing only: fetching the live voice or the coach's bigger language model, if you press their download buttons.

## What it does

**Library**

- 194 kinds of gym equipment, each with its own 3D model and a figure doing the movement on it. The
  working muscles light up; the figure can be turned with a finger, slowed down, and dragged through
  the rep. `web/src/machines/AUTHORING.md` says how a machine is made and checked.

**One coach** (the button in the middle of the bar, on every page, and during workout and cardio)

- Say or type what you want, in English, German, French or Arabic, and it is changed at once: training
  days, days off, holiday and illness, session length, place, exercises that never come again or come
  back, diet, allergies, fasting, meal times, goal weight, what was eaten or trained, language, units,
  voice, any page. It says what it did, and "Undo" takes it back.
- Works without a download, by key words. With Gemma 4 it understands more; what the model writes is
  held against the words that were really said before anything is changed.
- The Today screen shows **one next step**: weigh in, eat this, train now, rest, sleep. One button does it,
  "Not now" moves it. A missed meal, a missed session, pain, a bad night or less time change what comes
  next (`web/src/person/solve.ts`). Below it the day as a line and the week.

**Your profile** ("Profile" on Today, then "Change my profile"; a few short questions)

- A profile: body, goals, days and time, places, what is at home, what you can do now, what hurts.
  It is kept on the phone and nowhere else, and every answer can be changed.
- A week planned from it, and one session for today with the reason for it in a sentence. The plan
  looks at what was trained in the last days, moves a missed session to a day that is left, makes
  every fourth week lighter, and listens to how you slept and feel.
- All of this is plain rules (`web/src/person`, `web/src/session`), not a language model.
- **Talk with your coach**: a live conversation, spoken both ways, in English only. The voice model
  is not in the APK; the screen has a button that downloads it once (1.23 GB), with pause, resume,
  a checksum and a delete button. After that it works without the internet. It knows today's plan,
  the last training and how each movement is done, and changes the plan when asked, with Undo.
- Whoever ticks a heart, pregnancy or illness question gets gentle sessions only.

**Calisthenics, at home, in the park**

- 101 movements without machines, in ladders from the wall push-up to the planche and from hanging
  to the muscle-up. A rung opens when the one before is passed: all its sets done cleanly in one session.
- Choose a skill (muscle-up, front lever, handstand …) and see the steps to it; the sessions work
  on the ones that are open now.
- Sessions for home and park from the time there is, the equipment there is and, if wanted, no
  jumping. Set by set or as a circuit.
- The guided training of "Train with me" leads all of them: counted repetitions, timed holds, one
  side and then the other, and an easier or harder rung when the sets say so.

**Cardio**

- Walking, running, bike, rower, cross trainer, stairs, rope, or a circuit without equipment, easy,
  brisk or as intervals. Five pulse zones from age and resting pulse, drawn as the session's shape.
- A way from walking to running in 14 steps, a timer that speaks, "too hard" at any time, and a
  pulse taken by tapping along with it. The phone measures neither pulse nor distance by itself.

**Machines, cables and free weights**

- Gym plans mix all three: 28 cable, dumbbell, barbell and Smith machine lifts beside the machines,
  each with its movement in 3D and instructions in four languages. What to train with is chosen in the
  planner. Beginners get no barbell lifts planned; whoever should ask a doctor first gets no free weights.
- Something is taken or not there: "Swap" on every exercise before the start, and on the ready and rest
  screens during the workout. It lists what trains the same muscles, or puts the exercise later or
  leaves it out. "My gym doesn't have this" keeps it out of every plan until it is put back.
- Energy after every set, for the visit so far and in total: holding oneself (3 MET) plus the work done
  on the weight, checked against the 2024 Adult Compendium. An estimate; people differ by about a third.

**Train with me**

- A guided first workout on five machines, without the camera. The 3D figure does every repetition
  with you: a count you can read from the machine, a line that shows the tempo ahead, a voice, and
  rests that end by themselves. It cannot see you; it goes by the clock and by what you tell it.
- Tell it anything in your own words, in English, German, French or Arabic: "too heavy, take five
  off", "somebody is on it", "my knee hurts, give me something else", "I only have fifteen
  minutes". A small language model on the phone turns the sentence into actions. When it is not
  sure, it asks first; it never asks before stopping for pain or when you feel unwell.
- Weights, repetitions, rests and stand-in machines are decided by plain rules
  (`web/src/train/engine.ts`), never by the language model. A sore joint rules out the machines
  that load it. What you managed sets the weight of the next workout.
- **Finding your weight** (2.15). On anything you have not used before, a few light test sets of six
  come first. After each one the trainer asks how many more you could have done, and works out the
  weight from that (`web/src/train/finding.ts`). Nobody has to lift as much as they can. The first
  test weight comes from body weight, sex, age, experience and push-ups, and from every machine whose
  weight is already found, so similar machines go faster. People over 65 and those who answered yes
  to a health question start lighter, go up in smaller steps and keep more in hand. For a stack that
  only shows numbers the trainer counts in those numbers (one is taken as 5 kg for the calories).
- Everything can also be done by tapping, so a microphone is not needed.

**Find your machine** ("Find a machine" on Today and under Library)

- Point the camera at a machine and it is named while you look, with up to three alternatives and
  the way into its 3D how-to. Recognised on the phone; no picture is kept.

**Meal from a photo** (under Fuel)

- Fill the ring with the plate, say how wide the plate is, and the phone estimates weight, energy,
  protein, carbohydrate and fat, with the span the truth most likely lies in. Naming the foods on
  the plate replaces the estimate's energy per gram with that of the food list; every weight can be
  corrected before the meal is logged. A picture from the gallery works too.
- **My plates.** Measure a plate once, then tap it before each picture. There are three ways, each
  the way out of the one before: with the camera alone (ARCore finds the table and how far away it
  is), with a bank card lying on the plate (all are 85.6 mm wide), or with a ruler and the number
  typed in. If ARCore is missing, declined or fails, the app moves on to the card by itself. The
  width can be corrected at the end of each way.

**Eat and train: losing weight with the training** (under Fuel)

- Four questions: health, goal, way of eating, times. Nobody gets a programme who could be harmed by
  one: pregnant, breastfeeding, an eating disorder now or earlier, kidney disease, under 18, or
  already light. With medicine for diabetes there is no fasting and no keto.
- **The training decides the day.** What a session costs is what that day may have more, mostly as
  carbohydrate; days without training give it. The deficit and the protein stay the same every day.
  Of what is burned beyond the plan, half is given back. In the other direction the food speaks up
  on the training screen: a low day, hard training while fasting, strength that slips.
- Nine ways of eating (balanced, Mediterranean, high protein, low carb, keto, low fat, paleo, DASH,
  mostly plants), each with vegetarian, vegan, halal and pescatarian where that is possible, and
  seven timetables: none, 12:12, 14:10, 16:8, 18:6, 5:2 and Ramadan. The low days of 5:2 never fall
  on hard training. 20:4, one meal a day and carnivore are left out on purpose.
- The day in 3D: the body stands in a ring of 24 hours, the meals as tall as their calories, the
  training as tall as what it costs, and the muscles it works lit. The app says how training sits
  between the meals and offers a better time for the first one.
- The scales: a smoothed trend, and after two weeks (four for women before the menopause) a
  correction by half of the difference, at most 150 kcal at a time and never below the floor.
  Every ninth week is a week off, and after the goal it changes to holding the weight.
- **Vitamins and minerals**: 24 of them, with saturated fat, sugar and salt as limits, for the plan
  and for what was eaten. Values that are not known are shown as not known. Of forty plans on
  target the app takes the one that covers most. **Supplements**: 32, graded by evidence, with
  dose, time, cautions and sources, and a warning when food and pills together pass the safe limit.

**Your body** (under Progress)

- Weight for everybody, with or without a programme: weigh in, a smoothed line, the change since the start.
- Photos of yourself, taken alone: the phone leans on something, a voice says where to stand, counts
  down, and has you turn once around. A photo or video you already have works too.
- Before and after on top of each other with a line to pull across, from the front, side and back.
  Bodies are laid head on head and feet on feet. Pictures are shown as they are, never altered.
- From the outline it estimates how much weight and waist have changed, always as a range, and says so
  when nothing can be seen yet or the outline was too unclear. Measured on virtual people only, see
  `tools/body/README.md`. Not offered under 18 or with an eating disorder.

**Downloads** (under Settings and in the profile): both bigger models in one place.

**Ask your coach**

- A line on the coach's page loads Gemma 4 E2B (2.84 GB, once) with progress, pause and delete. After
  that the coach answers typed or spoken questions in English, German, French and Arabic, without
  the internet, about anything, in free words: it first looks up what the app knows (exercises, plan,
  training log, food, vitamins, supplements) and remembers the last turns. Without the download it
  answers small talk, common questions and everything in the app by key words. The movement it talks about plays in 3D above the answer.
- It changes the plan when you say so ("only 20 minutes today", "my knee hurts") and can take that back.
- "What is easier?" refers to what was last talked about. Warning signs are answered at once, without the model.
- Offered only on phones that report about 7 GB of memory or more.

**Coaching screen**

- Redrawn in 2.14 after the app's own design (`design/design-concept.md`): the camera picture on top, and
  below it one number and one word large enough to read from three metres. Before a set it shows how
  to stand, with a figure doing the exercise.
- A fine skeleton lies over the picture. Limbs involved in a fault glow rose.
- **Two lines that have to meet** in the squat, the lunge and the lateral raise: a dotted one where the
  hips or arms should get to, and one that moves with you. The other exercises have a small rail at the side.
- Thirteen exercises: squat, push-up, bicep curl, shoulder press, boxing (straight punches), plank,
  lunge, deadlift / hip hinge, lateral raise, bent-over row, glute bridge / hip thrust,
  sit-up / crunch, jumping jack.
- A count of the clean reps, a cue in two parts ("Too shallow", "Thighs down to parallel") and a mark
  that differs in shape as well as colour: ring, triangle, diamond. The verdict on each rep can also be spoken.
- **A score out of 100 for every rep**, from graded checks (depth, knee width, torso lean, body
  line, elbow drift, lockout, evenness, lowering time…). A bar per rep and the score of the set
  are shown under the number.
- English, German, French and Arabic, on the screen and in the voice. All its sentences are in one
  file, `app/src/main/resources/coach_words.txt`, which the set report reads too.
- The button at the top right opens the technical side: start the set again, **CPU** (1, 2, 4 or all
  threads), **GPU** or **NPU**, the model, the time per frame, the frame rate, the frequency of every
  CPU core and the processor test. If the chosen processor is not available the app says why and
  carries on with the CPU.

**AI Spotter** (2.16; squat, deadlift and shoulder press on the coaching screen)

- Before the first rep it asks what is on the bar; the weight comes from "Train with me" or, the first
  time, from the same careful first guess as "Finding your weight".
- It reads **how fast every lift goes up** and estimates how many are left. After a rep it says the count
  and, when it matters, "Push up fast", "Two more", "One more" or "Rack it". If the form goes together
  with the speed it ends the set; if a lift hangs it calls "Push!", and "Let it down safely" if it sinks.
- The set report shows the speed falling towards the limit, asks "How many more could you have done?"
  and gives the **weight for the next set**. Each answer teaches it this person's own limit. The weight
  goes back into "Train with me".
- It **cannot hold the bar**. Set the safety pins every time.

**Set report**

"Finish set" goes back to the interface, which shows the score and a one-line verdict, the score of
every rep, what went well, up to three things to work on next ("Sit deeper… Now 59°; aim for 72° or
more") with a 3D replay, and notes such as the way up getting slower toward the end of the set.

**Processor test screen** ("Test every core, the GPU and the NPU")

Runs the pose model on a drawn test figure whose joint positions are known, and for every
processor reports PASS or FAIL (did it find the joints?), the time per run and runs per second:

| Section | What is run |
| --- | --- |
| CPU cores, one at a time | One thread pinned to each core in turn, so every core is exercised by itself |
| CPU cores together | 1, 2, 4 and all threads, plus the integer model on all threads; each row says how many threads really shared the work |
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
| Boxing | side | the punching arm straightens and the hand returns to the guard | punch stopping short, hand not back to the guard, other hand dropping, leaning into the punch |
| Plank | side | — (timed hold) | time only runs while shoulders, hips and ankles are in a line; hips sagging, hips too high |
| Lunge | side | the front thigh reaches parallel and you stand fully up | too shallow, not standing up, front knee far past the foot, folding forward |
| Deadlift | side | the torso hinges to 45° or lower and you stand tall | hinge too shallow, no lockout, squatting it (knees past 90°), head out of line with the back |
| Lateral raise | front | the elbows reach shoulder height and come back to the sides | too low, not lowering, uneven arms, shrugging, leaning |
| Bent-over row | side | the elbow reaches the line of the back and the arm hangs straight again | pull too short, not lowering, standing too upright, heaving with the back |
| Glute bridge | side, lying | shoulders, hips and knees reach one line and the hips come back down | hips too low, not lowering, feet too far from or too close to the hips |
| Sit-up | side, lying | the shoulder blades clear the floor (a crunch) or more, and come back down | too low, not lowering, pulling on the neck, feet lifting |
| Jumping jack | front | the hands go overhead, the feet jump apart, and the arms come back down | arms too low, arms not coming down, feet too narrow |

### How a rep is scored

Every rep starts at 100 and loses points on each check, up to that check's weight:

| Exercise | Checks (points at stake) |
| --- | --- |
| Squat | depth (35), knee width, front view (25), torso lean, side view (25), standing fully up (15), lowering time (10) |
| Push-up | elbow angle at the bottom (40), body line (35), lockout (15), lowering time (10) |
| Bicep curl | elbow angle at the top (30), upper-arm swing (25), body swing (20), full extension (15), lowering time (10) |
| Boxing | elbow angle at full reach (35), back to the guard (20), guard hand drop (20), body lean (15), strike time (10) |
| Shoulder press | arm reach overhead (30), difference between the arms (25), leaning back (20), return to the shoulders (15), lowering time (10) |
| Lunge | front thigh angle (35), front shin lean (20), torso lean (20), standing fully up (15), lowering time (10) |
| Deadlift | torso angle at the bottom (35), knee bend (20), head off the back line (20), lockout (15), lowering time (10) |
| Lateral raise | arm height (30), difference between the arms (15), shoulder shrug (15), body lean (15), back to the sides (15), lowering time (10) |
| Bent-over row | elbow up to the back (35), torso angle (20), torso movement (20), full stretch (15), lowering time (10) |
| Glute bridge | hip angle at the top (40), shin angle at the top (20), hold at the top (15, advisory), back down (15), lowering time (10) |
| Sit-up | torso lift (35), neck bend (20), foot lift (20), back to the floor (15), lowering time (10) |
| Jumping jack | arms overhead (40), feet apart (35), arms back down (15), jump time (10) |

A check is **on target** (no points lost), **borderline** (up to half its points) or **fix** (half
to all of them, growing with how far off it was). "Fix" is only given when the same fault was
held long enough to count against the rep, so a rep counted as good never shows a "fix". Lowering
time is advisory: less than a second on the way down is borderline at worst. A view that cannot
show a check (knee width from the side) leaves it out. The plank is timed, not scored.

**Boxing** counts one straight punch (jab or cross) as a rep: out from the guard and back. Stand
side-on so the punch travels across the picture; a punch thrown toward the camera cannot be
measured from a flat image. Whichever raised arm is straighter is the punching arm, the other is
the guard hand, and a far arm hidden behind the body is simply left out of the score. Instead of
lowering time the advisory check is strike time, from leaving the guard to full reach (0.35 s or
less is on target). Hand speed in metres per second is not shown: it cannot be had from one
camera at 30 frames a second with any honesty. Hooks, uppercuts, footwork and hip rotation are
not judged.

**What one camera cannot see** in the newer exercises is left out rather than guessed. The pose
model gives one point for the shoulder and one for the hip, so the rounding of the back in a
deadlift or a row is not judged; the head's line with the torso stands in for it in the deadlift.
A knee falling inward in a lunge (side view), rocking back and forth in a lateral raise (front
view), and arching the lower back in a bridge are not visible either. The sit-up counts as full
from the height of a crunch, and a jumping jack's rhythm is judged by how quickly each jump goes
out; a pace that drops over the set is noted in the set report.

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

Android 8.0 or newer, 64-bit ARM. The APK is large (about 579 MB) because it carries the models and Qualcomm's
NPU runtime for every supported Hexagon generation. `-PonlyHexagon=79` builds it for the Snapdragon 8 Elite
alone (542 MB).

## Build

Needs JDK 17 or newer and the Android SDK (platform 36, NDK 27.0.12077973). Android Studio installs
both; point `local.properties` at the SDK (`sdk.dir=/path/to/Android/Sdk`) if you build from the
command line.

```bash
cd gym-assistant
./gradlew :app:testDebugUnitTest     # logic tests, no phone needed
./gradlew :app:assembleRelease       # app/build/outputs/apk/release/app-release.apk
```

The first build downloads the models and verifies their SHA-256 checksums (`app/models.gradle.kts`):
four MoveNet models (27 MB, TensorFlow Hub), MediaPipe's pose model (Google) and the image half of
SigLIP 2 (185 MB, Hugging Face). `-PskipLens` leaves the last one out; the app is then 185 MB
smaller and has no camera search and no meal photos. `-PcameraPack` puts it into an APK of its own
(`:camera:assembleRelease`) that the app finds once both are installed. Granite 4.0 350M (237 MB, Hugging Face) is the
coach's language model; `-PskipCoach` leaves it out and key words take over. The source of llama.cpp
is fetched and checked the same way and built with CMake 3.31.5 (SDK Manager). The release build is signed with the debug key
so that it installs directly; use your own key before publishing anywhere.

**Releases** are built by GitHub (`.github/workflows/release.yml`): raise `versionCode` and `versionName`,
push, then Actions > Release > Run workflow (or create the tag `v<version>`). It runs all tests, builds one
APK for all phones, checks its key and publishes it. The newest one is always at
`https://github.com/MilesOuirari/gym-vision/releases/latest/download/gym-assistant.apk`. The signing key is the
repository secret `ANDROID_KEYSTORE_BASE64`; it is not in the repository.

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
- **Spotter** (`app/.../spot`) — the bar is not looked for: in a squat it lies on the shoulders, in a
  deadlift it hangs below them, in a press it is in the hands. `BarTrack` measures those joints' speed
  between 10 % and 75 % of the way up, with the person's height as the ruler and the camera's own time
  stamps. `Reserve` weighs many possible sets (how many reps in all, the last possible speed, the shape
  of the slowdown, holding back) against the speeds seen; the best lift known and the person's own limit
  narrow it down. The next weight comes from Epley's formula (`web/src/spot`).
- **Self-check** — a GPU or NPU can accept a model and still compute it wrongly. Before either is
  used for coaching, the app runs the drawn test figure through it and compares the joints with
  the known answer; if they are wrong it says so and uses the CPU.
- **Scoring** — each analyzer names its checks (`CheckSpec` in `exercise/Scoring.kt`: target, limit,
  worst value, weight). During a rep the values are collected, at the end each check is graded
  and the points added up; `SetReport` turns the reps of a set into the report.
- **Form checking** — plain Kotlin geometry on the joints (angles, ratios, alignment) feeding a
  small state machine that decides when a rep starts, reaches full range and ends. No second
  neural network is involved.

- **The curve of the back** — MoveNet has no points between shoulder and hip. In the squat, the
  deadlift and the row, MediaPipe's pose model also gives the outline of the body; `BackLineReader`
  follows its rear edge at nine points and measures the bend. Seen from the side only.
- **Naming machines and food** — the image half of SigLIP 2 turns a picture into 768 numbers;
  `LabelBank` compares them with one row per name, made from the written names by the text half
  (`tools/lens/build_labels.py`).
- **Calories** — the same numbers, for the whole plate and its four quarters, go into a small
  network trained on weighed meals (`MealModel`, `tools/lens/train_meal.py`). The plate in the ring
  gives the scale, because a picture alone does not tell a small plate close by from a big one.

- **Understanding what is said** — Android's speech recognition writes down one sentence (on the
  phone where it can, otherwise through the phone's speech service, after a notice). Granite 4.0 350M
  with an adapter trained for this app (`tools/coach`) turns it into a few actions such as
  `pain knee; swap other`. A grammar (`talk/src/main/assets/coach/actions.gbnf`) makes any other
  answer impossible. It runs on the CPU with llama.cpp (`talk` module). A list of warning words in
  all four languages is checked beside the model, so that a missed "chest pain" still stops the
  workout.

- **Talking live** — LFM3-Audio-2B takes sound in and gives sound and text out, without a separate
  speech recogniser or voice. It runs on the CPU with llama.cpp (`LiveModel` in `talk/src/main/cpp`).
  `TurnFinder` notices from the loudness when you start and stop; in that pause the sentence is also
  written down, and plain rules read it (`web/src/live/brief.ts`). Danger signs, changes of the plan
  and anything with your numbers in it get a fixed sentence that is read out word for word, because
  a model this small mixes numbers up. Their digits are spelled out for the voice (`Spell`). Only the rest is answered freely by the model. `LiveFiles`
  and `LiveDownload` fetch the two files from a pinned revision and check their SHA-256.

- **Asking anything** — the model turns the sentence into one line of a small query language
  (`tools/know/SPEC.md`), under a grammar made for that sentence. Orders are carried out from that line
  and confirmed in the app's own sentences. For everything else the app looks up what it knows
  (`web/src/know/lookup.ts`: the graph of its own data, plan, training log, foods, supplements, common
  questions), and the model answers in free words with those notes and the last three turns in front of
  it (`talk.ts`). Fixed by the app, never left to the model: warning signs, somebody who is not well in
  their mind (`smalltalk.ts`), whether it is a person (it says it is an AI), and the steps of an
  exercise. Numbers about foods, supplements and the person are held against the notes; an answer with
  another number is replaced by the app's own sentence. Everything else the model says, for example
  general knowledge, can be wrong. `ThinkerModel` in `talk/src/main/cpp` keeps the learnt instructions in a file, so only
  the first start is slow, and lets go of the model file once it is read: 1.8 GB stay in memory
  instead of 4.4 GB (measured on a computer). `talk8` is the same library built for processors with i8mm;
  `NativeCoach` picks it by what the processor reports.

Source layout, under `app/src/main/java/com/gymassistant/`:

| Package | Contents |
| --- | --- |
| `pose` | joints, model output decoding, body crop, smoothing |
| `exercise` | one analyzer per exercise, rep state machine, scoring and set report, voice phrases |
| `inference` | model loading per processor, camera frame preparation, pipeline, processor test |
| `vision` | the camera behind the web pages: naming machines and food, the calorie estimate, the ARCore plate ruler (`PlateRuler`, `PlateGeometry`) |
| `soc` | chip name, CPU cores and clusters, core pinning, GPU name |
| `live` | the models that are fetched on request (`Pack`, `LiveDownload`), the bigger language model (`ThinkSession`), the live voice: microphone, finding the end of a sentence, playing the answer |
| `ui` | the web interface's frame, the camera coach and its overlay, the processor test |

## What has been verified, and what has not

On a Snapdragon phone (Samsung Galaxy S25, Snapdragon 8 Elite), with version 1.0 of the app:

- The app installs and runs; the chip, its eight cores, the Adreno GPU and the NPU's abilities are
  identified, and the processor test screen looks as intended.
- Processor test: all 8 CPU cores passed one by one, and the GPU passed (about 3 ms per run with
  the fast model).
- The NPU **failed** in 1.0: it ran the model in under a millisecond but put the joints in the
  wrong places (off by 14 % of the image with the integer model, 22 % with the float model). The
  processor test caught it, which is what it is for.
- The rows for 1, 2, 4 and 8 threads all showed the same time, that of the last core tested, so
  the thread count was not having an effect there.

Changed since then, and **not yet re-run on the phone**:

- The NPU is now given the neural network only, and the model's last steps, which compute joint
  coordinates with integer index arithmetic, stay on the CPU. That those steps are what the NPU
  got wrong is the likely cause, not a confirmed one. Whatever the cause, the app now checks the
  NPU's and GPU's answer on the test figure before coaching with it and falls back to the CPU if
  it is wrong.
- Each single-core test now runs on a thread of its own, so its pinning can no longer carry over
  to the multi-thread rows, and each case is warmed up for a fixed time before it is timed. The
  multi-thread rows now report how many threads really shared the work, so the next run shows
  whether the thread count takes effect.
- Rep scores, live measurements and the set report (version 1.1) and boxing (version 1.2) have not
  been tried on a phone.

- Everything new in 2.x (the 3D machines, the curve of the back, the camera search, meals from a
  photo, the coach, calisthenics and cardio) has not been tried on a phone either.
- The live voice has been tried on a computer only (four threads of a 2.1 GHz Xeon): first sound after
  0.4 s, speech made about as fast as it is spoken, English questions heard correctly. Its speed on a
  phone is not known; the screen shows it during the talk. German, French and Arabic were tried and
  left out because the answers were not usable. Its free answers can be wrong.
- "Ask your coach" (2.8) has been tried on a computer only, with the app's own engine; the results are in
  `tools/know/README.md`. Neither its speed and memory on a phone nor the download there have been
  tried, and the `talk8` build has never been run: it is compiled only. The instructions for machines
  and exercises in German, French and Arabic were translated by a language model. It is no medical advice.
- The camera coach's new screen (2.14) was looked at in drawn pictures only, in all four languages, not on
  a phone. Its German, French and Arabic sentences have not been read by a native speaker.
- Finding the weight (2.15) was measured on 4,000 made-up people, not on real ones: the found weight was
  off by about 10 % on average (the simple guess used before: 50 %), in about 3 test sets for something
  new and 2 where a similar machine was known. The made-up people misjudge what they had left by about
  one repetition, as in published studies. How far real people are from the assumed strengths is not known.
- The coach's plans follow common training guidelines. No trainer or doctor has checked them, and
  nobody has trained with them for weeks. Pulse zones come from a formula that can be off by 10
  beats and more. German, French and Arabic texts have not been read by a native speaker.

- The weight-loss programme (2.7) follows published guidelines and studies, but no doctor or dietitian
  has checked it and nobody has followed it for weeks. It is no medical advice. Its rules, all
  combinations of diet and timetable, and the 5:2 days are tested by computer only. The table has
  iodine for about half of the foods and nothing for biotin.

Measured for the camera search and the calorie estimate, on a computer, with the same model file:

- **Machines.** 394 openly licensed photos of 15 kinds of equipment in real rooms (Open Images):
  the right name came first in 65 %, among the first three in 84 %. When the app says "Recognised"
  (confidence 0.6 or more) it was right in about 9 of 10. A few names that kept winning wrongly are
  held back a little, and that list was partly drawn up on the same photos, so expect slightly
  less. Look-alike weight machines could not be measured: there is no open set of labelled photos.
- **Understanding the person during a guided workout.** 800 sentences written separately from the
  training data, 200 in each language, among them slang, dialects, slips and two wishes at once:
  the actions were exactly right in 85 % (English 90 %, French 88 %, German 86 %, Arabic 78 %); key
  words alone manage 38 %. In the app, with the warning words and the question "Did you mean …?",
  it asks first on 12 % of all sentences, and 8 % of all sentences were done wrongly without asking.
  The sentences were written by an AI, not recorded in a gym, and speech recognition adds slips of
  its own, so expect less in practice.
- **Noticing that somebody feels unwell.** 160 separate sentences, many of them indirect or joking:
  153 were noticed (146 stop the workout at once, 7 hold it and ask "Are you feeling unwell?"), and
  four of the other seven stopped or paused it for another reason. So a spoken warning can be missed; the button
  "I feel unwell" always works. Of 80 look-alikes written to be tricky ("my friend felt dizzy"),
  half raised a false alarm, 15 of them only the question; of 753 ordinary sentences, 10 stopped the
  workout for nothing. The first score on this set (117 of 160) is what prompted the third training
  round; its sentences were not used for that, but four of them also occur in the training data. This is not a
  medical device.
- **Calories.** 507 weighed meals of Nutrition5k that were kept out of training, framed as the app
  frames them and with varied light and sharpness: off by 55 kcal on average (22 %); always
  guessing the average meal is off by 167. Half the estimates were within 20 %. Weight was off by
  17 %, protein 27 %, carbohydrate 29 %, fat 32 %. Meals above 600 kcal come out about 150 kcal too
  low. All of these meals were photographed from above in one canteen; other food, a slanted photo
  or a wrong plate size will be further off, and that has not been measured.
- The language model gives the same answers when it is read from inside the finished APK, and it
  loaded and answered correctly on an Android 13 emulator. An answer takes about 0.08 s on four
  cores of a computer; the time on a phone has not been measured. The guided workout's voice and
  microphone have not been tried on a phone.
- The app's own cropping, run on 23 of those photos, gives the same estimate as the trainer within
  4 %.

Where this was written:

- **Measuring plates** has not been tried with a real plate. The ARCore geometry is right to half a
  millimetre in tests with a simulated camera, which says nothing about how well a phone finds a
  given table; plain white ones are the hardest. Both ways assume the rim of a dinner plate, 2 cm
  above the table. A deep bowl's rim is higher, so it comes out too wide: use a ruler for bowls.
  Compare the first plate with a ruler.
- The tests pass (`testDebugUnitTest`, and `npm test` in `web`). They drive every analyzer with simulated movement (good reps, each fault,
  jitter, people leaving the frame) and cover the rep state machine, the scoring of each check,
  the set report, pose decoding, cropping, smoothing, CPU topology parsing and the pass/fail rule
  of the processor test.
- The squat checker was replayed on real footage: the poses each of the four models produced on a
  video of two barbell squats (see credits) give exactly two good reps, no false faults, scores
  of 97–100 and no check marked "fix".
- The camera coach's screen, its overlay and its two sheets are built and drawn to pictures by tests
  (`ScreenTest`, pictures in `app/build/renders`), and were looked at.
- All four models find the processor test's drawn figure (mean joint error 2–3 % of the image).
- The release APK of version 1.1 installed and started on an Android 13 emulator and stayed up.
  Version 1.2 builds; its start-up was checked only by the screen tests, not on the emulator.

Not verified:

- Scores for every exercise but the squat on real people: only the squat was replayed on
  footage; the others, including the seven added last (lunge to jumping jack), are tested on
  simulated movement. The pose model is least sure of people lying down, so the bridge and the
  sit-up are the least certain of those, and the shrug and neck readings rest on the ears. Boxing is the least certain: a punch lasts
  a few camera frames, and whether the pose model keeps hold of a fast, blurred hand on a real
  phone is untested. The thresholds are reasonable defaults, not
  calibrated against a coach's judgement.
- How much of the model each delegate takes beyond what the app asks for. `adb logcat -s tflite`
  prints how many nodes were handed over.
- The voice output.
- **The spotter (2.16) has not been tried by a person, nor on a phone.** Drawn lifters moving at known
  speeds were read with a scatter of 5 to 6 % within a set. On a real video of two squats the four models
  agree within about 11 %; whether that speed is right was not measured. The estimate of what is left was
  tested on 500 made-up lifters per case: with two left it was off by 1.3 reps on average, 1.0 when the
  best lift is known and 0.8 with the person's own limit; with five left it is off by about two. Its usual
  limits (0.30 m/s in the squat, less in the deadlift) come from published studies, the one for the press
  is an assumption. A bar path towards the camera, loose clothes and people walking by will make it worse.

## Credits and licences

- Fonts: Barlow and Readex Pro, SIL Open Font License 1.1 (`app/src/main/assets/licences`).
- Vitamins and minerals per food: [ANSES-CIQUAL food composition table 2020](https://ciqual.anses.fr/),
  Licence Ouverte (Etalab). Built with `web/src/nutrition/tools/build_micros.py`; 236 of 243 foods, 43 of them
  from a near relative. Needs and safe limits: EFSA; the source of each number is in the app.
- [Granite 4.0 350M](https://huggingface.co/ibm-granite/granite-4.0-350m): IBM, Apache 2.0, downloaded
  at build time. The adapter and its training sentences were made for this app.
- [LFM3-Audio-2B](https://huggingface.co/LiquidAI/LFM3-Audio-2B-GGUF): Liquid AI, LFM Open License
  v1.0, downloaded by the user in the app. Commercial use is free below a yearly revenue of
  10 million US dollars; read the licence (`web/src/live/lfm-licence.txt`) before you sell the app.
- [Gemma 4 E2B](https://huggingface.co/ggml-org/gemma-4-E2B-it-GGUF): Google DeepMind, Apache 2.0, as
  GGUF by ggml-org, downloaded by the user in the app (`web/src/know/gemma-licence.txt`).
- llama.cpp and ggml: the ggml authors, MIT (`talk/src/main/assets/licences/llama.cpp.txt`).
- MoveNet models: Google, Apache 2.0, downloaded at build time from TensorFlow Hub.
- MediaPipe Pose Landmarker and SigLIP 2 (`siglip2-base-patch16-224`): Google, Apache 2.0,
  downloaded at build time.
- This application runs on [Google Play Services for AR](https://play.google.com/store/apps/details?id=com.google.ar.core)
  (ARCore), which is provided by Google and governed by the
  [Google Privacy Policy](https://policies.google.com/privacy). The library is used under the
  [ARCore Additional Terms of Service](https://developers.google.com/ar/develop/terms). The notice
  is also shown before the first measurement and in the settings, as Google asks.
- The calorie network was trained on [Nutrition5k](https://github.com/google-research-datasets/Nutrition5k):
  Google Research, CC BY 4.0 (Thames et al., CVPR 2021). No photo of it is in the app.
- LiteRT and its GPU delegate: Google, Apache 2.0.
- QNN runtime and LiteRT delegate (`com.qualcomm.qti:qnn-runtime`, `qnn-litert-delegate`):
  Qualcomm, under the Qualcomm AI Hub Model License. They are fetched from Maven and packaged
  into the APK; read that licence before you distribute the APK.
- `app/src/test/resources/squat_clip_*.csv` hold joint coordinates only (no images), computed
  from "Squat – exercise demonstration video" by FitnessScape, CC BY 3.0, via Wikimedia Commons.
