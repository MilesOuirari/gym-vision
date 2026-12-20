import type { RigPose } from '../../contracts/figure'
import type { AuthoredAnimation } from '../../three/rig'

// Lateral raise: soft elbows, arms lifted out to the sides (slightly in front of the body)
// to shoulder height, lowered under control.
const raise = (k: number): RigPose => ({
  pelvis: { pitch: 3 },
  leftHip: { flex: 3, abduct: 4, rotate: 8 },
  rightHip: { flex: 3, abduct: 4, rotate: 8 },
  leftShoulder: { flex: 6 + 8 * k, abduct: 10 + 76 * k },
  rightShoulder: { flex: 6 + 8 * k, abduct: 10 + 76 * k },
  leftElbow: 12 + 4 * k,
  rightElbow: 12 + 4 * k,
})

export const lateral_raise: AuthoredAnimation = {
  id: 'lateral_raise',
  durationMs: 3000,
  viewAngle: 18,
  prop: 'dumbbells',
  grip: 'neutral',
  keyframes: [
    { t: 0, pose: raise(0) },
    { t: 0.2, pose: raise(0.5) },
    { t: 0.4, pose: raise(1) },
    { t: 0.5, pose: raise(1) },
    { t: 0.78, pose: raise(0.4) },
    { t: 1, pose: raise(0) },
  ],
  muscles: { side_delts: 1, front_delts: 0.4, upper_traps: 0.5, rear_delts: 0.3, forearms: 0.25 },
}
