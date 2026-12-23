import { lerpN } from '../../machines/demo'
import { HighBar } from '../body'
import { defineMove } from '../demo'
import { hang, over } from '../shared_bar'

// The elbows never bend. From a loose hang the shoulder blades slide down and together, the chest
// lifts a little and the whole body rises by a hand's breadth at most.
const HANDS = over(0.26)

export const demo = defineMove('scapular_pull_up', {
  phases: ['pull', 'lower'],
  tempo: { out: 1.1, hold: 0.7, back: 1.3, rest: 0.4 },
  view: 148,
  elevation: 5,
  bounds: [[-0.8, 0, -0.7], [0.8, 2.45, 0.7]],
  frame: [[-0.6, 1.1, -0.4], [0.6, 2.45, 0.4]],
  muscles: { lats: 1, mid_back: 0.85, forearms: 0.7, rear_delts: 0.3, abs: 0.25 },
  pose: (k) => ({
    ...hang(HANDS, lerpN(-1, -7.5, k), lerpN(-2, -10, k), { spine: lerpN(2, -2, k), girdle: { up: lerpN(0.042, -0.02, k), back: lerpN(-0.005, 0.025, k) }, head: lerpN(4, -2, k) }),
    legs: { flex: lerpN(5, 9, k), abduct: -4, bend: 5, ankle: 32 },
  }),
  expect: [
    { joint: 'elbow', start: [0, 14], end: [0, 14] },
    { joint: 'blades_up', start: [3, 6], end: [-3, -1] },
    { joint: 'blades_back', start: [-2, 1], end: [1.5, 4] },
    { joint: 'shoulder', start: [160, 180], end: [155, 180] },
    { joint: 'trunk', start: [-8, 4], end: [-20, -4] },
  ],
  Machine: HighBar,
})
