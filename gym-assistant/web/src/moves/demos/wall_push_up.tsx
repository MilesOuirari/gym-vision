import { BODY, type DemoPose, type FootOn, type HandOn, lerpN } from '../../machines/demo'
import { DEG } from '../../three/vec'
import { Floor, Wall } from '../body'
import { defineMove } from '../demo'

// Standing push-up: hands flat on the wall just below shoulder height, the body one straight line
// that tips about the ankles until the face is near the wall. Hips neither sag nor stay behind.
const WALL_Z = 0.55
const FEET_Z = -0.3
const FEET: FootOn = { foot: [0.09, 0, FEET_Z], at: 'mid', forward: [0.05, 0, 1], knee: [0.05, 0.1, 1] }
const HANDS: HandOn = { hand: [0.26, 1.31, WALL_Z], axis: [1, 0, 0], palm: [0, 0, 1], flat: [0.08, 1, 0], elbow: [0.8, -1, -0.15], curl: 'open' }
const ANKLE_Z = FEET_Z - 0.05
const LEG = BODY.thigh + BODY.shin - 0.005

function pose(k: number): DemoPose {
  const lean = lerpN(13, 25.5, k)
  return {
    hips: [0, BODY.ankleHeight + LEG * Math.cos(lean * DEG), ANKLE_Z + LEG * Math.sin(lean * DEG)],
    pelvis: { pitch: lean },
    head: { pitch: lerpN(0, -8, k) },
    girdle: { back: lerpN(-0.01, 0.02, k) },
    legs: FEET,
    arms: HANDS,
  }
}

export const demo = defineMove('wall_push_up', {
  phases: ['lower', 'press'],
  tempo: { out: 1.8, hold: 0.25, back: 1.3, rest: 0.4 },
  view: 108,
  elevation: 8,
  bounds: [[-0.6, 0, -0.6], [0.6, 1.8, 0.65]],
  muscles: { chest: 1, triceps: 0.8, front_delts: 0.75, abs: 0.3, side_delts: 0.2 },
  pose,
  expect: [
    { joint: 'elbow', start: [4, 24], end: [90, 125] },
    { joint: 'trunk', start: [8, 20], end: [22, 36] },
    { joint: 'hip', start: [-8, 10], end: [-8, 10] },
    { joint: 'knee', start: [0, 14], end: [0, 14] },
  ],
  Machine: () => <><Floor z={-0.25} long={1.3} /><Wall z={WALL_Z} front={-1} /></>,
})
