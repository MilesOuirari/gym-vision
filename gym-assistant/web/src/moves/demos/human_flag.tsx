import { breath, STRAIGHT } from '../body'
import { defineMove } from '../demo'
import { flag, Pole } from '../shared_support'

// The body level and sideways, chest to the camera. The upper (left) arm pulls, the lower arm
// pushes, both straight; shoulders, hips and feet on one line, legs together.
export const demo = defineMove('human_flag', {
  phases: ['hold'],
  cycle: 5,
  view: 8,
  elevation: 4,
  works: 'left',
  bounds: [[-0.75, 0, -0.35], [1.5, 2.4, 0.35]],
  muscles: { obliques: 1, lats: 0.9, side_delts: 0.8, abs: 0.55, triceps: 0.5, upper_traps: 0.5, forearms: 0.55, glutes: 0.4, abductors: 0.4 },
  pose: (_, t) => ({ ...flag(0.4 * breath(t)), legs: STRAIGHT }),
  expect: [
    { joint: 'elbow', side: 'left', start: [0, 14], end: [0, 14] },
    { joint: 'elbow', side: 'right', start: [0, 14], end: [0, 14] },
    { joint: 'trunk', start: [80, 100], end: [80, 100] },
    { joint: 'hip', start: [-6, 8], end: [-6, 8] },
    { joint: 'knee', start: [0, 12], end: [0, 12] },
  ],
  Machine: Pole,
})
