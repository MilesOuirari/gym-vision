# Authoring an exercise animation

One file per exercise in this folder, registered in `index.ts`. An animation is 5 to 9
keyframes of joint ANGLES; the rig (`src/three/rig.ts`) turns them into a moving body,
keeps bone lengths fixed and puts the body on the floor. You never write positions.

## The 60-second version

```ts
import type { RigPose } from '../../contracts/figure'
import type { AuthoredAnimation } from '../../three/rig'

const depth = (k: number): RigPose => ({          // k: 0 standing … 1 at the bottom
  pelvis: { pitch: 36 * k },                      // hips hinge, body leans forward
  leftHip: { flex: 124 * k, abduct: 5 + 13 * k, rotate: 12 },
  rightHip: { flex: 124 * k, abduct: 5 + 13 * k, rotate: 12 },
  leftKnee: 118 * k, rightKnee: 118 * k,
  leftShoulder: { flex: 6 + 122 * k }, rightShoulder: { flex: 6 + 122 * k },
})

export const squat: AuthoredAnimation = {
  id: 'squat',                 // must equal the exercise id in the catalogue
  durationMs: 3200,            // one full rep
  viewAngle: 55,               // where the camera starts: 0 front, 90 the figure's left side
  prop: 'none',                // equipment to draw (PropKind)
  pin: ['left_foot', 'right_foot'],
  keyframes: [                 // t from 0 to 1; the LAST pose must equal the FIRST
    { t: 0, pose: depth(0) }, { t: 0.2, pose: depth(0.42) }, { t: 0.42, pose: depth(1) },
    { t: 0.52, pose: depth(1) }, { t: 0.78, pose: depth(0.4) }, { t: 1, pose: depth(0) },
  ],
  muscles: { quads: 1, glutes: 0.9, hamstrings: 0.5 },   // main mover = 1
}
```

Write the pose as a function of one number where you can (as above): the first and last
keyframes are then equal by construction and the way down mirrors the way up.

## Angle conventions

Degrees. Space: x = the figure's left, y = up, z = forward. Neutral = standing, arms hanging.
Left and right limbs use the same signs (abduct +20 moves each arm to its own side).

| Field | Positive means | Typical range |
|---|---|---|
| `pelvis.pitch` | whole body leans forward (90 = face down, −90 = lying on the back) | −120…90 |
| `pelvis.roll` / `yaw` | leans / turns to its left | ±45 |
| `spine.pitch` / `roll` / `yaw` | chest relative to pelvis: bend forward, side-bend left, twist left | ±30 |
| `head.pitch` / `yaw` | chin to chest / look left | ±40 |
| `shoulder.flex` | arm raised forward: 0 hanging, 90 forward, 180 overhead; negative = behind | −60…180 |
| `shoulder.abduct` | arm away from the body to its own side: 90 = a T | −10…175 |
| `shoulder.rotate` | twists the upper arm so a bent forearm swings outward | −30…95 |
| `elbow` | 0 straight … 150 fully bent | 0…150 |
| `hip.flex` | thigh raised forward; negative = behind | −30…130 |
| `hip.abduct` | thigh out to its own side | −10…45 |
| `hip.rotate` | knee and foot turned outward | −20…40 |
| `knee` | 0 straight … 150 fully bent (the shin folds back) | 0…150 |
| `ankle` | toes pointed down. Leave it out: feet lie flat by themselves | — |

Order within a limb: flex first, then abduct, then rotate. Two consequences worth knowing:

- `flex: 90, abduct: 30` is "forward and 30° outward" (a wide push-up).
- Past `abduct: 90` (arms overhead out to the side, as in a lat pull-down) flex tilts the arm
  the other way: use a small negative flex to bring the hands forward.

### Worked example: where do the angles of a deadlift start come from?

What matters is the direction of each part in the room, and these add up along the chain:

- Chest lean from vertical = `pelvis.pitch + spine.pitch`. Start: 60 + 5.5 = 65.5°.
- Thigh, forward of straight down = `hip.flex − pelvis.pitch`. With flex 129: 69° forward.
- Shin = thigh direction − `knee`. With knee 81: 69 − 81 = −12°, i.e. the knee is 12° ahead
  of the ankle, as it should be when the bar is over the mid-foot.
- Arms hang straight down when `shoulder.flex` = the chest lean: 65.5.

