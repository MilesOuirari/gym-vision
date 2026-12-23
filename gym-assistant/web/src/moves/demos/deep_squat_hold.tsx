import { feetOn } from '../../machines/shared/body'
import { breath, Floor } from '../body'
import { defineMove } from '../demo'
import { MAT } from '../shared_cardio'

// Resting at the bottom: heels down, hips low between them, back long. Palms together in front of
// the chest, elbows inside the knees pressing them gently apart over the toes.
export const demo = defineMove('deep_squat_hold', {
  phases: ['hold'],
  cycle: 5,
  view: 42,
  elevation: 12,
  bounds: [[-0.55, 0, -0.5], [0.55, 1.15, 0.55]],
  muscles: { adductors: 0.95, glutes: 0.8, quads: 0.5, lower_back: 0.35, calves: 0.25, mid_back: 0.25 },
  pose: (_, t) => {
    const b = breath(t)
    return {
      hips: [0, 0.27 + 0.004 * b, -0.215],
      pelvis: { pitch: 24 - 0.8 * b },
      spine: { pitch: 2 - 0.8 * b },
      girdle: { up: 0.003 * b, back: 0.008 },
      head: { pitch: -14 },
      legs: { ...feetOn(0.2, 0.005, 28, MAT), knee: [0.62, 0.35, 1] },
      arms: { hand: [0.002, 0.62 + 0.005 * b, 0.27], axis: [0, 0, 1], palm: [-1, 0, 0], flat: [0, 1, 0.25], elbow: [0.8, -1, 0], curl: 'open' },
    }
  },
  expect: [
    { joint: 'knee', start: [118, 150], end: [118, 150] },
    { joint: 'hip', start: [105, 145], end: [105, 145] },
    { joint: 'hip_out', start: [15, 45], end: [15, 45] },
    { joint: 'trunk', start: [12, 38], end: [12, 38] },
    { joint: 'spine', start: [-10, 15], end: [-10, 15] },
  ],
  path: false,
  Machine: () => <Floor long={1.1} wide={0.9} />,
})
