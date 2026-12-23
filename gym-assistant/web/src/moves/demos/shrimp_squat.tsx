import { jointsOf, lerpN, type DemoPose, type FootOn } from '../../machines/demo'
import { addScaled, normalize, sub } from '../../three/vec'
import { Floor } from '../body'
import { defineMove } from '../demo'
import { thumb } from '../shared_legs'

// The right hand holds the right foot behind. The left knee travels forward over its foot and the
// chest tips forward until the right knee touches down softly behind the left heel.
const stance: FootOn = { foot: [0.06, 0, 0.1], forward: [0.1, 0, 1], knee: [0.14, 0.25, 1] }

function pose(k: number): DemoPose {
  const pitch = lerpN(8, 38, k)
  const back = lerpN(8, 30, k) // how far the right thigh leans back from vertical
  const p: DemoPose = {
    hips: [0.04, lerpN(0.932, 0.45, k), lerpN(0.04, -0.12, k)],
    pelvis: { pitch },
    spine: { pitch: lerpN(0, 6, k) },
    head: { pitch: lerpN(-3, -30, k) },
    legs: { left: stance, right: { flex: pitch - back, bend: lerpN(148, 146, k), abduct: -1, ankle: 30 } },
  }
  const j = jointsOf(p)
  // the hand takes the foot just past the ankle, from the outside
  const along = normalize(sub(j.right_ankle, j.right_knee))
  const grip = addScaled(j.right_ankle, along, 0.035)
  return {
    ...p,
    arms: {
      left: { flex: lerpN(20, 112, k), abduct: 4, bend: 10, axis: thumb(lerpN(30, 122, k) - pitch), palm: [-1, 0, 0] },
      right: { hand: [grip[0] - 0.035, grip[1], grip[2]], axis: along, palm: [1, 0, 0], elbow: [-1, -0.2, -0.6], r: 0.032 },
    },
  }
}

export const demo = defineMove('shrimp_squat', {
  phases: ['lower', 'stand'],
  tempo: { out: 2, hold: 0.3, back: 1.5, rest: 0.4 },
  view: 100,
  bounds: [[-0.45, 0, -0.75], [0.45, 1.8, 0.85]],
  muscles: { quads: 1, glutes: 0.9, hamstrings: 0.4, adductors: 0.35, calves: 0.35, abs: 0.3, lower_back: 0.25 },
  works: 'left',
  pose,
  expect: [
    { joint: 'knee', start: [0, 25], end: [100, 140] },
    { joint: 'knee', side: 'right', start: [115, 150], end: [120, 155] },
    { joint: 'trunk', start: [0, 14], end: [28, 55] },
  ],
  path: false,
  Machine: () => <Floor z={-0.1} long={1.2} wide={0.7} />,
})
