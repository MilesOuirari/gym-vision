import { armsApart, counterTurn, legsApart, swingArm } from '../../machines/shared/cardio'
import { Floor } from '../body'
import { defineMove } from '../demo'
import { bounce, curve, MAT, stepper } from '../shared_cardio'

// Running on the spot, knees to hip height: tall trunk, quick springy contacts on the balls of the
// feet, both feet off the floor between them, arms pumping against the legs.
const CYCLE = 0.72
const DUTY = 0.36
const TOP = 0.73
const step = CYCLE / 2, contact = DUTY * CYCLE
const hips = (t: number) => [0, 0.975 + MAT + bounce(((t * CYCLE) % step + step) % step, contact, step - contact), -0.015] as const
const heel = curve(10, [[0, 24, -60], [0.4, 9], [0.62, 12], [1, 44, 90]])
const foot = stepper({
  duty: DUTY, z: 0.08, heel, half: 0.085, hips,
  swing: [[0.22, 30, 82, 26], [0.57, 90, 104, 8], [0.84, 48, 62, 12]],
})
const arm = swingArm({ front: 48, back: 38, bend: 92, more: 10, forward: TOP })

export const demo = defineMove('high_knees', {
  phases: ['run'],
  cycle: CYCLE,
  view: 62,
  bounds: [[-0.42, 0, -0.5], [0.42, 1.9, 0.62]],
  muscles: { hip_flexors: 1, quads: 0.85, calves: 0.8, abs: 0.5, glutes: 0.45, hamstrings: 0.3, front_delts: 0.2 },
  pose: (_, time) => {
    const t = (time + TOP) % 1
    const turn = counterTurn(t, 4, 8, TOP)
    return {
      hips: hips(t),
      pelvis: { pitch: 1, yaw: turn.pelvis },
      spine: { yaw: turn.spine },
      head: { yaw: -(turn.pelvis + turn.spine) },
      legs: legsApart(foot, t),
      arms: armsApart(arm, t),
    }
  },
  expect: [
    { joint: 'hip', side: 'left', start: [75, 108], end: [-15, 20] },
    { joint: 'hip', side: 'right', start: [-15, 20], end: [75, 108] },
    { joint: 'knee', side: 'left', start: [80, 122], end: [5, 40] },
    { joint: 'elbow', start: [70, 110], end: [80, 120] },
  ],
  path: false,
  Machine: () => <Floor long={1.1} wide={0.8} />,
})
