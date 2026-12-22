import { Beam, Block, Both, Cushion, FloorBar, FootPlate, Tube } from '../kit'
import { addScaled } from '../../three/vec'
import { BODY, CONTACT, defineDemo, type DemoPose, lerpN, type V3 } from '../demo'
import { trunkOf } from '../shared/body'
import { armsCrossed, chestOf, RollerPair } from '../shared/core'

// The feet are hooked under the front roller and the calves lean on the pad behind them, so the
// shins stay upright. Thighs, hips and trunk tip back together from the knees.
const SOLE = 0.062
const ANKLE: V3 = [0, SOLE + BODY.ankleHeight, 0]
const KNEE: V3 = [0, ANKLE[1] + BODY.shin, 0]
const back = (k: number): number => lerpN(-3, -66, k) // pitch of the thighs
const hip = (k: number): number => lerpN(3, 14, k)
const hipsAt = (k: number): V3 => addScaled(KNEE, trunkOf(back(k)).up, BODY.thigh)
const X = BODY.hipHalf
const pose = (k: number): DemoPose => {
  const hips = hipsAt(k)
  const pelvis = back(k) + hip(k)
  return {
    hips,
    pelvis: { pitch: pelvis },
    spine: { pitch: lerpN(0, 5, k) },
    head: { pitch: lerpN(0, 14, k) },
    legs: { flex: hip(k), abduct: 0, bend: -back(k), ankle: 0 },
    arms: armsCrossed(chestOf(hips, pelvis, lerpN(0, 5, k))),
  }
}
const CALF_Y = KNEE[1] - 0.115
const CALF_Z = -CONTACT.calf - 0.002
const ROLL: V3 = [0, SOLE + 0.145, 0.095]

function Machine() {
  return (
    <>
      <FootPlate at={[0, SOLE, 0.06]} normal={[0, 1, 0]} long={[0, 0, 1]} size={[0.44, 0.34]} />
      <Beam from={[0, 0.03, -0.3]} to={[0, 0.03, 0.36]} w={0.1} d={0.045} face={[0, 1, 0]} />
      <FloorBar from={[-0.29, 0.36]} to={[0.29, 0.36]} w={0.075} />
      <FloorBar from={[-0.33, -0.3]} to={[0.33, -0.3]} w={0.075} />
      <Both>{(s) => <Beam key={s} from={[s * 0.27, 0.03, -0.3]} to={[s * 0.25, 0.03, 0.36]} w={0.05} d={0.045} face={[0, 1, 0]} />}</Both>
      {/* foot roller on its adjustable front post */}
      <Beam from={[0, 0.03, 0.27]} to={[0, 0.3, 0.24]} w={0.055} d={0.055} />
      <Beam from={[0, 0.155, 0.255]} to={[0, 0.275, 0.243]} w={0.072} d={0.072} finish="accent" />
      <Beam from={[0, ROLL[1], 0.25]} to={ROLL} w={0.045} d={0.045} finish="accent" />
      <Tube from={[0.036, 0.235, 0.248]} to={[0.085, 0.235, 0.248]} r={0.016} finish="red" solid="ignore" />
      <RollerPair at={ROLL} r={0.045} half={X} length={0.16} />
      <Block at={ROLL} size={[0.05, 0.05, 0.05]} finish="dark" />
      {/* calf pad on its adjustable rear post */}
      <Beam from={[0, 0.03, -0.24]} to={[0, CALF_Y + 0.02, -0.2]} w={0.06} d={0.06} />
      <Beam from={[0, CALF_Y - 0.15, -0.216]} to={[0, CALF_Y + 0.03, -0.198]} w={0.078} d={0.078} finish="accent" />
      <Tube from={[0.039, CALF_Y - 0.11, -0.21]} to={[0.088, CALF_Y - 0.11, -0.21]} r={0.016} finish="red" solid="ignore" />
      <Beam from={[0, CALF_Y, -0.2]} to={[0, CALF_Y, CALF_Z - 0.07]} w={0.06} d={0.06} finish="accent" />
      <Cushion at={[0, CALF_Y, CALF_Z]} normal={[0, 0, 1]} long={[0, 1, 0]} size={[0.42, 0.13]} thick={0.075} name="calf pad" />
      <Beam from={[0, 0.05, -0.02]} to={[0, 0.3, -0.2]} w={0.035} d={0.035} />
    </>
  )
}

export const demos = [defineDemo({
  id: 'sissy_squat',
  name: { en: 'Sissy squat', de: 'Sissy Squat', fr: 'Sissy squat', ar: 'سيسي سكوات' },
  phases: ['lower', 'drive'],
  tempo: { out: 2.2, hold: 0.25, back: 1.5, rest: 0.4 },
  view: 70,
  bounds: [[-0.42, 0, -1.15], [0.42, 1.88, 0.45]],
  muscles: { quads: 1, abs: 0.4, hip_flexors: 0.4 },
  pose,
  expect: [
    { joint: 'knee', start: [0, 12], end: [55, 85] },
    { joint: 'hip', start: [-5, 10], end: [0, 22] },
    { joint: 'trunk', start: [-6, 6], end: [-62, -35] },
    { joint: 'ankle', start: [-6, 6], end: [-6, 6] },
  ],
  Machine,
})]
