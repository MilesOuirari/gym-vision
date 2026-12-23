import { breath, OPEN_TUCK } from '../body'
import { defineMove } from '../demo'
import { hang, over, WideBar } from '../shared_bar'

// The same level back as in the tuck, but flat, with the hips opened to a right angle: the knees
// are above the hips and no longer over the chest.
const HANDS = over(0.24, [0.6, -0.5, -0.4])
const DOWN = { up: -0.02, back: 0.02 }

export const demo = defineMove('advanced_tuck_front_lever', {
  phases: ['hold'],
  cycle: 5,
  view: 56,
  elevation: 4,
  bounds: [[-1.02, 0, -1.0], [1.02, 2.45, 1.0]],
  frame: [[-0.62, 1.2, -0.8], [0.62, 2.45, 0.7]],
  muscles: { lats: 1, abs: 0.85, mid_back: 0.7, rear_delts: 0.5, triceps: 0.4, forearms: 0.5, hip_flexors: 0.3, lower_back: 0.3 },
  pose: (_, t) => ({
    ...hang(HANDS, -26.5 + 0.4 * breath(t), -90 + 0.4 * breath(t), { spine: 0, girdle: DOWN, head: 10 }),
    legs: OPEN_TUCK,
  }),
  expect: [
    { joint: 'elbow', start: [0, 14], end: [0, 14] },
    { joint: 'trunk', start: [-100, -80], end: [-100, -80] },
    { joint: 'spine', start: [-6, 6], end: [-6, 6] },
    { joint: 'hip', start: [78, 102], end: [78, 102] },
    { joint: 'knee', start: [95, 125], end: [95, 125] },
  ],
  Machine: WideBar,
})
