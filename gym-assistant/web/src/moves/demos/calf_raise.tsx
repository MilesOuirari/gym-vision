import { lerpN, STANDING_HIP } from '../../machines/demo'
import { DEG } from '../../three/vec'
import { Floor } from '../body'
import { defineMove } from '../demo'

// Up onto the balls of both feet as high as the ankles go, knees straight but not locked, the body
// one upright line that rises; a pause at the top, then slowly down.
const BALL = 0.09
const lift = (deg: number): { y: number; z: number } => {
  const a = deg * DEG
  return { y: 0.02 + 0.052 * Math.cos(a) + 0.138 * Math.sin(a) - 0.072, z: 0.052 * Math.sin(a) + 0.138 * (1 - Math.cos(a)) }
}

export const demo = defineMove('calf_raise', {
  phases: ['raise', 'lower'],
  tempo: { out: 1.1, hold: 0.8, back: 1.6, rest: 0.4 },
  view: 80,
  bounds: [[-0.4, 0, -0.35], [0.4, 1.95, 0.35]],
  muscles: { calves: 1, quads: 0.2, abs: 0.15, glutes: 0.2 },
  pose: (k) => {
    const heel = lerpN(0, 42, k)
    const up = lift(heel)
    return {
      // the body follows the ankles forward, so that its weight ends over the balls of the feet
      hips: [0, STANDING_HIP - 0.004 + up.y, -0.035 + up.z * 1.15],
      pelvis: { pitch: 2 },
      head: { pitch: -1 },
      legs: { foot: [0.1, 0, BALL], at: 'ball', forward: [0.08, 0, 1], heel, knee: [0.06, 0, 1] },
      arms: { flex: 2, abduct: 8, bend: 10, palm: [-1, 0, 0], axis: [0, 0, 1] },
    }
  },
  expect: [
    { joint: 'ankle', start: [-8, 8], end: [30, 55] },
    { joint: 'knee', start: [0, 15], end: [0, 15] },
    { joint: 'trunk', start: [-4, 6], end: [-4, 6] },
  ],
  path: false,
  Machine: () => <Floor z={0} long={0.8} wide={0.7} />,
})
