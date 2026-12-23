import { lerpN, type FootOn } from '../../machines/demo'
import { DEG } from '../../three/vec'
import { Floor } from '../body'
import { defineMove } from '../demo'
import { thumb } from '../shared_legs'

// A wide stance. The weight goes over the left foot and down, heel flat, knee out over the toes;
// the right leg stays long with its heel on the floor and the toes rolling up toward the ceiling.
const L = 0.4, R = -0.52
const left: FootOn = { foot: [L, 0, 0.05], forward: [Math.sin(32 * DEG), 0, Math.cos(32 * DEG)], knee: [0.55, 0.25, 1] }
/** The right foot turning from flat (0) to standing on its heel, toes up (1). */
const right = (u: number): FootOn => {
  const a = lerpN(0, 68, u) * DEG
  const c = Math.cos(a), n = Math.sin(a)
  return {
    foot: [R, 0.026 * u, lerpN(0.24, 0.196, u)], at: 'heel',
    forward: [-0.12 * c, n, c], up: [0.12 * n, c, -n],
    knee: [0.1, lerpN(0.2, 1, u), lerpN(1, 0.15, u)],
  }
}

export const demo = defineMove('cossack_squat', {
  phases: ['lower', 'stand'],
  tempo: { out: 2, hold: 0.3, back: 1.5, rest: 0.4 },
  view: 14,
  elevation: 12,
  bounds: [[-0.8, 0, -0.55], [0.75, 1.75, 0.65]],
  muscles: { quads: 1, adductors: 0.9, glutes: 0.9, hamstrings: 0.4, calves: 0.3, abs: 0.3 },
  works: 'left',
  pose: (k) => ({
    hips: [lerpN(-0.08, 0.36, k), lerpN(0.845, 0.36, k), lerpN(0.04, -0.17, k)],
    pelvis: { pitch: lerpN(3, 30, k) },
    spine: { pitch: lerpN(0, 6, k) },
    head: { pitch: lerpN(0, -22, k) },
    legs: { left, right: right(k) },
    arms: { flex: lerpN(12, 92, k), abduct: lerpN(8, -6, k), bend: lerpN(14, 22, k), axis: thumb(lerpN(26, 114, k) - lerpN(3, 36, k)), palm: [-1, 0, 0] },
  }),
  expect: [
    { joint: 'knee', start: [0, 30], end: [110, 150] },
    { joint: 'knee', side: 'right', start: [0, 30], end: [0, 20] },
    { joint: 'hip_out', side: 'right', start: [15, 45], end: [30, 66] },
    { joint: 'trunk', start: [-3, 10], end: [20, 45] },
  ],
  path: false,
  Machine: () => <Floor z={0} long={0.9} wide={1.6} />,
})
