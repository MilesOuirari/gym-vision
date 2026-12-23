import { lerpN, mixV } from '../../machines/demo'
import { Chair, Floor, palmOn, shouldersOver } from '../body'
import { defineMove } from '../demo'
import { pike } from '../shared_support'

// Toes on a chair, hips straight above the shoulders: the trunk is nearly upside down and most of
// the weight is on the hands. The head goes down in front of the hands, the hips stay high.
const HAND = palmOn(0.25, 0, { turnOut: 6, elbow: [0.55, 0.2, -1] })
const SEAT = 0.45
const EDGE = -0.745

export const demo = defineMove('elevated_pike_push_up', {
  phases: ['lower', 'press'],
  tempo: { out: 1.9, hold: 0.25, back: 1.3, rest: 0.4 },
  view: 72,
  elevation: 8,
  bounds: [[-0.5, 0, -1.25], [0.5, 1.25, 0.42]],
  muscles: { front_delts: 1, triceps: 0.9, upper_traps: 0.75, side_delts: 0.55, chest: 0.3, abs: 0.35 },
  pose: (k) => ({
    ...pike(mixV(shouldersOver(HAND, -4), [0, 0.395, 0.08], k), { y: SEAT, z: EDGE - 0.07, heel: 52 }, { girdle: { up: lerpN(0.04, 0.015, k) }, head: lerpN(-6, -8, k) }),
    arms: HAND,
  }),
  expect: [
    { joint: 'elbow', start: [0, 20], end: [80, 115] },
    { joint: 'trunk', start: [150, 180], end: [150, 180] },
    { joint: 'hip', start: [95, 130], end: [95, 130] },
    { joint: 'knee', start: [0, 25], end: [0, 25] },
  ],
  Machine: () => <><Floor z={0.02} long={1.2} /><Chair z={EDGE} /></>,
})
