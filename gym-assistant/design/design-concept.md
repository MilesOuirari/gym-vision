# Design concept: the body is the screen

Working name "Gym Assistant". Proposed names: **Mizan** (Arabic for balance and scale; short, reads in Latin and Arabic), **Atlas**, **Mira**. None has had a trademark or store check.

## 1. The one idea

**One sculpted figure on one lit stage carries everything the app has to say.** The plan is shown as muscles warming up on the body. A fault is an angle pinned to a joint. The ideal movement is a glass ghost of the same body. Words and numbers are captions for the figure, not the other way round.

The second half of the idea is that **distance decides detail**. Three metres away the phone is a scoreboard: one number, one word, two lines that must meet. In the hand it is a notebook. On a TV it is a mirror.

Rejected:

- **The metrics dashboard** (rings, streaks, cards of charts). It is what every fitness app looks like, and it says nothing about how you moved.
- **The coloured skeleton over the camera.** Store listings show most form-check apps doing this, with green, yellow and orange bones and a range bar. It reads as a tech demo, it relies on red and green, and nobody can read it from the squat rack.

## 2. Principles

1. **Colour is never decoration.** A hue means effort (warm ramp), a grade (mint, amber, rose) or the ideal (steel blue). So the main button is bone on graphite, with no brand colour.
2. **One thing at three metres.** During a set the screen shows the rep count at 232 px (about 41 mm tall on a 6.1 inch phone; the rule of thumb is 25 mm of letter height per 3 m), one cue word, and nothing else to read.
3. **Show it on the joint.** "Now 78°, aim for 90°" is drawn as an arc at the hip, then written once below.
4. **Never rely on hue.** Every grade has a shape: ring with tick (on target), triangle (borderline), diamond (fix). The rep strip still reads in greyscale.
5. **One cue per rep, then silence.** The cue appears at the bottom of the rep, holds at least 1.5 s, and the report keeps the rest.

## 3. Structure and first run

Four tabs and a centre scan button: **Today, Library, [Scan], Fuel, Progress**. Live coaching, replay and the set report are a full-screen flow on top of the tabs, so nothing can be tapped by accident mid-set.

First run, four steps: (1) language, with Arabic, French and English; (2) height, weight, age, goal, with the reason shown ("to set loads and food targets"); (3) camera permission asked in context, with a plain statement that video is processed on the phone; (4) a 20 second guided placement: lean the phone, walk back until the floor ring turns solid, do one practice squat. No account is needed before the first coached set.

## 4. The screens

Stack assumed: React, Three.js through React Three Fiber and a spring motion library inside the Android app. Live coaching is a native camera screen that shares the tokens.

**a. Today.** Purpose: say what today's session is in one glance. Top to bottom: greeting and week position, session title, the figure on its turntable with today's muscles lit, a three-line legend, Start session, the exercise list. 3D: the full figure, a real mesh with a key light, rim light, floor shadow and reflection. Muscles warm up one group after another over 900 ms when the screen opens, because the order tells you main movers first.

**b. Scan, recognised, how-to.** Purpose: turn an unknown machine into a first safe set. Top: camera strip with brackets that lock on, match percentage, "Not this one?". A sheet rises with the machine name, the same figure seated on a 3D model of that machine performing the movement in a loop, muscle legend (main, assist), Set up or Common faults, three steps, "Coach me on this". Shared-element transition: the bracketed machine becomes the 3D machine; heat follows the pull so effort and phase are linked.

**c. Live coaching.** Native camera, full bleed. At 3 m: rep count, "of 10", a dashed target line at 90° and a solid line on the user's hip that must meet it, one cue ("Deeper, 12° short") with its grade shape, the rep strip. Nothing here is 3D; the camera is the picture. Only the hip line and the count move. Walking up to the phone pauses the set and raises a sheet: full sentence, joint tags on the frozen frame, load stepper, voice toggle, Resume and End set at 56 to 64 px. A raised open palm held 2 s also pauses.

**d. Rep replay.** Purpose: understand one fault. Bar with rep and score, Side by side or Overlaid, two figures on turntables (you in stone, ideal in glass), scrubber with Down, Bottom, Up phases and a fault marker, two fault rows. 3D: both figures are driven by the recorded joint angles; drag orbits both together; scrubbing drives the pose directly, with no easing, so the hand feels the motion. Overlaid slides the ghost onto your body with a 600 ms camera move.

**e. Set report.** Score dial (84), one sentence verdict, three facts, the rep strip (one bar per rep, height is score, cap shape is grade, ring on the best), what went well, next steps with a Replay link, rest timer and Start set 3. 2D by choice: this is a reading screen. The dial sweeps once and bars rise in rep order.

**f. Mirror mode on a TV.** Purpose: the mirror a phone cannot be. Camera view full screen, the glass ghost of your best rep moving a beat ahead of you, the same count, cue and depth line, a tempo puck on the right to follow down and up. The ghost is 3D rendered over video. No controls: the phone stays the remote.

