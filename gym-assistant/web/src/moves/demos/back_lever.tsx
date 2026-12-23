import { breath, STRAIGHT } from '../body'
import { defineMove } from '../demo'
import { hang, over, WideBar } from '../shared_bar'

// The whole body level, face down, from the shoulders to the toes, with the bar behind the lower
// back. Straight arms press down on it; seat and stomach tight so that the back does not arch.
const HANDS = over(0.26, [1, 0.3, 0])

export const demo = defineMove('back_lever', {
  phases: ['hold'],
  cycle: 5,
  view: 62,
  elevation: 4,
  bounds: [[-1.02, 0, -1.4], [1.02, 2.45, 1.0]],
  frame: [[-0.62, 0.95, -1.3], [0.62, 2.45, 0.85]],
  muscles: { lats: 1, chest: 0.8, front_delts: 0.8, biceps: 0.55, forearms: 0.5, abs: 0.45, glutes: 0.5, lower_back: 0.5 },
  pose: (_, t) => ({
    ...hang(HANDS, 39 + 0.4 * breath(t), 90 + 0.4 * breath(t), { spine: 2, girdle: { up: -0.01, back: 0 }, head: -10 }),
    legs: STRAIGHT,
  }),
  expect: [
    { joint: 'elbow', start: [0, 14], end: [0, 14] },
    { joint: 'trunk', start: [80, 100], end: [80, 100] },
    { joint: 'shoulder', start: [30, 65], end: [30, 65] },
    { joint: 'hip', start: [-6, 10], end: [-6, 10] },
    { joint: 'knee', start: [0, 12], end: [0, 12] },
  ],
  Machine: WideBar,
})
