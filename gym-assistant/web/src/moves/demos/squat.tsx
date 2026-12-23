import { lerpN, STANDING_HIP } from '../../machines/demo'
import { feetOn } from '../../machines/shared/body'
import { Floor } from '../body'
import { defineMove } from '../demo'

// Hips go back and down between the heels, knees follow the toes, the back keeps its shape; the
// arms come forward to balance.
export const demo = defineMove('squat', {
  phases: ['lower', 'stand'],
  tempo: { out: 1.8, hold: 0.3, back: 1.2, rest: 0.4 },
  view: 52,
  bounds: [[-0.5, 0, -0.55], [0.5, 1.82, 0.75]],
  muscles: { quads: 1, glutes: 0.9, hamstrings: 0.4, adductors: 0.5, lower_back: 0.35, abs: 0.3, calves: 0.3 },
  pose: (k) => ({
    hips: [0, lerpN(STANDING_HIP - 0.012, 0.44, k), lerpN(-0.02, -0.235, k)],
    pelvis: { pitch: lerpN(2, 36, k) },
    head: { pitch: lerpN(0, -20, k) },
    legs: { ...feetOn(0.17, 0, 16), knee: [0.42, 0.25, 1] },
    arms: { flex: lerpN(8, 112, k), abduct: lerpN(6, 4, k), bend: lerpN(12, 8, k), axis: [0, 1, 0], palm: [-1, 0, 0] },
  }),
  expect: [
    { joint: 'knee', start: [0, 18], end: [100, 135] },
    { joint: 'hip', start: [0, 18], end: [100, 135] },
    { joint: 'trunk', start: [-4, 12], end: [25, 50] },
  ],
  path: false,
  Machine: () => <Floor z={0} long={1.3} wide={0.9} />,
})
