import { breath } from '../body'
import { defineMove } from '../demo'
import { flag, Pole } from '../shared_support'

// As the full flag, with the knees pulled in: trunk level and sideways, chest to the camera. The
// upper (left) arm pulls, the lower arm pushes, both straight; hips as high as the shoulders.
export const demo = defineMove('tuck_flag', {
  phases: ['hold'],
  cycle: 5,
  view: 30,
  elevation: 14,
  works: 'left',
  bounds: [[-0.75, 0, -0.35], [0.95, 2.4, 0.6]],
  muscles: { obliques: 1, lats: 0.9, side_delts: 0.8, abs: 0.55, triceps: 0.5, upper_traps: 0.5, forearms: 0.55, glutes: 0.4, abductors: 0.4 },
  pose: (_, t) => ({ ...flag(0.4 * breath(t)), legs: { flex: 122, abduct: -6, bend: 136, ankle: 30 } }),
  expect: [
    { joint: 'elbow', side: 'left', start: [0, 14], end: [0, 14] },
    { joint: 'elbow', side: 'right', start: [0, 14], end: [0, 14] },
    { joint: 'trunk', start: [80, 100], end: [80, 100] },
    { joint: 'hip', start: [105, 135], end: [105, 135] },
    { joint: 'knee', start: [115, 150], end: [115, 150] },
  ],
  Machine: Pole,
})
