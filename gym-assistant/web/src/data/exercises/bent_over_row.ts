import type { RigPose } from '../../contracts/figure'
import type { AuthoredAnimation } from '../../three/rig'

// Barbell bent-over row: hinged at the hips with a flat back, the bar is pulled from hanging
// arms to the lower ribs, elbows travelling back past the body.
const row = (k: number): RigPose => ({
  pelvis: { pitch: 48 },
  spine: { pitch: 2 - 2 * k },
  head: { pitch: -24 },
  leftHip: { flex: 70, abduct: 4, rotate: 8 },
  rightHip: { flex: 70, abduct: 4, rotate: 8 },
  leftKnee: 30,
  rightKnee: 30,
  leftShoulder: { flex: 50 - 85 * k, abduct: 6 + 22 * k, rotate: -2 * k },
  rightShoulder: { flex: 50 - 85 * k, abduct: 6 + 22 * k, rotate: -2 * k },
  leftElbow: 4 + 82 * k,
  rightElbow: 4 + 82 * k,
})

export const bent_over_row: AuthoredAnimation = {
  id: 'bent_over_row',
  durationMs: 2800,
  viewAngle: 70,
  prop: 'barbell',
  grip: 'overhand',
  keyframes: [
    { t: 0, pose: row(0) },
    { t: 0.18, pose: row(0.5) },
    { t: 0.38, pose: row(1) },
    { t: 0.5, pose: row(1) },
    { t: 0.76, pose: row(0.45) },
    { t: 1, pose: row(0) },
  ],
  muscles: { lats: 1, mid_back: 0.95, rear_delts: 0.7, biceps: 0.65, lower_back: 0.5, forearms: 0.45, upper_traps: 0.4, hamstrings: 0.3 },
}
