import { BODY, lerpN, type V3 } from '../../machines/demo'
import { DEG } from '../../three/vec'
import { Floor, hipsOverKnee, palmOn } from '../body'
import { defineMove } from '../demo'

// Hands under shoulders, knees under hips. The left leg and right arm reach out until level with
// the trunk; hips stay square to the floor and the lower back does not sag.
const PITCH = 76.3
const KNEE_Z = -0.25
const HIPS = hipsOverKnee(KNEE_Z, 0)
const SH: V3 = [0, HIPS[1] + 0.458 * Math.cos(PITCH * DEG) - 0.025 * Math.sin(PITCH * DEG), HIPS[2] + 0.458 * Math.sin(PITCH * DEG) + 0.025 * Math.cos(PITCH * DEG)]
const HAND = palmOn(0.235, SH[2] + 0.08)
/** The right hand: flat on the floor under the shoulder, then swung forward to shoulder height. */
function reaching(k: number) {
  const a = 90 * k * DEG
  const down = SH[1] - 0.037
  const arm = lerpN(down, BODY.upperArm + BODY.forearm - 0.004, k)
  const wrist: V3 = [lerpN(-0.235, -0.2, k), SH[1] - arm * Math.cos(a), SH[2] + arm * Math.sin(a)]
  return { ...HAND, hand: [wrist[0], wrist[1] - 0.025, wrist[2] + 0.08] as V3, palm: [0, -1, 0] as V3, elbow: [-0.3, lerpN(0.1, -1, k), lerpN(-1, -0.1, k)] as V3 }
}

export const demo = defineMove('bird_dog', {
  phases: ['extend', 'return'],
  tempo: { out: 1.6, hold: 1, back: 1.6, rest: 0.4 },
  view: 76,
  elevation: 14,
  bounds: [[-0.4, 0, -1.2], [0.4, 0.85, 1.15]],
  works: 'left',
  path: false,
  muscles: { lower_back: 1, glutes: 0.85, abs: 0.65, hamstrings: 0.4, front_delts: 0.35, rear_delts: 0.25 },
  pose: (k) => ({
    hips: HIPS,
    pelvis: { pitch: PITCH },
    head: { pitch: -12 },
    arms: { left: HAND, right: reaching(k) },
    legs: {
      left: { flex: lerpN(PITCH, PITCH - 92, k), abduct: 1, bend: lerpN(90, 4, k), ankle: lerpN(60, 35, k) },
      right: { flex: PITCH, abduct: 1, bend: 90, ankle: 60 },
    },
  }),
  expect: [
    { joint: 'hip', side: 'left', start: [65, 95], end: [-25, -5] },
    { joint: 'knee', side: 'left', start: [80, 100], end: [0, 15] },
    { joint: 'shoulder', side: 'right', start: [60, 95], end: [145, 180] },
    { joint: 'elbow', side: 'right', start: [0, 40], end: [0, 20] },
    { joint: 'hip', side: 'right', start: [65, 95], end: [65, 95] },
    { joint: 'spine', start: [-5, 5], end: [-5, 5] },
  ],
  Machine: () => <Floor z={0.05} />,
})
