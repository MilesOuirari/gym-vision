import { lerpN } from '../../machines/demo'
import { BAR, trunkFrom } from '../body'
import { defineMove } from '../demo'
import { over, WideBar } from '../shared_bar'

// A row with the whole body in the air: from the tuck front lever the elbows bend and draw back past
// the ribs until the shins are just under the bar. The back stays close to level all the way.
const HANDS = over(0.25, [0.22, -1, 0.1])

export const demo = defineMove('tuck_front_lever_row', {
  phases: ['pull', 'lower'],
  tempo: { out: 1.2, hold: 0.35, back: 1.9, rest: 0.4 },
  view: 56,
  elevation: 4,
  bounds: [[-1.02, 0, -1.0], [1.02, 2.45, 1.0]],
  frame: [[-0.62, 1.2, -0.75], [0.62, 2.45, 0.75]],
  muscles: { lats: 1, mid_back: 0.9, biceps: 0.75, rear_delts: 0.55, abs: 0.6, forearms: 0.5, hip_flexors: 0.3 },
  pose: (k) => ({
    ...trunkFrom([0, BAR.y + lerpN(-0.598, -0.335, k), -0.225], lerpN(-94, -81, k), {
      spine: 8, girdle: { up: lerpN(-0.01, -0.02, k), back: lerpN(-0.005, 0.03, k) }, head: 10,
    }),
    arms: HANDS,
    legs: { flex: lerpN(122, 130, k), abduct: 2, bend: lerpN(138, 144, k), ankle: 35 },
  }),
  expect: [
    { joint: 'elbow', start: [0, 25], end: [90, 130] },
    { joint: 'shoulder', start: [60, 90], end: [0, 40] },
    { joint: 'trunk', start: [-100, -75], end: [-95, -65] },
    { joint: 'hip', start: [105, 135], end: [110, 145] },
    { joint: 'blades_back', start: [-2, 1], end: [2, 4] },
  ],
  Machine: WideBar,
})
