import { BODY, lerpN, type V3 } from '../../machines/demo'
import { DEG } from '../../three/vec'
import { Floor, hipsOverKnee, palmOn } from '../body'
import { defineMove } from '../demo'

// Hands flat and still, arms straight. The whole body rocks from the knees so that the shoulders
// travel from behind the hands to well in front of the fingers' base and back.
const KNEE_Z = -0.25
const HAND = palmOn(0.23, 0.3)
const WRIST: V3 = [0.23, 0.037, 0.22]
const ARM = 0.553

/** The trunk pitch at which the arms stay long for this hip place. */
function pitchFor(hips: V3): number {
  let lo = 40, hi = 110
  for (let i = 0; i < 30; i++) {
    const p = (lo + hi) / 2, a = p * DEG
    const y = hips[1] + 0.458 * Math.cos(a) - 0.025 * Math.sin(a)
    const z = hips[2] + 0.458 * Math.sin(a) + 0.025 * Math.cos(a)
    if (Math.hypot(WRIST[0] - BODY.shoulderHalf, y - WRIST[1], z - WRIST[2]) > ARM) lo = p; else hi = p
  }
  return lo
}

export const demo = defineMove('wrist_rocks', {
  phases: ['hold'],
  cycle: 4,
  view: 82,
  elevation: 10,
  bounds: [[-0.4, 0, -0.75], [0.4, 0.9, 0.65]],
  muscles: { forearms: 1, front_delts: 0.25, abs: 0.2 },
  pose: (_, t) => {
    const k = (1 - Math.cos(2 * Math.PI * t)) / 2 // 0 back, 1 forward
    const thigh = lerpN(-20, 13, k)
    const hips = hipsOverKnee(KNEE_Z, thigh)
    const pitch = pitchFor(hips)
    return {
      hips,
      pelvis: { pitch },
      head: { pitch: -16 },
      arms: HAND,
      legs: { flex: pitch - thigh, abduct: 1, bend: 90 - thigh, ankle: 60 },
    }
  },
  expect: [
    { joint: 'knee', start: [95, 125], end: [65, 90] },
    { joint: 'elbow', start: [0, 25], end: [0, 25] },
    { joint: 'spine', start: [-5, 5], end: [-5, 5] },
  ],
  Machine: () => <Floor z={0.02} />,
})
