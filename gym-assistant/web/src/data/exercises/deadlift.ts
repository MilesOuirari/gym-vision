import type { RigPose } from '../../contracts/figure'
import type { AuthoredAnimation } from '../../three/rig'

// Conventional barbell deadlift, starting with the plates on the floor: flat back, bar close
// to the legs, hips and knees straighten together, tall at the top.
// The arms hang straight down throughout: shoulder flex = how far the chest leans forward.
const pull = (lean: number, spine: number, hip: number, knee: number, arm: number): RigPose => ({
  pelvis: { pitch: lean },
  spine: { pitch: spine },
  head: { pitch: -(lean + spine) * 0.45 },
  leftHip: { flex: hip, abduct: 4, rotate: 8 },
  rightHip: { flex: hip, abduct: 4, rotate: 8 },
  leftKnee: knee,
  rightKnee: knee,
  leftShoulder: { flex: arm, abduct: 7 },
  rightShoulder: { flex: arm, abduct: 7 },
  leftElbow: 2,
  rightElbow: 2,
})
const floor = pull(60, 5.5, 129, 81, 65.5)
const knees = pull(43, 4, 88, 50, 47)
const lockout = pull(0, -3, 0, 0, 5)

export const deadlift: AuthoredAnimation = {
  id: 'deadlift',
  durationMs: 3800,
  viewAngle: 68,
  prop: 'barbell',
  grip: 'overhand',
  pin: ['left_foot', 'right_foot'],
  keyframes: [
    { t: 0, pose: floor },
    { t: 0.2, pose: knees },
    { t: 0.42, pose: lockout },
    { t: 0.55, pose: lockout },
    { t: 0.78, pose: knees },
    { t: 1, pose: floor },
  ],
  muscles: { glutes: 1, hamstrings: 0.95, lower_back: 0.9, quads: 0.55, upper_traps: 0.5, lats: 0.45, forearms: 0.5, mid_back: 0.4, abs: 0.3 },
}
