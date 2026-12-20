import type { RigPose } from '../../contracts/figure'
import type { AuthoredAnimation } from '../../three/rig'

// Straight right (a cross) from a boxing stance: left foot forward, hands at the chin; the
// hips and shoulders turn into the punch and the right arm drives straight out, then snaps
// back to guard. Both feet are pinned, so the legs follow the turning hips.
const guard = { flex: 52, abduct: 14, rotate: -6 }
const stance = (turn: number, twist: number, crouch: number): RigPose => ({
  pelvis: { yaw: turn, pitch: 6 },
  spine: { yaw: twist, pitch: 6 },
  head: { yaw: -(turn + twist) * 0.8, pitch: 4 },
  leftHip: { flex: 24 + crouch, abduct: 6, rotate: -turn },
  leftKnee: 24 + crouch * 1.6,
  rightHip: { flex: -10 + crouch, abduct: 10, rotate: turn + 30 },
  rightKnee: 26 + crouch,
})
const ready: RigPose = {
  ...stance(-32, -8, 0),
  leftShoulder: guard,
  rightShoulder: guard,
  leftElbow: 132,
  rightElbow: 132,
}
const load: RigPose = {
  ...stance(-36, -12, 4),
  leftShoulder: guard,
  rightShoulder: { flex: 46, abduct: 16, rotate: -6 },
  leftElbow: 132,
  rightElbow: 136,
}
const hit: RigPose = {
  ...stance(6, 30, 2),
  leftShoulder: { flex: 46, abduct: 16, rotate: -6 },
  rightShoulder: { flex: 92, abduct: -4, rotate: 0 },
  leftElbow: 138,
  rightElbow: 4,
}

export const straight_punch: AuthoredAnimation = {
  id: 'straight_punch',
  durationMs: 1700,
  viewAngle: 62,
  prop: 'punching_bag',
  grip: 'fist',
  pin: ['left_foot', 'right_foot'],
  keyframes: [
    { t: 0, pose: ready },
    { t: 0.16, pose: load },
    { t: 0.36, pose: hit },
    { t: 0.44, pose: hit },
    { t: 0.7, pose: ready },
    { t: 1, pose: ready },
  ],
  muscles: { front_delts: 1, triceps: 0.85, chest: 0.7, obliques: 0.8, abs: 0.5, glutes: 0.4, calves: 0.35, lats: 0.3 },
}
