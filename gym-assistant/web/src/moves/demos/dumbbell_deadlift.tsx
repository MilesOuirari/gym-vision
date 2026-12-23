import { BODY, jointsOf, lerpN, STANDING_HIP, type DemoPose, type V3 } from '../../machines/demo'
import { feetOn } from '../../machines/shared/body'
import { HeldDumbbells } from '../../machines/shared/gear'
import { Floor, shoulderOf } from '../body'
import { defineMove } from '../demo'

// Romanian: the knees soften and stay there, the hips travel back, the back stays flat and the
// dumbbells slide down the front of the legs to mid-shin on long arms. Then the hips come through.
const AXIS: V3 = [1, 0, 0]
const HEAD = 0.05
const X = 0.185
const ARM = 0.636

const body = (k: number): DemoPose => ({
  hips: [0, lerpN(STANDING_HIP - 0.008, 0.884, k), lerpN(-0.01, -0.245, k)],
  pelvis: { pitch: lerpN(2, 74, k) },
  girdle: { back: 0.012, up: -0.005 },
  head: { pitch: lerpN(0, -16, k) },
  legs: { ...feetOn(0.11, 0, 6), knee: [0.1, 0.1, 1] },
})

/** The left hand: arm long from the shoulder, the dumbbell just in front of the leg at its height. */
function hand(k: number): V3 {
  const p = body(k)
  const j = jointsOf(p)
  const s = shoulderOf(p)
  const chain = [j.left_ankle, j.left_knee, j.left_hip]
  /** z of the skin at the front of the leg at height y. */
  const front = (y: number): number => {
    const i = y < chain[1][1] ? 0 : 1
    const a = chain[i], b = chain[i + 1]
    const u = Math.min(1, Math.max(0, (y - a[1]) / (b[1] - a[1])))
    const skin = i === 0 ? lerpN(0.04, 0.052, u) : lerpN(0.066, 0.15, u)
    return a[2] + (b[2] - a[2]) * u + skin
  }
  const wide = X - BODY.shoulderHalf
  let y = s[1] - ARM
  let z = 0
  for (let i = 0; i < 8; i++) {
    z = front(y) + HEAD + 0.004
    y = s[1] - Math.sqrt(Math.max(0.04, ARM * ARM - wide * wide - (z - s[2]) ** 2))
  }
  return [X, y, z]
}

export const demo = defineMove('dumbbell_deadlift', {
  phases: ['lower', 'stand'],
  tempo: { out: 2.2, hold: 0.3, back: 1.5, rest: 0.4 },
  view: 78,
  bounds: [[-0.45, 0, -0.65], [0.45, 1.8, 0.65]],
  muscles: { hamstrings: 1, glutes: 0.9, lower_back: 0.7, forearms: 0.45, mid_back: 0.35, upper_traps: 0.3, abs: 0.3 },
  pose: (k) => ({ ...body(k), arms: { hand: hand(k), axis: AXIS, palm: [0, -0.1, -1], elbow: [0.6, 0, -1] } }),
  expect: [
    { joint: 'knee', start: [5, 22], end: [10, 35] },
    { joint: 'hip', start: [-2, 15], end: [80, 112] },
    { joint: 'trunk', start: [-3, 10], end: [62, 85] },
    { joint: 'spine', start: [-4, 4], end: [-4, 4] },
    { joint: 'elbow', start: [0, 20], end: [0, 20] },
  ],
  path: false,
  Machine: () => (
    <>
      <Floor z={0} long={1.0} wide={0.8} />
      <HeldDumbbells at={hand} axis={() => AXIS} head={HEAD} headLength={0.065} />
    </>
  ),
})
