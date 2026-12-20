import type { RigPose } from '../../contracts/figure'
import type { AuthoredAnimation } from '../../three/rig'

// Forearm plank: a hold. Elbows under the shoulders, body in one line; only the breath moves.
const hold = (breath: number): RigPose => ({
  pelvis: { pitch: 81 },
  spine: { pitch: 1.5 * breath },
  head: { pitch: -8 + breath },
  leftShoulder: { flex: 82 - breath, abduct: 2 },
  rightShoulder: { flex: 82 - breath, abduct: 2 },
  leftElbow: 90,
  rightElbow: 90,
})

export const plank: AuthoredAnimation = {
  id: 'plank',
  durationMs: 4000,
  viewAngle: 80,
  prop: 'mat',
  rest: 'elbows',
  grip: 'fist',
  keyframes: [
    { t: 0, pose: hold(0) },
    { t: 0.25, pose: hold(0.7) },
    { t: 0.45, pose: hold(1) },
    { t: 0.75, pose: hold(0.3) },
    { t: 1, pose: hold(0) },
  ],
  muscles: { abs: 1, obliques: 0.8, lower_back: 0.4, front_delts: 0.5, glutes: 0.4, quads: 0.35, hip_flexors: 0.3 },
}
