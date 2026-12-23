import { pullUp } from '../../machines/shared/cables'
import { BAR, HighBar } from '../body'
import { defineMove } from '../demo'

// Overhand, a little wider than the shoulders. The blades go down first, then the elbows, until the
// chin is over the bar; the way down is as controlled as the way up.
export const demo = defineMove('pull_up', {
  phases: ['pull', 'lower'],
  tempo: { out: 1.4, hold: 0.35, back: 2.1, rest: 0.45 },
  view: 142,
  elevation: 6,
  bounds: [[-0.8, 0, -0.7], [0.8, 2.75, 0.7]],
  muscles: { lats: 1, biceps: 0.75, mid_back: 0.7, rear_delts: 0.35, forearms: 0.5, abs: 0.3 },
  pose: (k) => pullUp([BAR.y, 0], 0.31, k),
  expect: [
    { joint: 'elbow', start: [0, 30], end: [115, 148] },
    { joint: 'shoulder', start: [150, 180], end: [10, 50] },
    { joint: 'blades_up', start: [2, 5], end: [-3, 0] },
    { joint: 'trunk', start: [-12, 6], end: [-25, -2] },
    { joint: 'knee', start: [0, 25], end: [0, 30] },
  ],
  Machine: HighBar,
})
