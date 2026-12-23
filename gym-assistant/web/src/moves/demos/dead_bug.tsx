import { lerpN, type LegFree } from '../../machines/demo'
import { Floor } from '../body'
import { defineMove } from '../demo'

// On the back, lower back pressed down: arms to the ceiling, hips and knees at right angles. The
// left leg and the right arm reach away, just over the floor, while nothing else moves.
const TABLE: LegFree = { flex: 90, abduct: 2, bend: 90, ankle: 10 }
const up = { flex: 90, abduct: 2, bend: 3, palm: [-1, 0, 0] as [number, number, number], axis: [0, 0, 1] as [number, number, number], curl: 'open' as const }

export const demo = defineMove('dead_bug', {
  phases: ['extend', 'return'],
  tempo: { out: 2, hold: 0.6, back: 1.8, rest: 0.4 },
  view: 74,
  elevation: 20,
  bounds: [[-0.45, 0, -1.15], [0.45, 0.85, 1.05]],
  muscles: { abs: 1, hip_flexors: 0.7, obliques: 0.45, front_delts: 0.2, quads: 0.25 },
  pose: (k) => ({
    hips: [0, 0.105, 0],
    pelvis: { pitch: -90 },
    spine: { pitch: 3 },
    head: { pitch: 8 },
    arms: { left: up, right: { ...up, flex: lerpN(90, 170, k), palm: [1, 0, 0] } },
    legs: { left: { flex: lerpN(90, 9, k), abduct: 2, bend: lerpN(90, 6, k), ankle: lerpN(10, 20, k) }, right: TABLE },
  }),
  expect: [
    { joint: 'hip', side: 'left', start: [80, 100], end: [0, 25] },
    { joint: 'knee', side: 'left', start: [80, 100], end: [0, 20] },
    { joint: 'shoulder', side: 'right', start: [80, 100], end: [150, 180] },
    { joint: 'hip', side: 'right', start: [80, 100], end: [80, 100] },
    { joint: 'shoulder', side: 'left', start: [80, 100], end: [80, 100] },
    { joint: 'spine', start: [-2, 10], end: [-2, 10] },
  ],
  Machine: () => <Floor />,
})
