import { lerpN } from '../../machines/demo'
import { HighBar } from '../body'
import { defineMove } from '../demo'
import { hang, over } from '../shared_bar'

// Straight legs from hanging to level, slowly and without swinging. The pelvis rolls up a little and
// the shoulders move back behind the bar to balance the legs in front of it.
const HANDS = over(0.26)

export const demo = defineMove('hanging_leg_raise', {
  phases: ['raise', 'lower'],
  tempo: { out: 1.5, hold: 0.4, back: 2.2, rest: 0.4 },
  view: 62,
  elevation: 5,
  bounds: [[-0.8, 0, -0.75], [0.8, 2.45, 1.15]],
  frame: [[-0.7, 0.45, -0.6], [0.7, 2.45, 1.05]],
  muscles: { abs: 1, hip_flexors: 0.95, obliques: 0.4, quads: 0.4, forearms: 0.5, lats: 0.4 },
  pose: (k) => ({
    ...hang(HANDS, lerpN(-1, -18, k), lerpN(-2, -24, k), { spine: lerpN(2, 14, k), girdle: { up: 0.004, back: 0.006 }, head: lerpN(2, 6, k) }),
    legs: { flex: lerpN(6, 68, k), abduct: -4, bend: lerpN(4, 6, k), ankle: 38 },
  }),
  expect: [
    { joint: 'hip', start: [-5, 15], end: [62, 92] },
    { joint: 'knee', start: [0, 14], end: [0, 14] },
    { joint: 'elbow', start: [0, 14], end: [0, 14] },
    { joint: 'trunk', start: [-8, 5], end: [-32, -8] },
  ],
  Machine: HighBar,
})
