import { lerpN, type FootOn } from '../../machines/demo'
import { Chair, Floor } from '../body'
import { defineMove } from '../demo'
import { thumb } from '../shared_legs'

// The instep of the back foot lies on the chair; the front foot stands far enough ahead that the
// shin leans only a little. Down until the front thigh is level, weight over the front foot, the
// trunk tipped slightly forward.
const ANKLE_Z = -0.38
const front: FootOn = { foot: [0.11, 0, 0.3], forward: [0.06, 0, 1], knee: [0.04, 0.2, 1] }
// the foot upside down: sole up, toes pointing back
const rear: FootOn = { foot: [-0.11, 0.55, ANKLE_Z - 0.05], up: [0, -0.94, 0.34], forward: [0, -0.34, -0.94], knee: [-0.02, -1, 0.35] }
const CHAIR_Z = ANKLE_Z + 0.03

export const demo = defineMove('bulgarian_split_squat', {
  phases: ['lower', 'stand'],
  tempo: { out: 1.8, hold: 0.3, back: 1.3, rest: 0.4 },
  view: 80,
  bounds: [[-0.45, 0, -0.9], [0.45, 1.85, 0.55]],
  muscles: { quads: 1, glutes: 0.9, hamstrings: 0.4, adductors: 0.45, calves: 0.3, abs: 0.25 },
  works: 'left',
  pose: (k) => ({
    hips: [0, lerpN(0.875, 0.5, k), lerpN(0.14, 0.03, k)],
    pelvis: { pitch: lerpN(6, 30, k) },
    head: { pitch: lerpN(-3, -18, k) },
    legs: { left: front, right: rear },
    arms: { flex: lerpN(4, 32, k), abduct: 8, bend: lerpN(10, 14, k), palm: [-1, 0, 0], axis: thumb(lerpN(14, 46, k) - lerpN(6, 30, k)) },
  }),
  expect: [
    { joint: 'knee', start: [5, 45], end: [85, 115] },
    { joint: 'knee', side: 'right', start: [55, 95], end: [100, 140] },
    { joint: 'trunk', start: [0, 15], end: [15, 38] },
  ],
  path: false,
  Machine: () => (
    <>
      <Floor z={0.05} long={1.0} wide={0.7} />
      <Chair z={CHAIR_Z} />
    </>
  ),
})
