import { armsApart, counterTurn, flat, legsApart, strider, swingArm } from '../../machines/shared/cardio'
import { defineMove } from '../demo'
import { bounce, MAT, Way } from '../shared_cardio'

// An easy run at 3 m/s: the foot lands close to under the body with a soft knee, the hip opens to
// push off behind, and for a moment both feet are in the air. Slight lean from the ankles, elbows
// bent, arms swinging back rather than across.
const CYCLE = 0.72
const TRAVEL = 2.16
const DUTY = 0.34
const step = CYCLE / 2, contact = DUTY * CYCLE
const hips = (t: number) => [0, MAT + 0.905 + bounce(((t * CYCLE) % step + step) % step, contact, step - contact), 0] as const
const foot = strider({
  ground: flat(MAT), travel: TRAVEL, duty: DUTY, touch: 0.34, strike: 6, off: 56, half: 0.065, out: 5, hips,
  swing: [[0.28, -4, 88, 14], [0.6, 40, 100, 4], [0.86, 38, 42, 2]],
})
const arm = swingArm({ front: 26, back: 48, bend: 92, more: 10 })

export const demo = defineMove('run', {
  phases: ['run'],
  cycle: CYCLE,
  view: 72,
  bounds: [[-0.45, 0, -0.95], [0.45, 1.85, 0.85]],
  muscles: { quads: 1, hamstrings: 0.85, calves: 0.9, glutes: 0.8, hip_flexors: 0.5, shins: 0.35, abs: 0.35 },
  pose: (_, t) => {
    const turn = counterTurn(t, 6, 8)
    return {
      hips: hips(t),
      pelvis: { pitch: 7, yaw: turn.pelvis },
      spine: { yaw: turn.spine },
      head: { pitch: -5, yaw: -(turn.pelvis + turn.spine) },
      legs: legsApart(foot, t),
      arms: armsApart(arm, t),
    }
  },
  // the left foot lands at the start, the right one half a cycle later
  expect: [
    { joint: 'knee', side: 'left', start: [10, 35], end: [50, 95] },
    { joint: 'knee', side: 'right', start: [50, 95], end: [10, 35] },
    { joint: 'hip', side: 'left', start: [18, 45], end: [-30, 15] },
    { joint: 'elbow', start: [70, 105], end: [80, 118] },
    { joint: 'trunk', start: [3, 14], end: [3, 14] },
  ],
  path: false,
  Machine: () => <Way travel={TRAVEL} slabs={4} />,
})
