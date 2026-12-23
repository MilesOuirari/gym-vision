import { breath, TUCK } from '../body'
import { defineMove } from '../demo'
import { hang, over, WideBar } from '../shared_bar'

// Face down with the back level and the bar behind it. The knees are at the chest, the arms are
// straight and press down on the bar behind the body.
const HANDS = over(0.26, [1, 0.3, 0])

export const demo = defineMove('tuck_back_lever', {
  phases: ['hold'],
  cycle: 5,
  view: 56,
  elevation: 4,
  bounds: [[-1.02, 0, -1.0], [1.02, 2.45, 1.0]],
  frame: [[-0.62, 1.2, -0.8], [0.62, 2.45, 0.7]],
  muscles: { lats: 1, chest: 0.8, front_delts: 0.8, biceps: 0.55, forearms: 0.5, abs: 0.45, hip_flexors: 0.35 },
  pose: (_, t) => ({
    ...hang(HANDS, 21.5 + 0.4 * breath(t), 84 + 0.4 * breath(t), { spine: 8, girdle: { up: -0.01, back: 0 }, head: -12 }),
    legs: TUCK,
  }),
  expect: [
    { joint: 'elbow', start: [0, 14], end: [0, 14] },
    { joint: 'trunk', start: [78, 102], end: [78, 102] },
    { joint: 'shoulder', start: [45, 80], end: [45, 80] },
    { joint: 'hip', start: [105, 135], end: [105, 135] },
    { joint: 'knee', start: [115, 145], end: [115, 145] },
  ],
  Machine: WideBar,
})
