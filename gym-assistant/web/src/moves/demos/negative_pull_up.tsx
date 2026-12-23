import { pullUp } from '../../machines/shared/cables'
import { BAR, HighBar } from '../body'
import { defineMove } from '../demo'

// Only the way down counts: from the chin over the bar four slow seconds to long arms, without
// dropping the last part. The way back up is just to get there (at home with a jump or a chair).
export const demo = defineMove('negative_pull_up', {
  phases: ['lower', 'return'],
  tempo: { out: 4, hold: 0.4, back: 1.1, rest: 0.5 },
  view: 142,
  elevation: 6,
  bounds: [[-0.8, 0, -0.7], [0.8, 2.75, 0.7]],
  muscles: { lats: 1, biceps: 0.75, mid_back: 0.7, rear_delts: 0.35, forearms: 0.5, abs: 0.3 },
  pose: (k) => pullUp([BAR.y, 0], 0.31, 1 - k),
  expect: [
    { joint: 'elbow', start: [115, 148], end: [0, 30] },
    { joint: 'shoulder', start: [10, 50], end: [150, 180] },
    { joint: 'blades_up', start: [-3, 0], end: [2, 5] },
    { joint: 'trunk', start: [-25, -2], end: [-12, 6] },
    { joint: 'knee', start: [0, 30], end: [0, 25] },
  ],
  Machine: HighBar,
})
