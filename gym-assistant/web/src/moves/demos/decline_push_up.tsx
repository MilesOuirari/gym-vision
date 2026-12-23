import { lerpN } from '../../machines/demo'
import { ARM_TO_FLOOR, Chair, Floor, palmOn, plankLine, shoulderOf } from '../body'
import { defineMove } from '../demo'

// Toes on a chair, hands on the floor: the body is level at the top and slopes down to the head at
// the bottom, which moves the work to the upper chest and shoulders. The hips must not sag.
const SEAT = 0.45
const TOE_Z = -1.2
const at = (k: number) => plankLine(lerpN(ARM_TO_FLOOR + 0.008, 0.275, k), { toeZ: TOE_Z, toeY: SEAT, head: lerpN(-14, -26, k) })
const HAND_Z = shoulderOf(at(0))[2] - 0.01

export const demo = defineMove('decline_push_up', {
  phases: ['lower', 'press'],
  tempo: { out: 1.8, hold: 0.25, back: 1.2, rest: 0.4 },
  view: 68,
  elevation: 11,
  bounds: [[-0.55, 0, -1.65], [0.55, 0.95, 0.5]],
  muscles: { chest: 1, front_delts: 0.9, triceps: 0.8, abs: 0.45, side_delts: 0.25 },
  pose: (k) => ({ ...at(k), arms: palmOn(0.27, HAND_Z, { turnOut: 4, elbow: [0.75, 0.2, -1] }) }),
  expect: [
    { joint: 'elbow', start: [0, 20], end: [90, 128] },
    { joint: 'trunk', start: [80, 100], end: [96, 118] },
    { joint: 'hip', start: [-8, 10], end: [-8, 10] },
    { joint: 'knee', start: [0, 15], end: [0, 15] },
  ],
  Machine: () => <><Floor z={-0.25} long={1.5} /><Chair z={TOE_Z + 0.12} y={SEAT} /></>,
})
