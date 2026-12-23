import { lerpN } from '../../machines/demo'
import { Floor } from '../body'
import { defineMove } from '../demo'

// Face down: lift chest, arms and straight legs a little way together, seat squeezed. The neck
// stays long, eyes on the floor; the belly and hips are what stays down.
export const demo = defineMove('superman', {
  phases: ['raise', 'lower'],
  tempo: { out: 1.3, hold: 0.9, back: 1.6, rest: 0.45 },
  view: 80,
  elevation: 12,
  bounds: [[-0.45, 0, -1.05], [0.45, 0.6, 1.2]],
  muscles: { lower_back: 1, glutes: 0.85, hamstrings: 0.45, rear_delts: 0.3, mid_back: 0.35 },
  pose: (k) => ({
    hips: [0, 0.135, 0],
    pelvis: { pitch: 90 },
    spine: { pitch: lerpN(-5, -23, k) },
    head: { pitch: lerpN(-22, -14, k) },
    arms: { flex: lerpN(171, 178, k), abduct: lerpN(10, 14, k), bend: 6, palm: [0, -1, 0], axis: [1, 0, 0], curl: 'open' },
    legs: { flex: lerpN(0, -17, k), abduct: 2, bend: 3, ankle: 65 },
  }),
  expect: [
    { joint: 'spine', start: [-8, 2], end: [-32, -14] },
    { joint: 'hip', start: [-4, 6], end: [-28, -10] },
    { joint: 'knee', start: [0, 10], end: [0, 10] },
    { joint: 'shoulder', start: [160, 180], end: [160, 180] },
  ],
  Machine: () => <Floor />,
})
