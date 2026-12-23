import { legsApart } from '../../machines/shared/cardio'
import { Floor, palmOn } from '../body'
import { defineMove } from '../demo'
import { PALM_AHEAD, PLANK_SHOULDER, plankOn, stepper } from '../shared_cardio'

// A plank on the hands that does not move: shoulders over the wrists, hips level, while the knees
// drive in under the chest one after the other. One foot always stands.
const SHOULDER_Z = 0.5
const DUTY = 0.56
const IN = 0.78
const body = plankOn([0, PLANK_SHOULDER, SHOULDER_Z], { sag: 4, bend: 7 })
const foot = stepper({
  duty: DUTY, z: body.ball, heel: () => 66, half: 0.085, hips: () => body.hips, knee: [0.06, -0.5, 1],
  swing: [[0.24, -20, 86, 24], [0.5, 42, 131, 16], [0.76, -18, 84, 18]],
})

export const demo = defineMove('mountain_climber', {
  phases: ['drive'],
  cycle: 0.9,
  view: 74,
  elevation: 12,
  bounds: [[-0.45, 0, -1.1], [0.45, 0.85, 0.85]],
  muscles: { abs: 1, hip_flexors: 0.85, front_delts: 0.75, quads: 0.5, triceps: 0.4, obliques: 0.45, chest: 0.3, calves: 0.25 },
  pose: (_, time) => {
    const t = (time + IN) % 1
    const s = Math.cos(2 * Math.PI * (t - IN)) // +1 with the left knee in
    return {
      hips: body.hips,
      pelvis: { pitch: body.pitch, roll: 1.5 * s },
      spine: { roll: -1.5 * s },
      head: { pitch: -14 },
      legs: legsApart(foot, t),
      arms: palmOn(0.25, SHOULDER_Z + PALM_AHEAD - 0.01, { turnOut: 4 }),
    }
  },
  expect: [
    { joint: 'hip', side: 'left', start: [95, 130], end: [-8, 15] },
    { joint: 'hip', side: 'right', start: [-8, 15], end: [95, 130] },
    { joint: 'knee', side: 'left', start: [95, 135], end: [0, 20] },
    { joint: 'elbow', start: [0, 25], end: [0, 25] },
    { joint: 'trunk', start: [62, 85], end: [62, 85] },
  ],
  path: false,
  Machine: () => <Floor z={-0.15} long={2} />,
})
