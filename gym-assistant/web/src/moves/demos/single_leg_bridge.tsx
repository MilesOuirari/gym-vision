import { jointsOf, lerpN, type DemoPose, type FootOn } from '../../machines/demo'
import { DEG } from '../../three/vec'
import { Floor } from '../body'
import { defineMove } from '../demo'

// On the back, the left foot near the seat drives through the heel. The right leg stays long, its
// thigh beside the left one, so that at the top shoulders, hips and right foot make one line; the
// hips stay level.
const SHOULDER_Y = 0.125
const SHOULDER_Z = -0.46
const TRUNK = 0.458
const stance: FootOn = { foot: [0.09, 0, 0.47], forward: [0.06, 0, 1], knee: [0.05, 1, 0.3] }

function pose(k: number): DemoPose {
  const y = lerpN(0.115, 0.31, k)
  const a = Math.asin((y - SHOULDER_Y) / TRUNK)
  const base: DemoPose = {
    hips: [0, y, SHOULDER_Z + TRUNK * Math.cos(a)],
    pelvis: { pitch: -90 - a / DEG },
    head: { pitch: lerpN(4, 34, k) },
    legs: stance,
    arms: { hand: [0.34, 0.045, 0.11], axis: [1, 0, 0], palm: [0, -1, 0], elbow: [1, 0, 0], curl: 'open' },
  }
  // the right thigh keeps level with the left: the same bend at the hip
  const j = jointsOf(base)
  const t = [j.left_knee[1] - j.left_hip[1], j.left_knee[2] - j.left_hip[2]]
  const flex = Math.atan2(t[0], t[1]) / DEG - a / DEG
  return { ...base, legs: { left: stance, right: { flex, bend: 5, abduct: 0, ankle: 10 } } }
}

export const demo = defineMove('single_leg_bridge', {
  phases: ['raise', 'lower'],
  tempo: { out: 1.3, hold: 0.8, back: 1.6, rest: 0.35 },
  view: 100,
  elevation: 14,
  bounds: [[-0.45, 0, -0.85], [0.45, 0.95, 0.95]],
  muscles: { glutes: 1, hamstrings: 0.7, lower_back: 0.45, abs: 0.4, quads: 0.3, abductors: 0.35 },
  works: 'left',
  pose,
  expect: [
    { joint: 'hip', start: [30, 70], end: [-5, 20] },
    { joint: 'hip', side: 'right', start: [30, 70], end: [-5, 20] },
    { joint: 'knee', start: [90, 135], end: [70, 110] },
    { joint: 'knee', side: 'right', start: [0, 15], end: [0, 15] },
  ],
  Machine: () => <Floor z={0.02} long={1.75} wide={0.82} />,
})
