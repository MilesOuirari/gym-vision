import { lerpN } from '../../machines/demo'
import { Floor } from '../body'
import { defineMove } from '../demo'
import { ARMS_DOWN, BACK_Z, behind, FRONT } from '../shared_legs'

// Feet stay where they are, a long stride apart, the back foot on its ball. The hips go straight
// down until the back knee is just off the floor; the trunk stays tall, the front heel stays down.
export const demo = defineMove('split_squat', {
  phases: ['lower', 'stand'],
  tempo: { out: 1.7, hold: 0.3, back: 1.3, rest: 0.4 },
  view: 80,
  bounds: [[-0.45, 0, -0.75], [0.45, 1.8, 0.55]],
  muscles: { quads: 1, glutes: 0.9, hamstrings: 0.45, adductors: 0.45, calves: 0.35, abs: 0.25 },
  works: 'left',
  pose: (k) => ({
    hips: [0, lerpN(0.815, 0.51, k), lerpN(-0.1, -0.11, k)],
    pelvis: { pitch: lerpN(3, 7, k) },
    head: { pitch: lerpN(-1, -5, k) },
    legs: { left: FRONT, right: behind(BACK_Z, lerpN(38, 64, k)) },
    arms: ARMS_DOWN,
  }),
  expect: [
    { joint: 'knee', start: [5, 45], end: [80, 110] },
    { joint: 'knee', side: 'right', start: [10, 50], end: [80, 115] },
    { joint: 'trunk', start: [-3, 10], end: [0, 18] },
  ],
  path: false,
  Machine: () => <Floor z={-0.12} long={1.5} wide={0.7} />,
})
