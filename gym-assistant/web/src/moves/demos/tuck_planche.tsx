import { breath, Floor, palmOn, shouldersOver, trunkFrom, TUCK } from '../body'
import { defineMove } from '../demo'

// Only the hands touch the floor. The shoulders lean in front of them, the arms are locked, the
// shoulder blades are pushed apart so that the upper back is round, and the knees are at the chest.
const HAND = palmOn(0.21, 0, { turnOut: 12, elbow: [0.4, 0, -1] })
const ROUND = { up: -0.015, back: -0.03 }

export const demo = defineMove('tuck_planche', {
  phases: ['hold'],
  cycle: 5,
  view: 72,
  elevation: 8,
  bounds: [[-0.45, 0, -0.75], [0.45, 1.0, 0.75]],
  muscles: { front_delts: 1, chest: 0.75, abs: 0.8, triceps: 0.55, biceps: 0.5, forearms: 0.5, hip_flexors: 0.45, lats: 0.3 },
  pose: (_, t) => ({
    ...trunkFrom(shouldersOver(HAND, 24 + 0.3 * breath(t)), 88 + 0.4 * breath(t), { spine: 14, girdle: ROUND, head: -28 }),
    legs: TUCK,
    arms: HAND,
  }),
  expect: [
    { joint: 'elbow', start: [0, 14], end: [0, 14] },
    { joint: 'hip', start: [105, 135], end: [105, 135] },
    { joint: 'trunk', start: [80, 104], end: [80, 104] },
    { joint: 'blades_back', start: [-4, -2], end: [-4, -2] },
  ],
  Machine: () => <Floor z={-0.05} long={1.5} />,
})
