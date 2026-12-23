import { breath } from '../body'
import { defineMove } from '../demo'
import { hang, over, WideBar } from '../shared_bar'

// The stretch at the bottom of a skin-the-cat: the hands are above and behind the back, the chest
// looks at the floor and the hips hang low. Shoulders strong, elbows straight, knees drawn up.
const HANDS = over(0.27, [1, 0.3, 0])

export const demo = defineMove('german_hang', {
  phases: ['hold'],
  cycle: 5,
  view: 58,
  elevation: 4,
  bounds: [[-1.02, 0, -0.9], [1.02, 2.45, 0.9]],
  frame: [[-0.62, 0.95, -0.75], [0.62, 2.45, 0.75]],
  muscles: { chest: 0.9, front_delts: 0.8, biceps: 0.7, forearms: 0.55, lats: 0.4, mid_back: 0.25 },
  pose: (_, t) => ({
    ...hang(HANDS, 20 + 0.3 * breath(t), 52 + 0.8 * breath(t), { spine: 6, girdle: { up: 0.015, back: 0.01 }, head: -6 }),
    legs: { flex: 88, abduct: 2, bend: 112, ankle: 35 },
  }),
  expect: [
    { joint: 'elbow', start: [0, 14], end: [0, 14] },
    { joint: 'trunk', start: [45, 75], end: [45, 75] },
    { joint: 'shoulder', start: [90, 120], end: [90, 120] },
    { joint: 'hip', start: [70, 110], end: [70, 110] },
    { joint: 'knee', start: [95, 130], end: [95, 130] },
  ],
  Machine: WideBar,
})
