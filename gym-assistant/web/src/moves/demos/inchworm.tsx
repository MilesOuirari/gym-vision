import { type ArmFree, BODY, type DemoPose, STANDING_HIP, type V3 } from '../../machines/demo'
import { DEG } from '../../three/vec'
import { Floor } from '../body'
import { defineMove } from '../demo'
import { ankleFrom, curve, handsTo, type HandWay, type Key, MAT, mixed, PALM_AHEAD, PLANK_SHOULDER, plankOn, smooth, sole } from '../shared_cardio'

// From standing fold down, walk the hands out into a plank, and walk them back. The feet never
// leave their place, the legs stay nearly straight; the hips are the high point all the way. Each
// hand carries without moving while the other one steps.
const T = 6
const FEET = -0.62
const HAND_X = 0.21
const flatOut = plankOn([0, PLANK_SHOULDER, 0], { sag: 3, bend: 7 })
/** The middle of the palms: near the feet, and in the plank. */
const NEAR = FEET + 0.33
const FAR = FEET - flatOut.ball + PALM_AHEAD - 0.01

// Everything is the same on the way out and on the way back: seconds from the middle of the plank.
const OUT = 0.2, DOWN = 2.05, STAND = 2.9
const track = (keys: readonly Key[]) => curve(T, [...keys.slice(1).reverse().map(([a, v]): Key => [-a, v]), ...keys.slice(0, -1)])
/** How far the hands have walked, 0 … 1. */
const walked = (a: number): number => Math.min(1, Math.max(0, (DOWN - a) / (DOWN - OUT)))
const ARM = 0.5555, WRIST = PALM_AHEAD - 0.01
/** Shoulders to ankles in the plank and with the hands near the feet. */
const LONG = Math.hypot(PLANK_SHOULDER - ankleFrom(MAT + 0.02, 0, 66)[0], FAR - WRIST - ankleFrom(MAT + 0.02, FEET, 66)[1])
const SHORT = Math.hypot(0.58 - ankleFrom(MAT + 0.02, 0, 0)[0], NEAR - WRIST - 0.1 - ankleFrom(MAT + 0.02, FEET, 0)[1])
const SOFT = 0.07
/** The body's own way: 1 with the hands near the feet … 0 in the plank, starting and ending softly. */
const body = track([[0, 0], [OUT - 0.12, 0], [OUT + 0.25, 0.1], [DOWN - 0.25, 0.9], [DOWN + 0.1, 1], [3, 1]])
const STEPS = 8
/** Where a hand is after the walk `w`: it takes every second step; the first and last are half ones. */
function handAt(w: number, first: 0 | 1): { z: number; y: number } {
  const span = (FAR - NEAR) / (STEPS - 1)
  let z = NEAR, y = 0
  for (let i = first; i < STEPS; i += 2) {
    const u = w * STEPS - i
    const go = span * (i === 0 || i === STEPS - 1 ? 1 : 2)
    if (u >= 1) z += go
    else if (u > 0) { z += go * smooth(u); y = 0.05 * Math.sin(Math.PI * u) ** 2 }
  }
  return { z, y }
}
const heel = track([[0, 66], [OUT, 66], [0.65, 50], [1.05, 16], [1.35, 0], [3, 0]])
const knee = track([[0, 7], [OUT, 7], [1.2, 13], [DOWN, 20], [2.4, 16], [STAND, 11], [3, 11]])
const round = track([[0, 0], [OUT, 0], [1.2, 5], [DOWN, 22], [2.45, 16], [STAND, 0], [3, 0]])
const rise = track([[0, 0], [DOWN - 0.03, 0], [STAND, 1], [3, 1]])
const on = track([[0, 1], [DOWN, 1], [2.45, 0], [3, 0]])

