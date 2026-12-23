import { Floor, mirrorLeg } from '../body'
import { defineMove } from '../demo'
import { curve, sole } from '../shared_cardio'
import type { ArmFree, DemoPose } from '../../machines/demo'

// Side to side without a hop: step out, carry the weight over that foot, tap the other one beside
// it. The knees stay soft and the arms swing lightly along.
const OUT = 0.29 // where the foot that carries the weight stands
const TAP = -OUT + 0.17 // where the other one taps
const FEET_Z = 0.1
const TAU = Math.PI * 2
/** Left foot: taps at 0, steps out, stands, comes back to tap. */
const x = curve(1, [[0, TAP], [0.06, TAP], [0.24, OUT], [0.76, OUT], [0.94, TAP]])
const y = curve(1, [[0, 0], [0.06, 0], [0.15, 0.055], [0.24, 0], [0.76, 0], [0.85, 0.05], [0.94, 0]])
const heel = curve(1, [[0, 30], [0.05, 30], [0.15, 18], [0.24, 14], [0.31, 0], [0.68, 0], [0.77, 22], [0.86, 20], [0.94, 30]])
const arm = (s: number): ArmFree => ({ flex: 9 + 27 * s, abduct: 9, rotate: -8, bend: 52 + 14 * s, palm: [-1, 0, 0.1], axis: [0, 1, 0.2] })
const foot = (t: number) => sole(x(t), y(t), FEET_Z, heel(t), { out: 9, knee: [0.2, 0.2, 1] })

function pose(_: number, t: number): DemoPose {
  const s = Math.cos(TAU * t) // +1 on the right foot, −1 on the left
  return {
    hips: [-(OUT - 0.055) * s, 0.896 + 0.014 * Math.cos(2 * TAU * t), 0],
    pelvis: { pitch: 5, yaw: -3 * s },
    spine: { yaw: 9 * s, roll: 1.5 * s },
    head: { pitch: -3, yaw: -5 * s },
    legs: { left: foot(t), right: mirrorLeg(foot(t + 0.5)) },
    arms: { left: arm(-s), right: { ...arm(s), palm: [1, 0, 0.1] } },
  }
}

export const demo = defineMove('step_touch', {
  phases: ['step'],
  cycle: 1.8,
  view: 22,
  bounds: [[-0.75, 0, -0.4], [0.75, 1.8, 0.5]],
  muscles: { abductors: 0.9, quads: 0.75, glutes: 0.55, calves: 0.5, adductors: 0.4, side_delts: 0.15 },
  pose,
  expect: [
    { joint: 'knee', side: 'right', start: [5, 35], end: [30, 70] },
    { joint: 'knee', side: 'left', start: [30, 70], end: [5, 35] },
    { joint: 'shoulder', side: 'right', start: [20, 55], end: [5, 35] },
  ],
  path: false,
  Machine: () => <Floor long={0.9} wide={1.5} />,
})