So `pull(60, 5.5, 129, 81, 65.5)` is "chest at 65°, thighs a bit above horizontal, shins
nearly upright, arms vertical". Check the hand height against the plate radius (0.2 m) in
the preview and adjust the hip and knee until the plates rest on the floor.

## Standing, lying, holding on

Extra fields on `AuthoredAnimation` say how the body meets the world:

| Field | Use |
|---|---|
| `plant: 'both' \| 'left' \| 'right' \| 'none'` | Which foot stays put while the body moves (default both). Lunge: `'left'`. |
| `pin: ['left_foot', 'right_foot', 'left_hand', 'right_hand']` | These stay exactly where the first keyframe puts them; the limb bends to reach (squat and deadlift feet, push-up hands, a boxer's feet). |
| `rest: 'hands' \| 'elbows' \| 'shoulders' \| 'hips'` | The body is tipped about its feet until these touch the floor: push-up, plank, glute bridge. You then only author the arms or hips. |
| `grip` | How the hands hold: `'overhand'` / `'underhand'` on a bar, `'neutral'` (thumbs forward), `'open'` flat palms, `'fist'`, default relaxed. |
| `ground: 'none'` | Do not put the feet on the floor (hanging, jumping). `root.y` then sets the height. |

Seated exercises need nothing special: bend hips and knees to about 90 and a seat is drawn
under the figure when the prop needs one.

## Props

`prop` is one of the `PropKind` values in `src/contracts/figure.ts`. Props place themselves
from the pose: a barbell or cable bar lies between the two hands, dumbbells sit in each hand
along the grip, a mat lies under a floor exercise, the bag hangs in front of a boxer. If a
prop looks wrong, fix the hands, not the prop. A bar needs both hands level and a constant
distance apart: see `lat_pulldown.ts`, which computes the elbow bend from the grip width.

## Muscles

`muscles` maps ids from `MUSCLES` (`src/contracts/body.ts`) to 0…1. Give the main mover 1,
strong assistants 0.6 to 0.9, stabilisers 0.2 to 0.4. Five to nine entries read best. The
player makes them glow harder around the hardest point of the rep by itself.

## Preview and pictures

```sh
npm run dev            # then open http://localhost:5173/#/dev/figure
```

- `#/dev/figure` — every animation, playing.
- `#/dev/figure/<id>` — one animation with play/pause, speed, scrubber, muscles on/off, and
  "Replay demo" (the same movement as a camera would record it, next to the glass ideal).
- `#/dev/figure/muscles` — the muscle map, to see what each id lights up.

For still pictures add query parameters:

```
#/dev/figure/squat?bare=1&t=peak&view=90     side view at the hardest point, no controls
#/dev/figure/squat?bare=1&t=0.2&view=0       front view at 20 % of the rep
```

`t` is 0…1 or `start`, `mid`, `peak`; `view` is the camera angle (0 front, 90 its left,
180 back); `el` the camera height angle; `muscles=0` hides the glow; `fault=left_knee,…`
shows fault rings. Look at the start, the middle and the peak from the side AND the front:
most mistakes only show from one of them.

Then run `npm test`. Every animation in `index.ts` is checked automatically: constant bone
lengths, nothing under the floor, planted feet do not slide, the loop closes, elbows and
knees stay within human range, nothing teleports.

## Common mistakes

- **Last keyframe differs from the first.** The loop jumps. Build both from the same call.
- **Feet sliding on a standing lift.** The hips changed and the feet followed. Add
  `pin: ['left_foot', 'right_foot']`.
- **Arms through the thighs.** `shoulder.abduct` of 6 to 10 clears the body; with a bar,
  check the front view.
- **Leaning without counting it.** Arm and leg angles are relative to the chest and pelvis.
  After adding `pelvis.pitch: 40`, an arm that should still hang down needs `flex: 40`.
- **Elbows bending sideways.** The elbow closes toward the front of the upper arm; turn that
  front with `shoulder.rotate`, not with a negative elbow.
- **Knees caving in a squat.** Add `hip.abduct` as the hips flex and keep `hip.rotate` constant.
- **Keyframes too far apart on a fast change.** The curve between keyframes is smooth, not
  straight; add a keyframe where the movement changes character (maximum 9).
- **Hands leaving the floor in a floor exercise.** Use `rest` plus `pin` for the hands
  instead of chasing the right `pelvis.pitch` by hand.
- **Muscle ids that do not exist.** They are type-checked, and the test rejects a set
  without a main mover at 1.
