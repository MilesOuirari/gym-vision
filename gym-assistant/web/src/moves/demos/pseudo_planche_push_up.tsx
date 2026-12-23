import { lerpN } from '../../machines/demo'
import { Floor, palmOn, plankLine, shoulderOf, shouldersOver } from '../body'
import { defineMove } from '../demo'

// A push-up done in a planche lean: hands beside the lower ribs with the fingers turned out, the
// shoulders far in front of them from the first moment to the last. The elbows stay close.
const HAND = palmOn(0.25, 0, { turnOut: 50, elbow: [0.45, 0.35, -1] })
const LEAN = 30
const TOP = shouldersOver(HAND, LEAN)
const round = (k: number) => ({ up: -0.012, back: lerpN(-0.028, 0.004, k) })
const line = (k: number, toeZ: number) => plankLine(lerpN(TOP[1], 0.225, k), { toeZ, girdle: round(k), head: lerpN(-14, -20, k) })
const TOE_Z = TOP[2] - shoulderOf(line(0, 0))[2]

export const demo = defineMove('pseudo_planche_push_up', {
  phases: ['lower', 'press'],
  tempo: { out: 2, hold: 0.25, back: 1.4, rest: 0.4 },
  view: 74,
  elevation: 10,
  bounds: [[-0.5, 0, -1.25], [0.5, 0.85, 0.65]],
  muscles: { front_delts: 1, chest: 0.85, triceps: 0.8, abs: 0.55, biceps: 0.35, forearms: 0.35 },
  pose: (k) => ({ ...line(k, TOE_Z), arms: HAND }),
  expect: [
    { joint: 'elbow', start: [0, 18], end: [78, 115] },
    { joint: 'shoulder', start: [34, 60], end: [0, 40] },
    { joint: 'hip', start: [-8, 10], end: [-8, 10] },
    { joint: 'knee', start: [0, 15], end: [0, 15] },
  ],
  Machine: () => <Floor z={-0.35} />,
})
