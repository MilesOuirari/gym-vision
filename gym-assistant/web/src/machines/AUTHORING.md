# Machine demonstrations

One file per piece of equipment: `demos/<equipment id>.tsx`, exporting `demos` (the most typical
movement first; two or three only when the equipment is genuinely for different movements, such
as a combined leg extension / leg curl or a functional trainer).

The bar for quality: someone who has never seen the machine recognises it in the gym afterwards,
and a coach watching the figure has nothing to correct. Read these examples first; between them
they show everything:

| file | shows |
|---|---|
| `leg_extension.tsx` | roller on a pivoting lever, limbs by joint angle, weight stack |
| `seated_chest_press_machine.tsx` | hands on arms that swing about a pivot |
| `leg_press_45.tsx` | feet on a plate that slides on rails, plates on pegs |
| `olympic_flat_bench.tsx` | free barbell, bench |
| `upright_bike.tsx` | continuous cycle, left and right half a turn apart, tilting pedals |

`demo.ts` = the pose and the solver, `kit.tsx` = parts, `shared/body.ts` = placing seats and back
pads, `shared/gear.tsx` = bench, cable column, rack, bars and dumbbells in the hands.

## How to work out a demonstration

1. Read the entry in `src/data/equipment.json`: `looksLike` (what to build), `setup` (where seat,
   pads, feet and hands go), `formCues` and `commonMistakes` (the movement), `primaryMuscles`.
2. Write `expect` FIRST, from how the exercise is taught: which joints move, from what angle to
   what angle, and which must stay still (give those the same range at start and end). Never loosen
   it to fit a bad pose; correct the pose. Ranges are at most 45° wide, 20–30° is better.
3. Place the body: `hips`, `pelvis.pitch` (− leans back, −90 lies on the back, +90 face down).
4. Place the machine around it with `CONTACT` distances (seat, back pad, rollers), pivots in line
   with the joint they load.
5. Let the machine lead: write the handle or plate as a function of `k` along its TRUE path
   (`turned()` for a lever, a straight line for a sled, bar path for a barbell) and give the same
   function to `hand` / `foot` in the pose and to `<Swing>`, `<Shift>` or `<Carry>` in the machine.

## Conventions

- Metres; x to the figure's LEFT, y up, floor y = 0, z forward. Centre everything on x = 0, z ≈ 0.
- `k` 0 = start, 1 = turning point. The working half comes first (`phases: ['pull','return']`),
  except lifts that begin with lowering (squat, bench press, leg press: `['lower','press']`).
- `turned()` / `<Swing angle>`: right-handed degrees. About +x: up→forward→down. To push a hanging
  lever's lower end forward (+z) the angle is negative.
- Arms and legs are written for the LEFT; the right is mirrored. For one-sided or alternating
  movements give `{ left, right }`, the right in real coordinates (negative x).
- `hand` = centre of the handle; `axis` = the line the handle runs along; `palm` = where the palm
  faces ([0,0,1] pushing forward, [0,-1,0.2] an overhand
  row (a palm that points exactly along the forearm leaves the hand's turn undecided), [0,-1,0]
  resting on or pushing down, [0,1,0] curling or holding from below, [-1,0,0] facing each other).
  `elbow` = where the elbow points from the shoulder. The thumb side of an overhand grip takes care
  of itself.
- `girdle: { up, back }` moves the shoulder blades (metres). Rows: reach forward at the start
  (back −0.02), squeeze at the end (0.03). Pulldowns and pull-ups: up 0.03 at the arms-long start,
  −0.015 and back 0.02 at the end. Shrugs: up 0 to 0.06. Presses: keep them still, back 0.01.
  Check with `blades_up` / `blades_back` in `expect` (centimetres).
- `flex` (degrees, + toward the palm) bends the wrist and `close` (0 open … 1 closed) moves the fingers,
  for wrist curls and grippers; both optional, on a held hand.
- `heel: 'free'` lets the heel come up when the shin leans further than an ankle bends (deep lunge,
  stairs, sled); `heel: 20` lifts it that many degrees. The ball and toes stay flat on the surface.
- `foot` = the point of the surface under the sole; `up` = out of that surface; `forward` = heel to toe.
- Sitting: feet flat, knees about 90°. Standing: hips at `STANDING_HIP` (minus ~0.01 for soft knees);
  arm fully straight ≈ 0.64 m from shoulder joint to the centre of the grip, leg fully straight
  ≈ 0.94 m from hip joint to the sole. Stay a little short of both: joints never lock.
- Cyclic demos (`cycle: seconds`): `pose(k, t)` must return to exactly the same place at t = 1.
  Use sines or full turns; nothing may jump.
- Isometric work (plank, wall sit): use `cycle: 4` with a tiny breathing motion and equal ranges in `expect`.

## Building the machine

- Real proportions: seat 0.42–0.5 m high, tubes 6–8 cm, plates r 0.2–0.225, stack 1.5–2.1 m tall.
- Finishes have meaning: `frame` structure, `accent` the arm or carriage that moves, `steel` rods,
  `pad` upholstery, `touch` what hands or feet hold, `iron` weights. Do not colour things otherwise.
- Everything is connected to something: no floating pads, handles or pulleys. Every machine stands
  on the floor. Cables run pulley to pulley and end at the thing they pull.
- Give it the parts that make it recognisable (looksLike), not every bolt: 25–60 parts is right.
  Rounded and bent parts (`Bent`, `Cushion`, `Roller`) instead of bare boxes wherever the real one
  is curved. It must not look like toy blocks.
- Keep the machine from hiding the working joints from the starting `view`; put stacks behind or
  on the figure's right (−x) side.
- One-sided exercise: set `works: 'left'` (or `'right'`) so that only the working side lights up.
- `bounds` just encloses body and machine through the whole rep; the framing uses it.
- `Machine` is a component without props. For anything the ready-made movers cannot do, use
  `useDrive`, or `<Carry at={(k,t,s) => …}>` where `s.joints` is the solved body (null on the
  first call: give a fallback).

## Checking (all of it, for every demo)

    npx tsc --noEmit
    npx vitest run src/machines/demos.test.ts -t "<equipment id>"
    node scripts/shoot-machines.mjs --jobs 1 --out <your folder> <equipment id>[:<demo number>] …

(the preview server is already running on port 5180). The script prints MISS (limb cannot reach),
CLIP (body inside a part) and GAP (a pad nothing touches: fine for a pad the movement really does
not use, otherwise wrong), and writes a contact sheet: three moments from two sides. **Open the
sheet and look**: is it that machine? Does the figure sit, stand or lie on it properly, hands
closed around the handles, feet on the plates, wrists and elbows natural, back in the right
shape? Does the right part move the right way? If anything looks off, fix it; numbers passing is not enough.
