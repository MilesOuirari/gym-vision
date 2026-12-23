import { lerpN } from '../../machines/demo'
import { hipsUnder, BAR, HighBar } from '../body'
import { defineMove } from '../demo'

// Palms toward the face, hands as wide as the shoulders. The elbows travel down in front of the
// ribs and end at the sides; the chin comes over the bar without the neck reaching for it.
export const demo = defineMove('chin_up', {
  phases: ['pull', 'lower'],
  tempo: { out: 1.4, hold: 0.35, back: 2.1, rest: 0.45 },
  view: 50,
  elevation: 5,
  bounds: [[-0.8, 0, -0.7], [0.8, 2.75, 0.7]],
  muscles: { lats: 1, biceps: 0.9, mid_back: 0.7, forearms: 0.5, rear_delts: 0.3, abs: 0.3, chest: 0.25 },
  pose: (k) => {
    const pitch = lerpN(-3, -13, k)
    const girdle = { up: lerpN(0.03, -0.015, k), back: lerpN(0, 0.02, k) }
    return {
      hips: hipsUnder([0, BAR.y + lerpN(-0.63, -0.09, k), lerpN(-0.03, -0.19, 1 - (1 - k) ** 2)], pitch, 0, girdle),
      pelvis: { pitch }, girdle,
      head: { pitch: lerpN(-6, -2, k) },
      arms: { hand: [0.215, BAR.y, 0], axis: [1, 0, 0], palm: [0, 0, -1], elbow: [0.22, -1, 0.45] },
      legs: { flex: lerpN(5, 15, k), abduct: -4, bend: lerpN(6, 14, k), ankle: 28 },
    }
  },
  expect: [
    { joint: 'elbow', start: [0, 30], end: [115, 150] },
    { joint: 'shoulder', start: [150, 180], end: [5, 50] },
    { joint: 'shoulder_out', start: [-15, 20], end: [-10, 25] },
    { joint: 'blades_up', start: [2, 5], end: [-3, 0] },
    { joint: 'trunk', start: [-12, 6], end: [-25, -2] },
  ],
  Machine: HighBar,
})
