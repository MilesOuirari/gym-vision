import { STANDING_HIP } from '../../machines/demo'
import { feetOn } from '../../machines/shared/body'
import { breath, Floor, Wall } from '../body'
import { defineMove } from '../demo'

// Back flat on the wall, thighs level, shins upright: knees over the ankles, weight in the heels.
// The arms hang; hands on the thighs would take the work away.
const HIP_Y = STANDING_HIP - 0.425
const HIP_Z = -0.47
const WALL = HIP_Z - 0.092

export const demo = defineMove('wall_sit', {
  phases: ['hold'],
  cycle: 5,
  view: 74,
  bounds: [[-0.55, 0, -0.68], [0.55, 1.6, 0.3]],
  muscles: { quads: 1, glutes: 0.7, hamstrings: 0.3, adductors: 0.3, abs: 0.25, calves: 0.2 },
  pose: (_, t) => ({
    hips: [0, HIP_Y, HIP_Z],
    pelvis: { pitch: 0 },
    spine: { pitch: 0.6 * breath(t) },
    head: { pitch: -2 },
    legs: { ...feetOn(0.15, 0, 8), knee: [0.14, 0.3, 1] },
    arms: { flex: 2, abduct: 11, bend: 8, palm: [-1, 0, 0], axis: [0, 0, 1] },
  }),
  expect: [
    { joint: 'knee', start: [80, 100], end: [80, 100] },
    { joint: 'hip', start: [80, 100], end: [80, 100] },
    { joint: 'trunk', start: [-4, 6], end: [-4, 6] },
    { joint: 'ankle', start: [-10, 8], end: [-10, 8] },
  ],
  path: false,
  Machine: () => (
    <>
      <Floor z={-0.15} long={0.8} wide={0.9} />
      <Wall z={WALL} width={1.1} height={1.55} />
    </>
  ),
})
