import { lerpN } from '../../machines/demo'
import { HighBar } from '../body'
import { defineMove } from '../demo'
import { hang, over } from '../shared_bar'

// Straight legs all the way up until the toes touch the bar between the hands. The arms stay long and
// press the bar forward, so that the shoulders go back and the hips come up in front.
const HANDS = over(0.3)

export const demo = defineMove('toes_to_bar', {
  phases: ['raise', 'lower'],
  tempo: { out: 1.3, hold: 0.25, back: 2, rest: 0.45 },
  view: 66,
  elevation: 5,
  bounds: [[-0.8, 0, -0.85], [0.8, 2.6, 1.15]],
  frame: [[-0.7, 0.45, -0.75], [0.7, 2.5, 1.05]],
  muscles: { abs: 1, hip_flexors: 0.95, lats: 0.75, obliques: 0.4, quads: 0.45, forearms: 0.55, rear_delts: 0.3 },
  pose: (k) => ({
    ...hang(HANDS, lerpN(-1, -16.5, k) - 9 * Math.sin(Math.PI * k), lerpN(-2, -52, k), { spine: lerpN(2, 18, k), girdle: { up: lerpN(0.006, -0.015, k), back: 0.008 }, head: lerpN(2, 14, k) }),
    legs: { flex: lerpN(6, 128, k), abduct: -4, bend: lerpN(4, 9, k), ankle: lerpN(38, 20, k) },
  }),
  expect: [
    { joint: 'hip', start: [-5, 15], end: [105, 145] },
    { joint: 'knee', start: [0, 14], end: [0, 20] },
    { joint: 'elbow', start: [0, 14], end: [0, 14] },
    { joint: 'trunk', start: [-8, 5], end: [-65, -35] },
  ],
  Machine: HighBar,
})
