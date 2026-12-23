import { armsApart, counterTurn, legsApart, swingArm } from '../../machines/shared/cardio'
import { Floor } from '../body'
import { defineMove } from '../demo'
import { bounce, curve, MAT, stepper } from '../shared_cardio'

// Running on the spot with the heel to the bottom: the knee stays under the hip and only the shin
// folds up behind. Light contacts on the balls of the feet, a short flight between them.
const CYCLE = 0.72
const DUTY = 0.38
const TOP = 0.7
const step = CYCLE / 2, contact = DUTY * CYCLE
const hips = (t: number) => [0, 0.97 + MAT + bounce(((t * CYCLE) % step + step) % step, contact, step - contact), -0.01] as const
const heel = curve(10, [[0, 22, -50], [0.4, 9], [0.62, 12], [1, 46, 110]])
const foot = stepper({
  duty: DUTY, z: 0.075, heel, half: 0.085, hips, knee: [0.05, -0.6, 1],
  swing: [[0.23, -2, 86, 28], [0.52, 6, 148, 36], [0.8, 12, 74, 18]],
})
const arm = swingArm({ front: 26, back: 32, bend: 92, more: 8, forward: TOP })

export const demo = defineMove('butt_kicks', {
  phases: ['run'],
  cycle: CYCLE,
  view: 72,
  bounds: [[-0.42, 0, -0.62], [0.42, 1.9, 0.5]],
  muscles: { hamstrings: 1, calves: 0.85, quads: 0.55, glutes: 0.4, abs: 0.3 },
  pose: (_, time) => {
    const t = (time + TOP) % 1
    const turn = counterTurn(t, 2, 7, TOP)
    return {
      hips: hips(t),
      pelvis: { pitch: 3, yaw: turn.pelvis },
      spine: { yaw: turn.spine },
      head: { pitch: -2, yaw: -(turn.pelvis + turn.spine) },
      legs: legsApart(foot, t),
      arms: armsApart(arm, t),
    }
  },
  expect: [
    { joint: 'knee', side: 'left', start: [118, 152], end: [5, 40] },
    { joint: 'knee', side: 'right', start: [5, 40], end: [118, 152] },
    { joint: 'hip', side: 'left', start: [-10, 25], end: [-10, 25] },
  ],
  path: false,
  Machine: () => <Floor long={1.2} wide={0.8} />,
})
