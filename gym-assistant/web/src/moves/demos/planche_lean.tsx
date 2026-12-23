import { breath, Floor, palmOn, plankLine, shoulderOf, shouldersOver } from '../body'
import { defineMove } from '../demo'

// A plank whose shoulders are pushed far in front of the hands: arms locked, fingers turned out,
// shoulder blades apart and down, hips tucked under. The weight goes from the toes to the hands.
const HAND = palmOn(0.23, 0, { turnOut: 40, elbow: [0.4, 0, -1] })
const ROUND = { up: -0.015, back: -0.03 }
const LEAN = 30
/** Toes so far back that a straight body puts its shoulders exactly there. */
const reach = shouldersOver(HAND, LEAN)
const TOE_Z = reach[2] - shoulderOf(plankLine(reach[1], { toeZ: 0, girdle: ROUND }))[2]

export const demo = defineMove('planche_lean', {
  phases: ['hold'],
  cycle: 5,
  view: 76,
  elevation: 9,
  bounds: [[-0.5, 0, -1.25], [0.5, 0.85, 0.65]],
  muscles: { front_delts: 1, chest: 0.75, abs: 0.75, triceps: 0.5, biceps: 0.45, forearms: 0.5, quads: 0.25 },
  pose: (_, t) => ({
    ...plankLine(reach[1] + 0.002 * breath(t), { toeZ: TOE_Z, girdle: ROUND, head: -16 }),
    arms: HAND,
  }),
  expect: [
    { joint: 'elbow', start: [0, 14], end: [0, 14] },
    { joint: 'shoulder', start: [38, 60], end: [38, 60] },
    { joint: 'hip', start: [-8, 10], end: [-8, 10] },
    { joint: 'knee', start: [0, 12], end: [0, 12] },
    { joint: 'blades_back', start: [-4, -2], end: [-4, -2] },
  ],
  Machine: () => <Floor z={-0.35} />,
})
