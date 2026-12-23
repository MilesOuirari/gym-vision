import { lerpN } from '../../machines/demo'
import { ARM_TO_FLOOR, Floor, palmOn, plankLine, shoulderOf } from '../body'
import { defineMove } from '../demo'

// Hands together under the breastbone, thumbs and index fingers framing a diamond. The elbows
// brush past the ribs on their way back instead of opening to the side, so the triceps do the work.
const at = (k: number) => plankLine(lerpN(ARM_TO_FLOOR - 0.002, 0.225, k), { head: lerpN(-12, -20, k) })
const HAND_Z = shoulderOf(at(0))[2] - 0.03

export const demo = defineMove('diamond_push_up', {
  phases: ['lower', 'press'],
  tempo: { out: 1.9, hold: 0.25, back: 1.3, rest: 0.4 },
  view: 58,
  elevation: 14,
  bounds: [[-0.45, 0, -1.4], [0.45, 0.95, 0.5]],
  muscles: { triceps: 1, chest: 0.8, front_delts: 0.75, abs: 0.45, forearms: 0.25 },
  pose: (k) => ({ ...at(k), arms: palmOn(0.085, HAND_Z, { turnOut: -32, elbow: [0.45, 0.25, -1] }) }),
  expect: [
    { joint: 'elbow', start: [0, 20], end: [95, 135] },
    { joint: 'hip', start: [-8, 10], end: [-8, 10] },
    { joint: 'knee', start: [0, 15], end: [0, 15] },
  ],
  Machine: () => <Floor z={-0.45} />,
})
