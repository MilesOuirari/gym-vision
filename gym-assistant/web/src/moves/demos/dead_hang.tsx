import { breath, HighBar } from '../body'
import { defineMove } from '../demo'
import { hang, over } from '../shared_bar'

// Not hanging in the joints: the arms are long, but the shoulders are drawn down away from the ears
// and the ribs stay in, so that the body is one quiet line under the bar.
const HANDS = over(0.25)

export const demo = defineMove('dead_hang', {
  phases: ['hold'],
  cycle: 5,
  view: 42,
  elevation: 5,
  bounds: [[-0.8, 0, -0.7], [0.8, 2.45, 0.7]],
  muscles: { forearms: 1, lats: 0.75, abs: 0.3, mid_back: 0.35, rear_delts: 0.2 },
  pose: (_, t) => ({
    ...hang(HANDS, -1, -3, { spine: 3, girdle: { up: 0.004 + 0.002 * breath(t), back: 0.008 }, head: 2 }),
    legs: { flex: 7, abduct: -4, bend: 4, ankle: 35 },
  }),
  expect: [
    { joint: 'elbow', start: [0, 14], end: [0, 14] },
    { joint: 'shoulder', start: [155, 180], end: [155, 180] },
    { joint: 'blades_up', start: [-1.5, 1.5], end: [-1.5, 1.5] },
    { joint: 'hip', start: [-5, 15], end: [-5, 15] },
    { joint: 'knee', start: [0, 12], end: [0, 12] },
  ],
  Machine: HighBar,
})
