import type { RigPose } from '../../contracts/figure'
import type { AuthoredAnimation } from '../../three/rig'

// Bodyweight squat: feet a little wider than the hips, toes turned out, arms reach forward
// as the hips go back and down to just below parallel.
const depth = (k: number): RigPose => ({
  pelvis: { pitch: 36 * k },
  spine: { pitch: 6 * k },
  head: { pitch: -24 * k },
  leftHip: { flex: 124 * k, abduct: 5 + 13 * k, rotate: 12 },
  rightHip: { flex: 124 * k, abduct: 5 + 13 * k, rotate: 12 },
  leftKnee: 118 * k,
  rightKnee: 118 * k,
  leftShoulder: { flex: 6 + 122 * k, abduct: 8 - 4 * k },
  rightShoulder: { flex: 6 + 122 * k, abduct: 8 - 4 * k },
  leftElbow: 8,
  rightElbow: 8,
})

export const squat: AuthoredAnimation = {
  id: 'squat',
  durationMs: 3200,
  viewAngle: 55,
  prop: 'none',
  pin: ['left_foot', 'right_foot'],
  keyframes: [
    { t: 0, pose: depth(0) },
    { t: 0.2, pose: depth(0.42) },
    { t: 0.42, pose: depth(1) },
    { t: 0.52, pose: depth(1) },
    { t: 0.78, pose: depth(0.4) },
    { t: 1, pose: depth(0) },
  ],
  muscles: { quads: 1, glutes: 0.9, hamstrings: 0.5, adductors: 0.4, lower_back: 0.4, abs: 0.3, calves: 0.25 },
}
