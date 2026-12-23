import { STANDING_HIP } from '../../machines/demo'
import { armsApart, counterTurn, legsApart, swingArm } from '../../machines/shared/cardio'
import { Floor } from '../body'
import { defineMove } from '../demo'
import { curve, MAT, stepper } from '../shared_cardio'

// Marching on the spot: the thigh comes up to hip height, the other leg stands tall, the foot comes
// down ball first and then the heel. The arm swings forward with the opposite knee.
const DUTY = 0.6
/** The left knee is at its highest here in the stepper's own time; the demonstration starts there. */
const TOP = 0.8
const TAU = Math.PI * 2
const hips = (t: number) => [
  0.022 * Math.cos(TAU * (t - TOP + 0.5)), // over the standing leg
  STANDING_HIP + MAT - 0.016 + 0.007 * Math.cos(2 * TAU * (t - TOP)),
  -0.02,
] as const
const heel = curve(10, [[0, 9, -70], [0.24, 0], [0.74, 0], [1, 26, 130]])
const foot = stepper({
  duty: DUTY, z: 0.095, heel, half: 0.085, hips,
  swing: [[0.2, 38, 62, 22], [0.5, 87, 92, 8], [0.8, 36, 48, 10]],
})
const arm = swingArm({ front: 44, back: 26, bend: 78, more: 12, forward: TOP, abduct: 7, turnIn: 10 })

export const demo = defineMove('march', {
  phases: ['walk'],
  cycle: 1.1,
  view: 60,
  bounds: [[-0.42, 0, -0.45], [0.42, 1.82, 0.62]],
  muscles: { quads: 0.9, hip_flexors: 0.9, glutes: 0.5, calves: 0.45, abs: 0.35, front_delts: 0.2 },
  pose: (_, time) => {
    const t = (time + TOP) % 1
    const turn = counterTurn(t, 2, 6, TOP)
    return {
      hips: hips(t),
      pelvis: { pitch: 1, yaw: turn.pelvis, roll: 2 * Math.cos(TAU * (t - TOP)) },
      spine: { yaw: turn.spine, roll: -2 * Math.cos(TAU * (t - TOP)) },
      head: { yaw: -(turn.pelvis + turn.spine) },
      legs: legsApart(foot, t),
      arms: armsApart(arm, t),
    }
  },
  expect: [
    { joint: 'hip', side: 'left', start: [75, 105], end: [-12, 12] },
    { joint: 'knee', side: 'left', start: [75, 110], end: [0, 18] },
    { joint: 'hip', side: 'right', start: [-12, 12], end: [75, 105] },
    { joint: 'shoulder', side: 'right', start: [25, 60], end: [10, 45] },
  ],
  path: false,
  Machine: () => <Floor long={1.1} wide={0.8} />,
})
