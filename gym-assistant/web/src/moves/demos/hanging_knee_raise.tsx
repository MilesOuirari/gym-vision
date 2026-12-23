import { lerpN } from '../../machines/demo'
import { HighBar } from '../body'
import { defineMove } from '../demo'
import { hang, over } from '../shared_bar'

// The knees come up past the hips and the pelvis rolls up with them: that last part is the stomach's.
// The body gives way backward only as much as balance asks; it does not swing.
const HANDS = over(0.26)

export const demo = defineMove('hanging_knee_raise', {
  phases: ['raise', 'lower'],
  tempo: { out: 1.2, hold: 0.4, back: 1.9, rest: 0.4 },
  view: 62,
  elevation: 5,
  bounds: [[-0.8, 0, -0.7], [0.8, 2.45, 0.8]],
  frame: [[-0.7, 0.55, -0.55], [0.7, 2.45, 0.65]],
  muscles: { abs: 1, hip_flexors: 0.85, obliques: 0.4, forearms: 0.5, lats: 0.35 },
  pose: (k) => ({
    ...hang(HANDS, lerpN(-1, -12, k) - 4 * Math.sin(Math.PI * k), lerpN(-2, -29, k), { spine: lerpN(2, 22, k), girdle: { up: 0.006, back: 0.006 }, head: lerpN(2, 6, k) }),
    legs: { flex: lerpN(6, 108, k), abduct: lerpN(-4, 0, k), bend: lerpN(6, 108, k), ankle: 30 },
  }),
  expect: [
    { joint: 'hip', start: [-5, 15], end: [95, 125] },
    { joint: 'knee', start: [0, 20], end: [90, 125] },
    { joint: 'elbow', start: [0, 14], end: [0, 14] },
    { joint: 'spine', start: [-5, 10], end: [10, 30] },
    { joint: 'trunk', start: [-8, 5], end: [-35, -8] },
  ],
  Machine: HighBar,
})
