import { breath, Floor, palmOn, shouldersOver, STRAIGHT, trunkFrom } from '../body'
import { defineMove } from '../demo'

// One level line from the shoulders to the pointed toes, carried by the hands alone. Arms locked,
// blades apart and down, and the shoulders so far in front that the weight sits over the palms.
const HAND = palmOn(0.22, 0, { turnOut: 45, elbow: [0.4, 0, -1] })
const ROUND = { up: -0.015, back: -0.03 }

export const demo = defineMove('full_planche', {
  phases: ['hold'],
  cycle: 5,
  view: 74,
  elevation: 7,
  bounds: [[-0.5, 0, -1.4], [0.5, 0.8, 0.95]],
  muscles: { front_delts: 1, chest: 0.8, abs: 0.8, triceps: 0.55, biceps: 0.55, forearms: 0.55, lats: 0.4, glutes: 0.6, lower_back: 0.5, quads: 0.3 },
  pose: (_, t) => ({
    ...trunkFrom(shouldersOver(HAND, 45 + 0.25 * breath(t)), 87.5 + 0.4 * breath(t), { spine: 6, girdle: ROUND, head: -24 }),
    legs: { ...STRAIGHT, ankle: 58 },
    arms: HAND,
  }),
  expect: [
    { joint: 'elbow', start: [0, 14], end: [0, 14] },
    { joint: 'trunk', start: [82, 100], end: [82, 100] },
    { joint: 'hip', start: [-8, 10], end: [-8, 10] },
    { joint: 'knee', start: [0, 12], end: [0, 12] },
    { joint: 'blades_back', start: [-4, -2], end: [-4, -2] },
  ],
  Machine: () => <Floor z={-0.2} long={1.9} />,
})
