import { breath, TUCK } from '../body'
import { defineMove } from '../demo'
import { hang, over, WideBar } from '../shared_bar'

// Back level under the bar, face up, knees held at the chest. The arms stay straight and press the
// bar toward the hips; the shoulder blades are pulled down and together.
const HANDS = over(0.24, [0.6, -0.5, -0.4])
const DOWN = { up: -0.02, back: 0.015 }

export const demo = defineMove('tuck_front_lever', {
  phases: ['hold'],
  cycle: 5,
  view: 56,
  elevation: 4,
  bounds: [[-1.02, 0, -1.0], [1.02, 2.45, 1.0]],
  frame: [[-0.62, 1.2, -0.8], [0.62, 2.45, 0.7]],
  muscles: { lats: 1, abs: 0.85, mid_back: 0.7, rear_delts: 0.5, triceps: 0.4, forearms: 0.5, hip_flexors: 0.4 },
  pose: (_, t) => ({
    ...hang(HANDS, -21 + 0.4 * breath(t), -94 + 0.4 * breath(t), { spine: 8, girdle: DOWN, head: 10 }),
    legs: TUCK,
  }),
  expect: [
    { joint: 'elbow', start: [0, 14], end: [0, 14] },
    { joint: 'trunk', start: [-102, -78], end: [-102, -78] },
    { joint: 'hip', start: [105, 135], end: [105, 135] },
    { joint: 'knee', start: [115, 145], end: [115, 145] },
    { joint: 'blades_up', start: [-3, -1], end: [-3, -1] },
  ],
  Machine: WideBar,
})
