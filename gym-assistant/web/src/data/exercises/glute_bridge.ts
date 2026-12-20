import type { RigPose } from '../../contracts/figure'
import type { AuthoredAnimation } from '../../three/rig'

// Glute bridge: lying on the back, feet flat near the hips; the hips are driven up until
// shoulders, hips and knees are in one line. The shoulders rest on the floor (rest) and the
// arms stay flat beside the body.
const bridge = (k: number): RigPose => {
  const pitch = -90 - 26.4 * k
  return {
    pelvis: { pitch },
    head: { pitch: 16 * k },
    leftHip: { flex: 55 * (1 - k), abduct: 4 },
    rightHip: { flex: 55 * (1 - k), abduct: 4 },
    leftKnee: 112 - 15.5 * k,
    rightKnee: 112 - 15.5 * k,
    leftShoulder: { flex: pitch + 84, abduct: 12 },
    rightShoulder: { flex: pitch + 84, abduct: 12 },
    leftElbow: 4,
    rightElbow: 4,
  }
}

export const glute_bridge: AuthoredAnimation = {
  id: 'glute_bridge',
  durationMs: 3000,
  viewAngle: 82,
  prop: 'mat',
  rest: 'shoulders',
  grip: 'open',
  keyframes: [
    { t: 0, pose: bridge(0) },
    { t: 0.2, pose: bridge(0.5) },
    { t: 0.4, pose: bridge(1) },
    { t: 0.55, pose: bridge(1) },
    { t: 0.8, pose: bridge(0.45) },
    { t: 1, pose: bridge(0) },
  ],
  muscles: { glutes: 1, hamstrings: 0.7, lower_back: 0.4, abs: 0.3, quads: 0.2 },
}
