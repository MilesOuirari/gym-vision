import { BAR, breath, HighBar, shouldersFrom, STRAIGHT, trunkFrom } from '../body'
import { defineMove } from '../demo'

// Hanging from the bar, face up, the whole body level. Straight arms press the bar toward the
// hips, shoulder blades pulled down and back; ribs and hips in one line.
const HALF = 0.24
const DOWN = { up: -0.02, back: 0.02 }
const PITCH = -89

export const demo = defineMove('front_lever', {
  phases: ['hold'],
  cycle: 5,
  view: 76,
  elevation: 4,
  bounds: [[-1.0, 0, -1.0], [1.0, 2.45, 1.4]],
  frame: [[-0.7, 0.9, -0.85], [0.7, 2.45, 1.35]],
  muscles: { lats: 1, abs: 0.85, mid_back: 0.6, rear_delts: 0.5, triceps: 0.4, forearms: 0.5, glutes: 0.5, lower_back: 0.35 },
  pose: (_, t) => ({
    ...trunkFrom(shouldersFrom([HALF, BAR.y, 0], -40 + 0.4 * breath(t), true), PITCH + 0.4 * breath(t), { spine: 2, girdle: DOWN, head: 10 }),
    legs: STRAIGHT,
    arms: { hand: [HALF, BAR.y, 0], axis: [1, 0, 0], palm: [0, 0, 1], elbow: [0.6, -0.5, -0.4] },
  }),
  expect: [
    { joint: 'elbow', start: [0, 14], end: [0, 14] },
    { joint: 'trunk', start: [-100, -80], end: [-100, -80] },
    { joint: 'hip', start: [-6, 10], end: [-6, 10] },
    { joint: 'knee', start: [0, 12], end: [0, 12] },
  ],
  Machine: () => <HighBar half={0.95} />,
})
