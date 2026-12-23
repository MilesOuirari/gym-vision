import { BODY, type DemoPose, jointsOf, type V3 } from '../../machines/demo'
import { add, addScaled, apply, DEG, length, rotX, sub } from '../../three/vec'
import { breath, Floor, palmOn, shouldersOver, trunkFrom } from '../body'
import { defineMove } from '../demo'

// A crouch carried by the hands: elbows bent into a shelf, the inside of each knee resting on the
// back of the upper arm just above the elbow, hips high, feet together off the floor. Fingers
// spread; the weight sits over the middle of the hands. The eyes look at the floor ahead.
const HAND = palmOn(0.24, 0, { turnOut: 14, elbow: [0.22, 0.2, -1] })
const ROUND = { up: 0, back: -0.02 }
const SPINE = 22

function pose(sway: number): DemoPose {
  const flat = shouldersOver(HAND, 0)
  const shoulders: V3 = [0, 0.495, flat[2] + 0.225 + 0.002 * sway]
  const body = (pitch: number): DemoPose => ({ ...trunkFrom(shoulders, pitch, { spine: SPINE, girdle: ROUND, head: -46 }), arms: HAND })
  // where the knee joint sits when the knee rests on the arm: on its back and outer side, above the elbow
  const j = jointsOf(body(100))
  const s = j.left_shoulder as V3, e = j.left_elbow as V3
  const knee = add(addScaled(s, sub(e, s), 0.9), [0.028, 0.052, -0.044])
  // the hips are as high as the thigh is long
  let lo = 80, hi = 140
  for (let i = 0; i < 24; i++) {
    const pitch = (lo + hi) / 2
    const hip = add(body(pitch).hips, [BODY.hipHalf, 0, 0])
    if (length(sub(knee, hip)) < BODY.thigh) lo = pitch; else hi = pitch
  }
  const p = body(lo)
  const d = apply(rotX(-lo), sub(knee, add(p.hips, [BODY.hipHalf, 0, 0])))
  const n = length(d)
  return { ...p, legs: { flex: Math.atan2(d[2], -d[1]) / DEG, abduct: Math.asin(d[0] / n) / DEG, rotate: 21, bend: 128, ankle: 40 } }
}

export const demo = defineMove('frog_stand', {
  phases: ['hold'],
  cycle: 5,
  view: 58,
  elevation: 9,
  bounds: [[-0.5, 0, -0.65], [0.5, 0.95, 0.7]],
  muscles: { front_delts: 1, forearms: 0.75, abs: 0.7, triceps: 0.6, chest: 0.45, hip_flexors: 0.35, adductors: 0.3 },
  pose: (_, t) => pose(breath(t)),
  expect: [
    { joint: 'elbow', start: [45, 85], end: [45, 85] },
    { joint: 'hip', start: [105, 145], end: [105, 145] },
    { joint: 'knee', start: [110, 145], end: [110, 145] },
    { joint: 'trunk', start: [95, 130], end: [95, 130] },
  ],
  Machine: () => <Floor z={-0.05} long={1.4} />,
})
