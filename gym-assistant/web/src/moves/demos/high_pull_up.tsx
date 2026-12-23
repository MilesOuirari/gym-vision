import { lerpN } from '../../machines/demo'
import { hipsUnder, BAR, HighBar } from '../body'
import { defineMove } from '../demo'

// Pulled fast and far: past the chin until the bar is at the lower chest. The body leans back to
// make room for it and the elbows end behind the ribs. Down again under control.
const HALF = 0.31

export const demo = defineMove('high_pull_up', {
  phases: ['pull', 'lower'],
  tempo: { out: 0.75, hold: 0.15, back: 1.7, rest: 0.5 },
  view: 122,
  elevation: 5,
  bounds: [[-0.8, 0, -0.75], [0.8, 3.0, 0.75]],
  muscles: { lats: 1, mid_back: 0.85, biceps: 0.8, rear_delts: 0.5, forearms: 0.6, abs: 0.4, triceps: 0.2 },
  pose: (k) => {
    const pitch = lerpN(-2, -24, k), spine = lerpN(2, -4, k)
    const girdle = { up: lerpN(0.032, -0.02, k), back: lerpN(0, 0.032, k) }
    return {
      hips: hipsUnder([0, BAR.y + lerpN(-0.63, 0.13, k), lerpN(-0.03, -0.25, Math.sin(k * Math.PI / 2))], pitch, spine, girdle),
      pelvis: { pitch }, spine: { pitch: spine }, girdle,
      head: { pitch: lerpN(-6, 8, k) },
      arms: { hand: [HALF, BAR.y, 0], axis: [1, 0, 0], palm: [0, 0, 1], elbow: [0.6, -1, -0.45 * k] },
      legs: { flex: lerpN(4, 22, k), abduct: -4, bend: lerpN(6, 12, k), ankle: 30 },
    }
  },
  expect: [
    { joint: 'elbow', start: [0, 30], end: [110, 150] },
    { joint: 'shoulder', start: [150, 180], end: [10, 50] },
    { joint: 'blades_up', start: [2, 5], end: [-3, 0] },
    { joint: 'blades_back', start: [-1, 1], end: [2, 4] },
    { joint: 'trunk', start: [-12, 6], end: [-40, -15] },
  ],
  Machine: HighBar,
})
