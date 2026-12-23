import { breath, Floor, plankLine, shoulderOf } from '../body'
import { defineMove } from '../demo'

// Forearms flat, elbows under the shoulders; one straight line from head to heels, on the toes.
// Seat squeezed, ribs down, eyes on the floor between the hands.
const SHOULDER_Y = 0.338
const at = (lift: number) => plankLine(SHOULDER_Y + lift, { head: -8, girdle: { back: -0.015 } })
const Z = shoulderOf(at(0))[2]

export const demo = defineMove('plank', {
  phases: ['hold'],
  cycle: 5,
  view: 70,
  elevation: 12,
  bounds: [[-0.45, 0, -1.4], [0.45, 0.7, 0.75]],
  muscles: { abs: 1, obliques: 0.65, glutes: 0.5, front_delts: 0.4, quads: 0.35, lower_back: 0.25 },
  pose: (_, t) => ({
    ...at(0.003 * breath(t)),
    arms: { hand: [0.2, 0.012, Z + 0.35], axis: [1, 0, 0], palm: [0, -1, 0], flat: [0, 0, 1], elbow: [0.05, -1, -0.1], curl: 'open' },
  }),
  expect: [
    { joint: 'elbow', start: [78, 102], end: [78, 102] },
    { joint: 'shoulder', start: [70, 100], end: [70, 100] },
    { joint: 'hip', start: [-7, 8], end: [-7, 8] },
    { joint: 'knee', start: [0, 12], end: [0, 12] },
    { joint: 'spine', start: [-5, 5], end: [-5, 5] },
  ],
  Machine: () => <Floor z={-0.35} long={2.05} />,
})
