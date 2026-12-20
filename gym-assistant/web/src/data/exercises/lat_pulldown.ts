import type { RigPose } from '../../contracts/figure'
import { type AuthoredAnimation, BODY } from '../../three/rig'

// Seated lat pull-down: wide overhand grip on a bar hanging from a high cable; the elbows are
// driven down and out until the bar is at the top of the chest, with a slight lean back.
// The hands must stay the same distance apart on the bar, so the elbow bend is worked out
// from how far the upper arm is lowered instead of being authored by eye.
const GRIP_HALF_WIDTH = 0.46
const elbowFor = (abduct: number): number => {
  const rad = Math.PI / 180
  const reach = (GRIP_HALF_WIDTH - BODY.shoulderHalf - BODY.upperArm * Math.sin(abduct * rad)) / BODY.forearm
  return 180 - Math.asin(Math.max(-1, Math.min(1, reach))) / rad - abduct
}
const pullDown = (k: number): RigPose => {
  const lean = -6 - 8 * k
  const abduct = 150 - 108 * k
  const elbow = elbowFor(abduct)
  return {
    pelvis: { pitch: lean },
    spine: { pitch: -5 * k },
    head: { pitch: -10 + 12 * k },
    leftHip: { flex: 90 + lean, abduct: 8 },
    rightHip: { flex: 90 + lean, abduct: 8 },
    leftKnee: 90,
    rightKnee: 90,
    leftShoulder: { flex: -8 + 20 * k, abduct, rotate: 90 },
    rightShoulder: { flex: -8 + 20 * k, abduct, rotate: 90 },
    leftElbow: elbow,
    rightElbow: elbow,
  }
}

export const lat_pulldown: AuthoredAnimation = {
  id: 'lat_pulldown',
  durationMs: 3200,
  viewAngle: 205,
  prop: 'cable_high',
  grip: 'overhand',
  keyframes: [
    { t: 0, pose: pullDown(0) },
    { t: 0.1, pose: pullDown(0.25) },
    { t: 0.2, pose: pullDown(0.5) },
    { t: 0.3, pose: pullDown(0.75) },
    { t: 0.4, pose: pullDown(1) },
    { t: 0.52, pose: pullDown(1) },
    { t: 0.68, pose: pullDown(0.62) },
    { t: 0.84, pose: pullDown(0.26) },
    { t: 1, pose: pullDown(0) },
  ],
  muscles: { lats: 1, mid_back: 0.7, biceps: 0.65, rear_delts: 0.5, forearms: 0.4, lower_back: 0.2 },
}
