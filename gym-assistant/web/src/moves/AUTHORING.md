# Movement demonstrations

One file per movement: `demos/<movement id>.tsx`, exporting `demo = defineMove('<id>', { … })`.
The ids, muscles and whether a movement is held, repeated, timed or one-sided are in `list.ts`;
the demonstration has to agree with it. No words here: names and instructions are in `words/`.

The bar for quality: a calisthenics coach watching the figure has nothing to correct, and someone
who has never seen the movement can copy it.

The format (pose, `expect`, bounds, muscles, `Machine`) and its conventions are those of
`src/machines/AUTHORING.md`: read it. Read `src/machines/demo.ts` for the types and these
examples, which between them show everything special about bodyweight:

| file | shows |
|---|---|
| `push_up.tsx` | body as one line on the toes, flat hands bearing weight |
| `tuck_planche.tsx` | only the hands on the floor; a hold |
| `front_lever.tsx` | hanging from the bar with straight arms |
| `squat.tsx` | feet planted, free arms |
| `jumping_jack.tsx` | a fast cycle with time in the air |
| `../machines/demos/pull_up_bar.tsx`, `dip_bars.tsx`, `ab_wheel.tsx`, `exercise_mat.tsx`, `treadmill.tsx` | bent-arm hanging, dips, kneeling, lying, running |

`body.tsx` places bodies that have no machine: `palmOn` (flat hand), `shouldersOver` /
`shouldersFrom` (straight arms on the floor / on a bar), `trunkFrom` (hips for a shoulder place and
trunk pitch), `plankLine` (straight body on the toes), `kneeOn` / `hipsOverKnee`, leg shapes
(`TUCK`, `OPEN_TUCK`, `STRADDLE`, `STRAIGHT`), `breath`, `flight`, and what stands around
(`Floor`, `HighBar`, `Chair`, `Wall`). In `src/machines/shared/`: `pullUp`, `dip`, `feetOn`,
`strider`, `swingArm`, `legsApart`, `armsApart`, `counterTurn` and more. Look before you write your own.

## Rules

- **Start from what is fixed** (hands on the floor or bar, feet on the floor) and move the body
  about it. Hands and feet that bear weight never slide.
- **A repetition** uses `tempo` (slow and controlled; explosive ones fast on the way up). `phases`
  names the working half first, or `['lower', 'press' | 'stand' | 'pull']` when it starts with lowering.
- **A hold** uses `cycle: 5`, `phases: ['hold']` and only `breath(t)` of movement, showing the
  finished position. **Timed** moving work (cardio, warm-up) uses `cycle` with the seconds of one full
  round (both sides), at a pace people really keep; `pose(k, t)` returns exactly to its start at t = 1.
- **One-sided** movements (`sides: true` in the list) show the LEFT side working and say `works: 'left'`.
- Write `expect` first, from how the movement is taught. Ranges at most 45° wide. Never loosen it to
  fit a bad pose.
- Joints never lock and never bend past what a trained person can do (the test knows the limits).
- Face and neck in line with the spine unless the movement asks otherwise; look at the floor a little
  ahead in push-ups and planches.
- Muscles: every one of the list's `main` at 0.7 or more (first one 0.9–1), helpers 0.2–0.6.
- `Machine` is the mat (`Floor`) or the bar, chair, wall, band … it needs, in real sizes. At home
  things look like home: a chair, a table, a backpack. Nothing decorative.
- `view`: from where the shape reads best, usually the side or three-quarter (55–80). Behind-the-body
  work from behind (140–160). `bounds` encloses body and things through the whole movement; for work
  at a high bar add a `frame` that leaves the empty floor out.
- Short files: a two- or three-line comment on what matters in the movement, then the pose.

## Checking (all of it, for every movement)

    npx tsc --noEmit
    npx vitest run src/moves/demos.test.ts -t "<movement id>"
    node scripts/shoot-machines.mjs --jobs 1 --out <your folder> m.<movement id> [m.<another> …]

The lab server already runs on port 5180: do not start or stop it. The script prints MISS (limb
cannot reach), CLIP (body inside a part, or under the "floor"), GAP and HAND, and writes a contact
sheet: three moments from two sides. **Open every sheet and look at it** the way a coach would: is it
that movement? Is the line of the body right? Elbows, wrists, shoulder blades, knees over toes? Is
anything inside the body, twisted, floating or off balance (the centre of mass must be over what
carries it)? If anything looks off, fix it and look again. Numbers passing is not enough.
