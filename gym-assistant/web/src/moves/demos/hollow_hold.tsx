import { breath, Floor } from '../body'
import { defineMove } from '../demo'

// Only the lower back and seat stay on the floor: ribs pulled down, shoulder blades and straight,
// joined legs just off it, arms long beside the ears.
export const demo = defineMove('hollow_hold', {
  phases: ['hold'],
  cycle: 5,
  view: 82,
  elevation: 10,
  bounds: [[-0.4, 0, -1.2], [0.4, 0.65, 1.05]],
  muscles: { abs: 1, hip_flexors: 0.75, quads: 0.35, obliques: 0.45 },
  pose: (_, t) => ({
    hips: [0, 0.105, 0],
    pelvis: { pitch: -90 },
    spine: { pitch: 24 + 0.5 * breath(t) },
    head: { pitch: 10 },
    arms: { flex: 166, abduct: 8, bend: 4, palm: [-1, 0, 0], axis: [0, 1, 0], curl: 'open' },
    legs: { flex: 14 + 0.3 * breath(t), abduct: -5, bend: 2, ankle: 45 },
  }),
  expect: [
    { joint: 'spine', start: [15, 35], end: [15, 35] },
    { joint: 'hip', start: [8, 30], end: [8, 30] },
    { joint: 'knee', start: [0, 10], end: [0, 10] },
    { joint: 'shoulder', start: [150, 180], end: [150, 180] },
    { joint: 'elbow', start: [0, 12], end: [0, 12] },
  ],
  Machine: () => <Floor />,
})
