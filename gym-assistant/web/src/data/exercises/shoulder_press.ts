import type { RigPose } from '../../contracts/figure'
import type { AuthoredAnimation } from '../../three/rig'

// Standing dumbbell press: from beside the ears, forearms upright, straight up until the arms
// are nearly locked out overhead.
const press = (k: number): RigPose => ({
  spine: { pitch: -3 * k },
  head: { pitch: -4 * k },
  leftHip: { abduct: 5, rotate: 8 },
  rightHip: { abduct: 5, rotate: 8 },
  leftShoulder: { flex: 25 * (1 - k), abduct: 72 + 96 * k, rotate: 64 + 22 * k },
  rightShoulder: { flex: 25 * (1 - k), abduct: 72 + 96 * k, rotate: 64 + 22 * k },
  leftElbow: 106 - 99 * k,
  rightElbow: 106 - 99 * k,
})

export const shoulder_press: AuthoredAnimation = {
  id: 'shoulder_press',
  durationMs: 3000,
  viewAngle: 25,
  prop: 'dumbbells',
  grip: 'overhand',
  keyframes: [
    { t: 0, pose: press(0) },
    { t: 0.2, pose: press(0.45) },
    { t: 0.4, pose: press(1) },
    { t: 0.5, pose: press(1) },
    { t: 0.75, pose: press(0.45) },
    { t: 1, pose: press(0) },
  ],
  muscles: { front_delts: 1, side_delts: 0.8, triceps: 0.75, upper_traps: 0.5, chest: 0.25, abs: 0.3 },
}
