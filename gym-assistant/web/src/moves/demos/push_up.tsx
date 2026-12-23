import { lerpN } from '../../machines/demo'
import { ARM_TO_FLOOR, Floor, palmOn, plankLine, shoulderOf } from '../body'
import { defineMove } from '../demo'

// One straight line from head to heels, turning about the toes. Hands a little wider than the
// shoulders, under them; elbows go back at about 45°, not straight out.
const HAND_X = 0.27
const at = (k: number) => plankLine(lerpN(ARM_TO_FLOOR + 0.008, 0.215, k), { head: lerpN(-12, -20, k) })
const HAND_Z = shoulderOf(at(0))[2] - 0.02

export const demo = defineMove('push_up', {
  phases: ['lower', 'press'],
  tempo: { out: 1.8, hold: 0.25, back: 1.2, rest: 0.4 },
  view: 68,
  elevation: 12,
  bounds: [[-0.55, 0, -1.4], [0.55, 0.95, 0.5]],
  muscles: { chest: 1, triceps: 0.8, front_delts: 0.75, abs: 0.45, side_delts: 0.2 },
  pose: (k) => ({ ...at(k), arms: palmOn(HAND_X, HAND_Z, { turnOut: 4, elbow: [0.75, 0.2, -1] }) }),
  expect: [
    { joint: 'elbow', start: [0, 20], end: [90, 128] },
    { joint: 'hip', start: [-8, 10], end: [-8, 10] },
    { joint: 'knee', start: [0, 15], end: [0, 15] },
  ],
  Machine: () => <Floor z={-0.45} />,
})
