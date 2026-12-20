import type { RigPose } from '../../contracts/figure'
import type { AuthoredAnimation } from '../../three/rig'

// Dumbbell curl: upper arms stay by the ribs, only the elbows bend; a small squeeze at the top.
const curl = (elbow: number, lift: number): RigPose => ({
  spine: { pitch: -lift * 0.15 },
  leftHip: { abduct: 3, rotate: 8 },
  rightHip: { abduct: 3, rotate: 8 },
  leftShoulder: { flex: 4 + lift, abduct: 9, rotate: 8 },
  rightShoulder: { flex: 4 + lift, abduct: 9, rotate: 8 },
  leftElbow: elbow,
  rightElbow: elbow,
})

export const bicep_curl: AuthoredAnimation = {
  id: 'bicep_curl',
  durationMs: 2800,
  viewAngle: 38,
  prop: 'dumbbells',
  grip: 'underhand',
  keyframes: [
    { t: 0, pose: curl(8, 0) },
    { t: 0.2, pose: curl(72, 3) },
    { t: 0.42, pose: curl(136, 9) },
    { t: 0.52, pose: curl(140, 12) },
    { t: 0.8, pose: curl(58, 2) },
    { t: 1, pose: curl(8, 0) },
  ],
  muscles: { biceps: 1, forearms: 0.55, front_delts: 0.25 },
}
