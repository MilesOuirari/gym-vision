import { demos } from '../../machines/demos/parallettes'
import { breath, shouldersFrom, trunkFrom } from '../body'
import { defineMove } from '../demo'
import { onBars, PRESSED } from '../shared_support'

// Straight arms press the bars down, shoulders away from the ears, hips between the hands; the
// knees are pulled up to hip height or higher with the shins folded under, feet off the floor.
const HAND = onBars(0.255, 0.28)

export const demo = defineMove('tuck_l_sit', {
  phases: ['hold'],
  cycle: 5,
  view: 62,
  elevation: 10,
  bounds: [[-0.45, 0, -0.4], [0.45, 1.3, 0.65]],
  muscles: { abs: 1, hip_flexors: 0.85, triceps: 0.75, front_delts: 0.55, lats: 0.4, forearms: 0.35, chest: 0.25 },
  pose: (_, t) => ({
    ...trunkFrom(shouldersFrom(HAND.hand, 3), 5 + 0.3 * breath(t), { spine: 5, girdle: PRESSED }),
    legs: { flex: 108 + 0.5 * breath(t), abduct: -5, bend: 136, ankle: 5 },
    arms: HAND,
  }),
  expect: [
    { joint: 'elbow', start: [0, 14], end: [0, 14] },
    { joint: 'hip', start: [95, 125], end: [95, 125] },
    { joint: 'knee', start: [110, 145], end: [110, 145] },
    { joint: 'trunk', start: [-5, 18], end: [-5, 18] },
    { joint: 'blades_up', start: [-3, -2], end: [-3, -2] },
  ],
  Machine: demos[0].Machine,
})
