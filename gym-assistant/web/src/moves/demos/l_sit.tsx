import { demos } from '../../machines/demos/parallettes'
import { breath, shouldersFrom, trunkFrom } from '../body'
import { defineMove } from '../demo'
import { onBars, PRESSED } from '../shared_support'

// Straight arms press the bars down, shoulders away from the ears. Legs together, straight and
// level at hip height, toes pointed; the back stays tall.
const HAND = onBars(0.255, 0.28)

export const demo = defineMove('l_sit', {
  phases: ['hold'],
  cycle: 5,
  view: 66,
  elevation: 10,
  bounds: [[-0.45, 0, -0.4], [0.45, 1.3, 1.1]],
  muscles: { abs: 1, hip_flexors: 0.95, triceps: 0.75, quads: 0.55, front_delts: 0.55, lats: 0.4, forearms: 0.35 },
  pose: (_, t) => ({
    ...trunkFrom(shouldersFrom(HAND.hand, 5), 4 + 0.3 * breath(t), { spine: 3, girdle: PRESSED }),
    legs: { flex: 95 + 0.5 * breath(t), abduct: -4, bend: 3, ankle: 58 },
    arms: HAND,
  }),
  expect: [
    { joint: 'elbow', start: [0, 14], end: [0, 14] },
    { joint: 'hip', start: [82, 104], end: [82, 104] },
    { joint: 'knee', start: [0, 10], end: [0, 10] },
    { joint: 'trunk', start: [-5, 15], end: [-5, 15] },
    { joint: 'blades_up', start: [-3, -2], end: [-3, -2] },
  ],
  Machine: demos[0].Machine,
})
