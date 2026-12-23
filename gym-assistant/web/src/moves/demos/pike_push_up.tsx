import { lerpN, mixV } from '../../machines/demo'
import { Floor, palmOn, shouldersOver } from '../body'
import { defineMove } from '../demo'
import { pike } from '../shared_support'

// Hips stay high over nearly straight legs. The head goes forward and down to a point in front of
// the hands, so that head and hands make a triangle; elbows point back, not out to the sides.
const HAND = palmOn(0.25, 0, { turnOut: 6, elbow: [0.55, 0.2, -1] })
const TOP = shouldersOver(HAND, -14)

export const demo = defineMove('pike_push_up', {
  phases: ['lower', 'press'],
  tempo: { out: 1.8, hold: 0.25, back: 1.2, rest: 0.4 },
  view: 72,
  elevation: 8,
  bounds: [[-0.5, 0, -1.05], [0.5, 1.12, 0.5]],
  muscles: { front_delts: 1, triceps: 0.85, upper_traps: 0.7, side_delts: 0.5, chest: 0.35, abs: 0.3 },
  pose: (k) => ({
    ...pike(mixV(TOP, [0, 0.385, 0.055], k), { z: -0.76, heel: 42 }, { girdle: { up: lerpN(0.035, 0.015, k) }, head: lerpN(4, -4, k) }),
    arms: HAND,
  }),
  expect: [
    { joint: 'elbow', start: [0, 20], end: [80, 115] },
    { joint: 'trunk', start: [125, 155], end: [135, 165] },
    { joint: 'hip', start: [90, 125], end: [80, 118] },
    { joint: 'knee', start: [0, 25], end: [0, 25] },
  ],
  Machine: () => <Floor z={-0.25} />,
})