function pose(_: number, t: number): DemoPose {
  const a = t * T - T / 2, away = Math.abs(a)
  const w = walked(away)
  const l = handAt(w, 0), r = handAt(w, 1)
  // The feet stay, so how far the shoulders are from the ankles says how high the hips are. The last
  // stretch goes gently: near a straight line a little way of the hands lets the hips down a lot.
  const rest = body(a)
  const d = LONG + ((SHORT - LONG) * (rest * rest * (1 + SOFT))) / (rest + SOFT)
  const [ay, az] = ankleFrom(MAT + 0.02, FEET, heel(a))
  const S: [number, number, number] = [0, 0.57, 0]
  // the shoulders are as high as the arm allows that is further away
  for (let i = 0; i < 4; i++) {
    S[2] = az + Math.sqrt(d * d - (S[1] - ay) ** 2)
    const off = Math.hypot(S[2] - (l.z - WRIST), S[2] - (r.z - WRIST), 0.02) / Math.SQRT2
    const far = Math.max(off, (Math.abs(S[2] - (l.z - WRIST)) ** 6 + Math.abs(S[2] - (r.z - WRIST)) ** 6) ** (1 / 6))
    S[1] = 0.037 + Math.sqrt(ARM * ARM - far * far)
  }
  const b = knee(a) * DEG, s = round(a) * DEG
  const leg = Math.sqrt(BODY.thigh ** 2 + BODY.shin ** 2 + 2 * BODY.thigh * BODY.shin * Math.cos(b))
  const [h, f] = BODY.spineHigh
  const up = BODY.spineLow + h * Math.cos(s) - f * Math.sin(s), fore = h * Math.sin(s) + f * Math.cos(s)
  const back = Math.hypot(up, fore)
  const dy = S[1] - ay, dz = S[2] - az
  const toHip = Math.atan2(dz, dy) - Math.acos((leg * leg + d * d - back * back) / (2 * leg * d))
  const hipY = ay + leg * Math.cos(toHip), hipZ = az + leg * Math.sin(toHip)
  const down = Math.atan2(S[2] - hipZ, S[1] - hipY) - Math.atan2(fore, up)
  // and from there up to standing, the hips staying on their circle about the ankles
  const k = rise(a)
  const long = leg + (STANDING_HIP - BODY.ankleHeight - 0.005 - leg) * k, at = toHip + (0.035 - toHip) * k
  const pitch = (down / DEG) * (1 - k) + 2 * k, spine = round(a)
  const trunk: DemoPose = {
    hips: [0.012 * (l.y - r.y) / -0.05, ay + long * Math.cos(at), az + long * Math.sin(at)],
    pelvis: { pitch }, spine: { pitch: spine },
    head: { pitch: w > 0 ? -12 * smooth(w * 1.3) : 0 },
  }
  const way = (sx: 1 | -1, p: { z: number; y: number }): HandWay => {
    const free: ArmFree & { palm: V3 } = { flex: 2 + (pitch + spine) * 0.97, abduct: 5, bend: 14, palm: mixed([-0.3 * sx, 0, -1], [-sx, 0, -0.2], k) }
    return { free, plant: { at: [sx * HAND_X, 0.012 + p.y, p.z], fingers: [0.08 * sx, 0, 1], elbow: [0.5 * sx, 0.15, -1] }, on: on(a) }
  }
  return { ...trunk, arms: handsTo(trunk, way(1, l), way(-1, r)), legs: sole(0.1, 0, FEET, heel(a), { out: 5, knee: [0.12, -0.6, 1] }) }
}

export const demo = defineMove('inchworm', {
  phases: ['walk'],
  cycle: T,
  view: 72,
  elevation: 11,
  bounds: [[-0.45, 0, -0.95], [0.45, 1.8, 1.15]],
  muscles: { hamstrings: 0.9, abs: 0.85, front_delts: 0.75, glutes: 0.4, triceps: 0.4, lower_back: 0.4, chest: 0.3 },
  pose,
  // standing at the start, in the plank half way
  expect: [
    { joint: 'trunk', start: [-2, 10], end: [62, 85] },
    { joint: 'hip', start: [-2, 18], end: [-8, 15] },
    { joint: 'knee', start: [0, 25], end: [0, 25] },
    { joint: 'elbow', start: [5, 30], end: [0, 25] },
  ],
  path: false,
  Machine: () => <Floor z={0.05} long={2.1} />,
})
