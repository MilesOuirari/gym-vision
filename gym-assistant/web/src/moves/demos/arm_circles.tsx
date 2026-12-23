import { STANDING_HIP, type DemoPose } from '../../machines/demo'
import { feetOn } from '../../machines/shared/body'
import { Floor } from '../body'
import { defineMove } from '../demo'
import { armAlong, MAT } from '../shared_cardio'

// Both arms draw the biggest circle they can: forward, up past the ears, out and back, down. The
// arms stay long, the shoulder blades go along, ribs and hips stay quiet.
const TAU = Math.PI * 2

function pose(_: number, t: number): DemoPose {
  const a = TAU * t + 0.22 * Math.sin(TAU * t) // a little quicker past the hips, slower overhead
  const front = Math.sin(a), high = -Math.cos(a)
  const behind = (0.5 - 0.5 * front) ** 2.4
  const trunk: DemoPose = {
    hips: [0, STANDING_HIP + MAT - 0.01, 0.004 * front],
    pelvis: { pitch: 1 },
    spine: { pitch: 0.5 + 2.5 * front - 2 * (0.5 + 0.5 * high) },
    girdle: { up: 0.022 + 0.026 * high, back: -0.022 * front },
    head: { pitch: -1 },
  }
  // behind the body the arm has to swing wide: a shoulder does not go straight back past 60°
  const out = 0.16 + 0.72 * behind
  const forward = front * (0.86 + 0.14 * front)
  return {
    ...trunk,
    legs: feetOn(0.13, 0.05, 9, MAT),
    arms: armAlong(trunk, 'left', [out, high, forward], 9, [-0.5 - 0.3 * behind, 0.2 + 0.4 * front, 1 - 0.6 * front], { palm: [-1, 0.0, -0.1], curl: 'open' }),
  }
}

export const demo = defineMove('arm_circles', {
  phases: ['swing'],
  cycle: 2.4,
  view: 52,
  bounds: [[-0.72, 0, -0.62], [0.72, 2.2, 0.75]],
  muscles: { side_delts: 0.9, rear_delts: 0.75, front_delts: 0.55, upper_traps: 0.45, mid_back: 0.35, chest: 0.2 },
  pose,
  expect: [
    { joint: 'shoulder', start: [0, 25], end: [150, 180] },
    { joint: 'elbow', start: [3, 20], end: [3, 20] },
    { joint: 'trunk', start: [-5, 8], end: [-5, 8] },
    { joint: 'knee', start: [0, 18], end: [0, 18] },
  ],
  Machine: () => <Floor long={0.9} wide={0.8} />,
})
