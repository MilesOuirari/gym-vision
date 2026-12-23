import { lerpN } from '../../machines/demo'
import { Chair, Floor, palmOn, plankLine, shoulderOf } from '../body'
import { defineMove } from '../demo'

// A push-up with the hands on the front edge of a chair seat. One straight line from head to heels
// turning about the toes; the lower chest comes to the edge, the elbows go back at about 45°.
const SEAT = 0.45
const at = (k: number) => plankLine(lerpN(1.015, 0.72, k), { head: lerpN(-8, -22, k), girdle: { back: lerpN(-0.01, 0.015, k) } })
const HAND_Z = shoulderOf(at(1))[2] + 0.045
const EDGE = HAND_Z - 0.045

export const demo = defineMove('incline_push_up', {
  phases: ['lower', 'press'],
  tempo: { out: 1.8, hold: 0.25, back: 1.2, rest: 0.4 },
  view: 66,
  elevation: 11,
  bounds: [[-0.55, 0, -1.35], [0.55, 1.3, 0.6]],
  muscles: { chest: 1, triceps: 0.8, front_delts: 0.7, abs: 0.4, side_delts: 0.2 },
  pose: (k) => ({ ...at(k), arms: palmOn(0.225, HAND_Z, { y: SEAT, turnOut: 4, elbow: [0.75, 0.2, -1] }) }),
  expect: [
    { joint: 'elbow', start: [0, 20], end: [90, 128] },
    { joint: 'hip', start: [-8, 10], end: [-8, 10] },
    { joint: 'knee', start: [0, 15], end: [0, 15] },
  ],
  Machine: () => <><Floor z={-0.6} long={1.5} /><Chair z={EDGE} y={SEAT} face={-1} wide={0.56} /></>,
})
