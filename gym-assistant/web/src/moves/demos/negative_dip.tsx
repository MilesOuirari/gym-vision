import { demos } from '../../machines/demos/dip_bars'
import { dip } from '../../machines/shared/cables'
import { defineMove } from '../demo'

// Only the way down is trained: as slowly as possible to level upper arms, leaning a little
// forward. The way up is a step back to the start, so it is short.
export const demo = defineMove('negative_dip', {
  phases: ['lower', 'step'],
  tempo: { out: 3.5, hold: 0.3, back: 1, rest: 0.6 },
  view: 58,
  bounds: [[-0.55, 0, -0.75], [0.55, 2.2, 0.65]],
  muscles: { chest: 1, triceps: 0.9, front_delts: 0.75, abs: 0.25, mid_back: 0.2 },
  pose: (k) => dip(1.16, 0.275, 0, k),
  expect: [
    { joint: 'elbow', start: [0, 25], end: [80, 112] },
    { joint: 'shoulder', start: [0, 25], end: [50, 85] },
    { joint: 'blades_up', start: [-3, 0], end: [1, 3] },
    { joint: 'trunk', start: [0, 15], end: [15, 38] },
  ],
  Machine: demos[0].Machine,
})
