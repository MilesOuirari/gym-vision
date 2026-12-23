import { lerpN, type FootOn } from '../../machines/demo'
import { Chair, Floor } from '../body'
import { defineMove } from '../demo'
import { thumb } from '../shared_legs'

// On the left leg alone: hips reach back and touch the chair under control, then drive up again.
// The right leg stays long in front, clear of the floor; the arms reach forward as a counterweight.
const stance: FootOn = { foot: [0.05, 0, 0.1], forward: [0.1, 0, 1], knee: [0.14, 0.25, 1] }
const CHAIR_Z = -0.2

export const demo = defineMove('box_pistol', {
  phases: ['lower', 'stand'],
  tempo: { out: 2, hold: 0.35, back: 1.4, rest: 0.4 },
  view: 76,
  bounds: [[-0.45, 0, -0.75], [0.45, 1.8, 1.05]],
  muscles: { quads: 1, glutes: 0.9, hip_flexors: 0.5, hamstrings: 0.4, adductors: 0.35, calves: 0.3, abs: 0.35 },
  works: 'left',
  pose: (k) => ({
    hips: [0.03, lerpN(0.932, 0.527, k), lerpN(0.04, -0.26, k)],
    pelvis: { pitch: lerpN(2, 34, k) },
    spine: { pitch: lerpN(0, 6, k) },
    head: { pitch: lerpN(0, -24, k) },
    legs: { left: stance, right: { flex: lerpN(36, 112, k), bend: lerpN(8, 4, k), abduct: 0, ankle: 0 } },
    arms: { flex: lerpN(40, 122, k), abduct: 2, bend: 8, axis: thumb(lerpN(48, 130, k) - lerpN(2, 40, k)), palm: [-1, 0, 0] },
  }),
  expect: [
    { joint: 'knee', start: [0, 25], end: [85, 120] },
    { joint: 'knee', side: 'right', start: [0, 20], end: [0, 20] },
    { joint: 'hip', start: [-5, 20], end: [95, 130] },
    { joint: 'trunk', start: [-4, 10], end: [28, 50] },
  ],
  path: false,
  Machine: () => (
    <>
      <Floor z={0.1} long={1.1} wide={0.7} />
      <Chair z={CHAIR_Z} />
    </>
  ),
})
