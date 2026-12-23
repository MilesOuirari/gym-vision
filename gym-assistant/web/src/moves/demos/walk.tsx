import { armsApart, bob, counterTurn, flat, legsApart, strider, swingArm } from '../../machines/shared/cardio'
import { defineMove } from '../demo'
import { MAT, Way } from '../shared_cardio'

// A brisk everyday walk: heel first, roll over the foot, push off with the toes; long easy steps,
// tall trunk, arms loose against the legs. The way runs back under the feet at 5 km/h.
const CYCLE = 1.05
const TRAVEL = 1.45
const hips = (t: number) => [0.02 * Math.sin(2 * Math.PI * (t - 0.06)), bob(t, MAT + 0.914, 0.021, 0.045), 0] as const
const foot = strider({
  ground: flat(MAT), travel: TRAVEL, duty: 0.6, touch: 0.47, strike: 17, off: 58, half: 0.07, out: 6, hips, heelOff: 0.42,
  swing: [[0.33, 7, 63, 5], [0.68, 29, 38, -3]],
})
const arm = swingArm({ front: 24, back: 24, bend: 26, more: 11, forward: 0.98, abduct: 6, turnIn: 6 })

export const demo = defineMove('walk', {
  phases: ['walk'],
  cycle: CYCLE,
  view: 72,
  bounds: [[-0.45, 0, -0.85], [0.45, 1.82, 0.85]],
  muscles: { calves: 0.95, glutes: 0.8, quads: 0.75, hamstrings: 0.5, hip_flexors: 0.45, shins: 0.4, abs: 0.2 },
  pose: (_, t) => {
    const turn = counterTurn(t, 5, 6, 0.98)
    const sway = Math.sin(2 * Math.PI * (t - 0.06))
    return {
      hips: hips(t),
      pelvis: { pitch: 3, yaw: turn.pelvis, roll: 2 * sway },
      spine: { yaw: turn.spine, roll: -2 * sway },
      head: { pitch: -2, yaw: -(turn.pelvis + turn.spine) },
      legs: legsApart(foot, t),
      arms: armsApart((u) => ({ ...arm(u), curl: 'relaxed' }), t),
    }
  },
  // the left heel lands at the start, the right one half a cycle later
  expect: [
    { joint: 'hip', side: 'left', start: [18, 40], end: [-30, 0] },
    { joint: 'hip', side: 'right', start: [-30, 0], end: [18, 40] },
    { joint: 'knee', side: 'left', start: [2, 20], end: [8, 45] },
    { joint: 'trunk', start: [-2, 8], end: [-2, 8] },
  ],
  path: false,
  Machine: () => <Way travel={TRAVEL} slabs={3} />,
})
