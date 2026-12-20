import type { RigPose } from '../../contracts/figure'
import type { AuthoredAnimation } from '../../three/rig'

// Push-up: a straight line from heels to head pivots on the toes; the hands stay where they
// are (pin) and the body is tipped until they touch the floor (rest), so only the arms are
// authored: straight at the top, elbows back at about 45° at the bottom.
const top: RigPose = {
  pelvis: { pitch: 72 },
  head: { pitch: -18 },
  leftShoulder: { flex: 78, abduct: 6, rotate: 15 },
  rightShoulder: { flex: 78, abduct: 6, rotate: 15 },
  leftElbow: 6,
  rightElbow: 6,
}
const bottom: RigPose = {
  pelvis: { pitch: 84 },
  head: { pitch: -22 },
  leftShoulder: { flex: -18, abduct: 38, rotate: 15 },
  rightShoulder: { flex: -18, abduct: 38, rotate: 15 },
  leftElbow: 98,
  rightElbow: 98,
}

export const push_up: AuthoredAnimation = {
  id: 'push_up',
  durationMs: 2800,
  viewAngle: 78,
  prop: 'mat',
  rest: 'hands',
  pin: ['left_hand', 'right_hand'],
  grip: 'open',
  keyframes: [
    { t: 0, pose: top },
    { t: 0.42, pose: bottom },
    { t: 0.5, pose: bottom },
    { t: 0.88, pose: top },
    { t: 1, pose: top },
  ],
  muscles: { chest: 1, triceps: 0.85, front_delts: 0.7, abs: 0.45, obliques: 0.25, quads: 0.2, glutes: 0.2 },
}
