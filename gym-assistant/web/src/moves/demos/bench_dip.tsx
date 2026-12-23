import { lerpN, type HandOn } from '../../machines/demo'
import { feetOn } from '../../machines/shared/body'
import { Chair, Floor, trunkFrom } from '../body'
import { defineMove } from '../demo'

// Hands on the front edge of the chair, feet flat, knees bent. The back stays close to the seat and
// the elbows go straight back, to a right angle and no deeper; shoulders stay down.
const SEAT = 0.45
const HAND: HandOn = { hand: [0.185, SEAT, 0], axis: [1, 0, 0], palm: [0, -1, 0], flat: [0, 0, 1], elbow: [0.08, 0.1, -1], curl: 'open' }

export const demo = defineMove('bench_dip', {
  phases: ['lower', 'press'],
  tempo: { out: 1.7, hold: 0.25, back: 1.2, rest: 0.4 },
  view: 66,
  elevation: 9,
  bounds: [[-0.4, 0, -0.55], [0.4, 1.42, 0.85]],
  muscles: { triceps: 1, chest: 0.7, front_delts: 0.7, abs: 0.2 },
  pose: (k) => ({
    ...trunkFrom([0, lerpN(1.01, 0.79, k), lerpN(0.07, 0.105, k)], lerpN(-6, -1, k), { girdle: { up: lerpN(-0.02, 0, k), back: 0.015 }, head: lerpN(4, 0, k) }),
    legs: { ...feetOn(0.13, 0.63, 6, 0.012), knee: [0.1, 1, 0.6] },
    arms: HAND,
  }),
  expect: [
    { joint: 'elbow', start: [0, 22], end: [75, 100] },
    { joint: 'trunk', start: [-12, 8], end: [-10, 12] },
    { joint: 'shoulder', start: [5, 35], end: [55, 85] },
    { joint: 'knee', start: [55, 90], end: [80, 115] },
  ],
  Machine: () => <><Floor z={0.5} long={1.1} /><Chair z={0.015} wide={0.5} /></>,
})
