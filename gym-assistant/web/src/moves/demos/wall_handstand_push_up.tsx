import { lerpN, mixV } from '../../machines/demo'
import { DEG } from '../../three/vec'
import { Floor, palmOn, shouldersOver, STRAIGHT, trunkFrom, Wall } from '../body'
import { defineMove } from '../demo'
import { SHOULDER_TO_ANKLE } from '../shared_support'

// Back to the wall, heels sliding on it, the body tight and straight. The head goes down to just
// above the floor in front of the hands (toward the wall), elbows over the wrists and not flared.
const HAND = palmOn(0.27, 0, { turnOut: 8, elbow: [0.6, 0.1, -1] })
const WALL = 0.275
const ANKLE = WALL - 0.135

export const demo = defineMove('wall_handstand_push_up', {
  phases: ['lower', 'press'],
  tempo: { out: 2, hold: 0.25, back: 1.4, rest: 0.5 },
  view: 102,
  elevation: 5,
  bounds: [[-0.6, 0, -0.5], [0.6, 2.2, WALL + 0.08]],
  muscles: { front_delts: 1, triceps: 0.95, upper_traps: 0.8, side_delts: 0.6, abs: 0.45, chest: 0.3, glutes: 0.35 },
  pose: (k) => {
    const s = mixV(shouldersOver(HAND, 3), [0, 0.4, 0.1], k)
    return {
      ...trunkFrom(s, 180 + Math.asin((ANKLE - s[2]) / SHOULDER_TO_ANKLE) / DEG, { girdle: { up: lerpN(0.045, 0.015, k) }, head: lerpN(-16, -6, k) }),
      legs: { ...STRAIGHT, flex: 0 },
      arms: HAND,
    }
  },
  expect: [
    { joint: 'elbow', start: [0, 20], end: [80, 115] },
    { joint: 'hip', start: [-8, 8], end: [-8, 8] },
    { joint: 'knee', start: [0, 12], end: [0, 12] },
    { joint: 'shoulder', start: [150, 180], end: [90, 135] },
  ],
  Machine: () => <><Floor z={-0.42} long={1.4} /><Wall z={WALL} front={-1} width={1.1} height={2.3} /></>,
})
