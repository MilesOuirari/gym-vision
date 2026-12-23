import { breath, Floor, palmOn, shouldersOver, OPEN_TUCK, trunkFrom } from '../body'
import { defineMove } from '../demo'

// Only the hands on the floor, as in the tuck, but the back is flat and level and the thighs hang
// at a right angle to it: hips further back, so the shoulders lean further in front of the hands.
const HAND = palmOn(0.21, 0, { turnOut: 30, elbow: [0.4, 0, -1] })
const ROUND = { up: -0.015, back: -0.03 }

export const demo = defineMove('advanced_tuck_planche', {
  phases: ['hold'],
  cycle: 5,
  view: 72,
  elevation: 8,
  bounds: [[-0.45, 0, -0.95], [0.45, 0.95, 0.75]],
  muscles: { front_delts: 1, chest: 0.8, abs: 0.8, triceps: 0.55, biceps: 0.55, forearms: 0.55, lats: 0.35, glutes: 0.3, hip_flexors: 0.35 },
  pose: (_, t) => ({
    ...trunkFrom(shouldersOver(HAND, 33 + 0.25 * breath(t)), 86 + 0.4 * breath(t), { spine: 6, girdle: ROUND, head: -26 }),
    legs: OPEN_TUCK,
    arms: HAND,
  }),
  expect: [
    { joint: 'elbow', start: [0, 14], end: [0, 14] },
    { joint: 'trunk', start: [82, 100], end: [82, 100] },
    { joint: 'hip', start: [78, 100], end: [78, 100] },
    { joint: 'knee', start: [95, 125], end: [95, 125] },
    { joint: 'blades_back', start: [-4, -2], end: [-4, -2] },
  ],
  Machine: () => <Floor z={-0.05} long={1.5} />,
})
