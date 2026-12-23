import { lerpN } from '../../machines/demo'
import { hipsUnder, BAR } from '../body'
import { defineMove } from '../demo'
import { WideBar } from '../shared_bar'

// Hands very wide. The body rises toward the left hand until the chin is beside it; the right arm
// only steadies and becomes long along the bar.
const HALF = 0.54

export const demo = defineMove('archer_pull_up', {
  phases: ['pull', 'lower'],
  works: 'left',
  tempo: { out: 1.6, hold: 0.4, back: 2.2, rest: 0.45 },
  view: 160,
  elevation: 5,
  bounds: [[-1.02, 0, -0.7], [1.02, 2.75, 0.7]],
  muscles: { lats: 1, biceps: 0.8, mid_back: 0.75, rear_delts: 0.45, forearms: 0.55, abs: 0.35, obliques: 0.3 },
  pose: (k) => {
    const pitch = lerpN(-3, -13, k)
    const girdle = { up: lerpN(0.03, -0.012, k), back: lerpN(0, 0.02, k) }
    return {
      hips: hipsUnder([lerpN(0, 0.258, k ** 0.85), BAR.y + lerpN(-0.535, -0.1, k), lerpN(-0.03, -0.17, 1 - (1 - k) ** 2)], pitch, 0, girdle),
      pelvis: { pitch }, girdle,
      head: { pitch: lerpN(-6, -2, k), yaw: lerpN(0, 14, k) },
      arms: {
        left: { hand: [HALF, BAR.y, 0], axis: [1, 0, 0], palm: [0, 0, 1], elbow: [0.6, -1, 0.1] },
        right: { hand: [-HALF, BAR.y, 0], axis: [1, 0, 0], palm: [0, 0, 1], elbow: [-0.5, -1, -0.5] },
      },
      legs: { flex: lerpN(5, 11, k), abduct: -4, bend: lerpN(6, 14, k), ankle: 28 },
    }
  },
  expect: [
    { joint: 'elbow', start: [0, 25], end: [115, 150] },
    { joint: 'elbow', side: 'right', start: [0, 25], end: [0, 35] },
    { joint: 'shoulder', start: [130, 165], end: [5, 50] },
    { joint: 'shoulder', side: 'right', start: [130, 165], end: [80, 120] },
    { joint: 'blades_up', start: [2, 5], end: [-3, 0] },
  ],
  Machine: WideBar,
})
