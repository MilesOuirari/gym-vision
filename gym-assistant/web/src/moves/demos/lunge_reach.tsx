import { type DemoPose, STANDING_HIP, type V3 } from '../../machines/demo'
import { DEG } from '../../three/vec'
import { Floor, mirrorLeg } from '../body'
import { defineMove } from '../demo'
import { armAlong, curve, type Key, MAT, mirrored, sole } from '../shared_cardio'

// A long step into a deep lunge: front shin upright, back knee just above the floor, bottom firm so
// that the front of the back hip opens. The arm on the side of the back leg reaches up and a little
// over, the chest turns toward the front leg. Step back, change sides.
const SIDE = 3 // seconds for one side
const BACK = -0.5 // where the balls of the feet stand, and the back one stays
const HIP = 0.1 // the hips in the lunge
const FRONT = 0.595
/** The same going in and coming out: seconds before and after the deepest moment. */
const track = (keys: readonly Key[]) => {
  const f = curve(SIDE, [...keys.slice(1).reverse().map(([a, v]): Key => [-a, v]), ...keys.slice(0, -1)])
  return (s: number): number => f(s)
}
const hipY = track([[0, 0.487], [0.42, 0.487], [0.68, 0.53], [0.88, 0.67], [1.18, 0.87], [1.5, STANDING_HIP + MAT - 0.012]])
const hipZ = track([[0, HIP], [0.42, HIP], [0.68, HIP - 0.035], [0.88, HIP - 0.15], [1.18, HIP - 0.45], [1.5, BACK - 0.105]])
const heelBack = track([[0, 62], [0.42, 62], [0.68, 58], [0.88, 46], [1.2, 14], [1.38, 0], [1.5, 0]])
const footZ = track([[0, FRONT], [0.82, FRONT], [1.42, BACK], [1.5, BACK]])
const footY = track([[0, 0], [0.82, 0], [1.1, 0.09], [1.42, 0], [1.5, 0]])
const heelFront = track([[0, 0], [0.82, 0], [1.05, 4], [1.36, 22], [1.5, 0]])
const reach = track([[0, 1], [0.4, 1], [1.15, 0], [1.5, 0]])

/** With the left leg in front; `s` seconds from the deepest moment. */
function left(s: number): DemoPose {
  const r = reach(s)
  const trunk: DemoPose = {
    hips: [0, hipY(s), hipZ(s)],
    pelvis: { pitch: 3 * (1 - r) },
    spine: { pitch: -3 * r, yaw: 26 * r, roll: 15 * r },
    girdle: { left: {}, right: { up: 0.045 * r } },
    head: { pitch: -8 * r, yaw: -8 * r },
  }
  const g = (6 + 166 * r) * DEG
  const up: V3 = [-0.22 + 0.44 * r, -Math.cos(g), Math.sin(g) * 0.95 + 0.02]
  return {
    ...trunk,
    legs: { left: sole(0.11, footY(s), footZ(s), heelFront(s), { out: 5, knee: [0.1, 0.2, 1] }), right: mirrorLeg(sole(0.11, 0, BACK, heelBack(s), { out: 4, knee: [0.06, -0.35, 1] })) },
    arms: {
      left: armAlong(trunk, 'left', [0.22 - 0.03 * r, -0.995, 0.12 - 0.16 * r], 14, [-0.5, 0, 1], { palm: [-1, 0, 0], curl: 'open' }),
      right: armAlong(trunk, 'right', up, 14 - 5 * r, [0.5, 0.6 * r, 1 - r], { palm: [1, 0, 0], curl: 'open' }),
    },
  }
}

export const demo = defineMove('lunge_reach', {
  phases: ['reach'],
  cycle: 2 * SIDE,
  view: 50,
  bounds: [[-0.6, 0, -0.85], [0.6, 2.1, 0.85]],
  muscles: { hip_flexors: 0.95, obliques: 0.75, quads: 0.6, glutes: 0.55, lats: 0.35, adductors: 0.3 },
  // the left leg is in front at the start, the right one half way
  pose: (_, t) => {
    const s = t * 2 * SIDE
    return s < SIDE / 2 ? left(s) : s < 1.5 * SIDE ? mirrored(left(s - SIDE)) : left(s - 2 * SIDE)
  },
  expect: [
    { joint: 'knee', side: 'left', start: [80, 108], end: [55, 100] },
    { joint: 'knee', side: 'right', start: [55, 100], end: [80, 108] },
    { joint: 'hip', side: 'right', start: [-32, -12], end: [75, 110] },
    { joint: 'shoulder', side: 'right', start: [145, 180], end: [0, 35] },
    { joint: 'twist', start: [12, 45], end: [-45, -12] },
  ],
  path: false,
  Machine: () => <Floor long={1.8} wide={0.8} />,
})
