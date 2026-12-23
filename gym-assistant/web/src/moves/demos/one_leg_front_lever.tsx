import { breath, STRAIGHT, TUCK } from '../body'
import { defineMove } from '../demo'
import { hang, over, WideBar } from '../shared_bar'

// One leg long and level with the back, the other knee held at the chest. The hips stay square and
// as high as the shoulders.
const HANDS = over(0.24, [0.6, -0.5, -0.4])
const DOWN = { up: -0.02, back: 0.02 }

export const demo = defineMove('one_leg_front_lever', {
  phases: ['hold'],
  cycle: 5,
  works: 'left',
  view: 56,
  elevation: 4,
  bounds: [[-1.02, 0, -1.0], [1.02, 2.45, 1.25]],
  frame: [[-0.62, 1.1, -0.8], [0.62, 2.45, 1.15]],
  muscles: { lats: 1, abs: 0.85, mid_back: 0.7, rear_delts: 0.5, triceps: 0.4, forearms: 0.5, glutes: 0.4, hip_flexors: 0.35, lower_back: 0.3 },
  pose: (_, t) => ({
    ...hang(HANDS, -28.5 + 0.4 * breath(t), -89 + 0.4 * breath(t), { spine: 2, girdle: DOWN, head: 10 }),
    legs: { left: STRAIGHT, right: TUCK },
  }),
  expect: [
    { joint: 'elbow', start: [0, 14], end: [0, 14] },
    { joint: 'trunk', start: [-100, -80], end: [-100, -80] },
    { joint: 'hip', side: 'left', start: [-6, 10], end: [-6, 10] },
    { joint: 'knee', side: 'left', start: [0, 12], end: [0, 12] },
    { joint: 'hip', side: 'right', start: [105, 135], end: [105, 135] },
    { joint: 'knee', side: 'right', start: [115, 145], end: [115, 145] },
  ],
  Machine: WideBar,
})
