import { BODY, type DemoPose, type FootOn, lerpN, type V3 } from '../../machines/demo'
import { FOOT } from '../../three/body/proportions'
import { DEG, distance } from '../../three/vec'
import { Floor, mirrorArm, palmOn, plankLine } from '../body'
import { defineMove } from '../demo'

/** Longest the leg gets: a hair short of locked. */
const LEG = BODY.thigh + BODY.shin - 0.003
/** Hips to shoulders along a straight trunk. */
const TRUNK = 0.46
/** A foot on its toes, the heel tipped over them by so many degrees: 90 would stand it on its tips. */
function toes(x: number, z: number, tip: number): { foot: FootOn; ankle: V3 } {
  const c = Math.cos(tip * DEG), s = Math.sin(tip * DEG)
  return {
    foot: { foot: [x, 0.048, z], at: 'ball', up: [0, c, s], forward: [0, -s, c], knee: [0, -1, 0.15] },
    ankle: [x, 0.048 + BODY.ankleHeight * c + FOOT.ball * s, z + BODY.ankleHeight * s - FOOT.ball * c],
  }
}
/**
 * A straight body on wide-set toes, swung sideways about them until its shoulders are `aside` to the
 * left of the middle. Both legs stay straight: each foot rolls over its toes as far as that takes.
 */
export function wideLine(shoulderY: number, aside: number, { feet = 0.2, toeZ = -1.2, head = -14 } = {}): DemoPose {
  const p = plankLine(shoulderY, { feet, toeZ, head })
  const middle = toes(0, toeZ, 64).ankle
  const far = Math.sqrt(LEG ** 2 - (p.hips[1] - middle[1]) ** 2 - (feet - BODY.hipHalf) ** 2) - 0.004
  // the legs swing, the trunk turns half as much, so that the shoulders stay square to the hands
  const swing = Math.asin(aside / (far + TRUNK / 2)), yaw = swing / 2
  const hips: V3 = [far * Math.sin(swing), p.hips[1], middle[2] + far * Math.cos(swing)]
  const leg = (s: 1 | -1): FootOn => {
    const hip: V3 = [hips[0] + s * BODY.hipHalf * Math.cos(yaw), hips[1], hips[2] - s * BODY.hipHalf * Math.sin(yaw)]
    let lo = 42, hi = 86
    for (let i = 0; i < 20; i++) { const tip = (lo + hi) / 2; if (distance(hip, toes(s * feet, toeZ, tip).ankle) > LEG) lo = tip; else hi = tip }
    return toes(s * feet, toeZ, lo).foot
  }
  return { ...p, hips, pelvis: { ...p.pelvis, yaw: yaw / DEG }, legs: { left: leg(1), right: leg(-1) } }
}

// Hands far apart. The body shifts over the left hand while it sinks, so that arm does the pushing;
// the right arm stays long and only helps: the shoulders travel on a circle about the right hand.
const HAND = palmOn(0.585, 0, { turnOut: 52, elbow: [0.6, 0.35, -1] })
const WRIST: V3 = [0.522, 0.037, -0.05]
const ARM = 0.553

function pose(k: number): DemoPose {
  const lean = lerpN(33, 66, k) * DEG
  const aside = ARM * Math.sin(lean) - (WRIST[0] - BODY.shoulderHalf)
  return {
    ...wideLine(WRIST[1] + ARM * Math.cos(lean), aside, { toeZ: -1.31, head: lerpN(-12, -18, k) }),
    arms: { left: HAND, right: { ...mirrorArm(HAND), elbow: [-0.2, 0.3, -1] } },
  }
}

export const demo = defineMove('archer_push_up', {
  phases: ['lower', 'press'],
  tempo: { out: 2.1, hold: 0.3, back: 1.5, rest: 0.4 },
  view: 28,
  elevation: 16,
  bounds: [[-0.8, 0, -1.5], [0.8, 0.85, 0.45]],
  muscles: { chest: 1, triceps: 0.85, front_delts: 0.8, abs: 0.5, obliques: 0.35, side_delts: 0.25 },
  works: 'left',
  pose,
  expect: [
    { joint: 'elbow', side: 'left', start: [0, 25], end: [90, 128] },
    { joint: 'elbow', side: 'right', start: [0, 22], end: [0, 22] },
    { joint: 'shoulder_out', side: 'right', start: [15, 45], end: [55, 85] },
    { joint: 'hip', side: 'left', start: [-8, 12], end: [-8, 12] },
    { joint: 'knee', side: 'left', start: [0, 20], end: [0, 20] },
  ],
  Machine: () => <Floor z={-0.45} wide={1.4} />,
})