**g. Fuel.** BMI with its position on a scale and an honest caveat ("BMI cannot tell muscle from fat"), energy today against the target, protein, carbs and fat bars, logged meals, planned meals with Swap, Photo a meal and Type it. Targets come from profile and the week's training. 2D only; bars are bone, not coloured, because food is not graded. It must state it is guidance, not medical advice.

**h. Library.** Search, the figure seen from behind as the filter (tap a body area or its row), a count per area, then about 100 machines, each with a small heat-map thumbnail of the same figure. Tapping a row opens the how-to from screen b. 3D: the filter figure turns to face the chosen area in 600 ms.

## 5. Visual language

**Palette (dark "Lab" theme, with contrast on the panel colour #15191b).**

| Role | Hex | Contrast |
|---|---|---|
| Stage / panel / raised | #0c0f10 / #15191b / #1d2225 | |
| Text primary | #f3efe7 | 15.4:1 |
| Text secondary | #b9b5ac | 8.7:1 |
| Text tertiary | #8f8d87 | 5.3:1 |
| Ideal (steel blue) | #a9c4dd | 9.8:1 |
| On target (mint) | #45d6a8 | 9.6:1 |
| Borderline (amber) | #ffc94a | 11.5:1 |
| Fix (rose) | #ff6f8b | 6.7:1 |
| Muscle ramp, low to high | #5a1f4b, #96285a, #d44a41, #f58236, #ffb648 | rising lightness |

A light "Daylight" theme is in `tokens.css` (all text and grades at 4.5:1 or better). The muscle ramp gets lighter as effort rises, so it survives colour blindness and greyscale. Muscle heat and grade marks never appear on the same body at once.

**Type.** Barlow Semi Condensed (500 to 700) for numerals and headings: narrow, so a 232 px count fits. Readex Pro for text: one family covering Latin and Arabic. Both are SIL Open Font Licence and are embedded in the prototype; no system or web fonts are relied on. Western digits throughout, as used in Tunisia.

**Shape.** Pills for actions, 28 px sheet corners, hairline dividers in place of cards. No gradients on surfaces, no glow, no glass panels. Icons are 1.75 px line drawings; no emoji.

**The figure.** Realistic adult proportions, matte mineral finish, no face detail beyond form, fitted dark shorts. Values: body #6a7178; cloth #202326; key light #fff1de at 2.3; rim light #a9c4dd at 1.9; stage background #0c0f10 with a floor pool #3a4147; goniometer ring #f3efe7 at 24%; ghost #a9c4dd with fresnel edges; muscle glow 0.30. The camera sits at hip height with a long lens (fov about 21°) to avoid toy-like distortion.

## 6. Motion

- Tap 120 ms; standard 240 ms; sheets 380 ms; camera moves 600 ms; muscle heat 900 ms. Ease out (.22, 1, .36, 1) for entrances. Springs: interface 320/30, figure 120/20, count 500/34.
- During a rep nothing animates except the hip line and, at the top, the count. No sheets, no toasts, no layout change. Cues swap, they do not slide.
- Reduced motion: no turntable drift, no heat sweep, cross-fades in place of camera moves; replay still scrubs because the user drives it.

## 7. Sound, voice, haptics

A soft tick at the top of each rep; a lower double tone for a fix. Voice says the cue word only ("Deeper"), never while the user is at the bottom, and ducks music instead of stopping it. Haptics matter only in hand or with a watch: one tap per rep, two for the last. Every channel can be turned off on its own, and all cues work with sound off.

## 8. Accessibility and Arabic

Targets are 56 px minimum, 64 px for primary. Text scales to 200% on reading screens; the live screen is already at its maximum. Every figure has a text description; the replay faults are also listed as text. The full layout mirrors for Arabic, including the rep strip (rep 1 on the right). Gauges, the scrubber and numerals do not mirror. Arabic line height is 1.7. The Arabic copy in the prototype needs a native review.

## 9. Risks and what to test with five users

- **Is the count readable at 3 m in a bright gym?** Phone on the floor, ask the rep number mid-set.
- **Do two lines that must meet explain depth without words?** Ask users what the lines mean before telling them.
- **Is walk-up-to-pause discovered, or does it fire by mistake?** Count false pauses.
- **Does the figure feel premium or uncanny?** Ask for three words; watch for "robot" or "naked".
- **Is one cue per rep enough, or do users feel under-coached?** Compare with the report.
- Also: pose tracking error will sometimes mark a good rep as a fix, so the wording stays "aim for", never "wrong".

Prototype note: the figure is the CC0 MakeHuman base mesh in a small WebGL2 renderer written for the file. The product would load a rigged glTF in React Three Fiber. Camera views are illustrated stand-ins.
