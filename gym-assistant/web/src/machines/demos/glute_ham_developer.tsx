import { Beam, Block, Both, FloorBar, FootPlate, Handle, Tube } from '../kit'
import { add, addScaled } from '../../three/vec'
import { BODY, CONTACT, defineDemo, lerpN, type V3 } from '../demo'
import { trunkOf } from '../shared/body'
import { armsCrossed, chestOf, frame, RollerPair, RoundPad } from '../shared/core'

// Glute-ham raise. The feet are locked against the upright footplate, the knees press into the
// lower back of the round pads. The body stays one line from the knees up while the knees bend.
const ANKLE: V3 = [0, 0.98, -0.52]
const shinPitch = (k: number): number => lerpN(90, 94, k) // the knees sink into the pad as the body comes up
const thighPitch = (k: number): number => lerpN(86, 10, k)
const hipFlex = (k: number): number => lerpN(3, 6, k)
const kneeAt = (k: number): V3 => addScaled(ANKLE, trunkOf(shinPitch(k)).up, BODY.shin)
const hipsAt = (k: number): V3 => addScaled(kneeAt(k), trunkOf(thighPitch(k)).up, BODY.thigh)
const shin = frame(ANKLE, 90) // u forward along the shin, f down
const SOLE = -BODY.ankleHeight
const R = 0.165
const PAD: V3 = add(kneeAt(0), [0, -(R + 0.066), 0.1])
const RU = 0.105 // rollers this far up the shin from the ankle
const RR = 0.052
const BEAM_Y = 0.62

function Machine() {
  return (
    <>
      <Both>{(s) => <group key={s}>
        <RoundPad at={[s * 0.118, PAD[1], PAD[2]]} r={R} width={0.215} />
        <Tube from={[s * 0.222, PAD[1], PAD[2]]} to={[s * 0.24, PAD[1], PAD[2]]} r={0.07} finish="dark" solid="ignore" segments={32} />
        <Beam from={[s * 0.255, 0.05, PAD[2] + 0.02]} to={[s * 0.255, PAD[1] + 0.03, PAD[2]]} w={0.05} d={0.08} />
        <Tube from={[s * 0.255, 0.72, PAD[2] + 0.02]} to={[s * 0.255, 0.7, PAD[2] + 0.3]} r={0.018} />
        <Handle from={[s * 0.255, 0.7, PAD[2] + 0.3]} to={[s * 0.255, 0.86, PAD[2] + 0.33]} r={0.018} />
        <Tube from={[s * 0.28, 0.16, PAD[2] + 0.02]} to={[s * 0.37, 0.16, PAD[2] + 0.02]} r={0.016} finish="steel" />
      </group>}</Both>
      <Tube from={[-0.27, PAD[1], PAD[2]]} to={[0.27, PAD[1], PAD[2]]} r={0.025} finish="steel" solid="ignore" />
      <Beam from={[-0.255, BEAM_Y, PAD[2] + 0.02]} to={[0.255, BEAM_Y, PAD[2] + 0.02]} w={0.07} d={0.07} />
      {/* the long rail the footplate carriage slides on */}
      <Beam from={[0, BEAM_Y, PAD[2] + 0.02]} to={[0, BEAM_Y, -0.86]} w={0.08} d={0.08} face={[0, 1, 0]} />
      <Beam from={[0, 0.05, -0.8]} to={[0, BEAM_Y, -0.8]} w={0.08} d={0.08} />
      <Beam from={[0, BEAM_Y, -0.5]} to={[0, BEAM_Y, -0.74]} w={0.1} d={0.1} face={[0, 1, 0]} finish="accent" />
      <Tube from={[0.05, BEAM_Y, -0.56]} to={[0.1, BEAM_Y, -0.56]} r={0.018} finish="red" solid="ignore" />
      <Beam from={[0, BEAM_Y, ANKLE[2] + SOLE - 0.07]} to={[0, 1.14, ANKLE[2] + SOLE - 0.07]} w={0.07} d={0.06} finish="accent" />
      <FootPlate at={shin.at(0, SOLE, 0.05)} normal={[0, 0, 1]} long={[0, 1, 0]} size={[0.44, 0.36]} />
      <Beam from={[0, 1.13, ANKLE[2] + SOLE - 0.07]} to={shin.at(0, RU, -(CONTACT.shinBack + RR - 0.014))} w={0.045} d={0.045} />
      <Beam from={[0, ANKLE[1] - 0.105, ANKLE[2] + SOLE - 0.05]} to={shin.at(0, RU, CONTACT.shinFront + RR)} w={0.045} d={0.045} />
      <RollerPair at={shin.at(0, RU, -(CONTACT.shinBack + RR - 0.014))} r={RR} />
      <RollerPair at={shin.at(0, RU, CONTACT.shinFront + RR)} r={RR} />
      <FloorBar from={[0, -0.88]} to={[0, 0.3]} w={0.09} />
      <FloorBar from={[-0.36, -0.82]} to={[0.36, -0.82]} />
      <FloorBar from={[-0.42, PAD[2] + 0.04]} to={[0.42, PAD[2] + 0.04]} />
      <Block at={[0, 0.3, -0.36]} size={[0.5, 0.035, 0.24]} finish="touch" name="step" />
      <Both>{(s) => <Beam key={s} from={[s * 0.2, 0.0, -0.36]} to={[s * 0.2, 0.29, -0.36]} w={0.04} d={0.16} />}</Both>
      <Beam from={[-0.2, 0.05, -0.36]} to={[0.2, 0.05, -0.36]} w={0.05} d={0.05} />
    </>
  )
}

export const demos = [defineDemo({
  id: 'glute_ham_raise',
  name: { en: 'Glute-ham raise', de: 'Glute-Ham Raise', fr: 'Glute-ham raise', ar: 'رفع الجسم بالأرداف والخلفية' },
  phases: ['raise', 'lower'],
  tempo: { out: 1.7, hold: 0.4, back: 2.3, rest: 0.4 },
  view: 66,
  bounds: [[-0.45, 0, -0.95], [0.45, 2.25, 1.2]],
  muscles: { hamstrings: 1, glutes: 0.8, lower_back: 0.45, calves: 0.4 },
  pose: (k) => {
    const hips = hipsAt(k)
    const pelvis = thighPitch(k) + hipFlex(k)
    return {
      hips,
      pelvis: { pitch: pelvis },
      spine: { pitch: 1 },
      head: { pitch: -3 },
      legs: { flex: hipFlex(k), abduct: 0, bend: shinPitch(k) - thighPitch(k), ankle: 90 - shinPitch(k) },
      arms: armsCrossed(chestOf(hips, pelvis, 1)),
    }
  },
  expect: [
    { joint: 'knee', start: [0, 15], end: [75, 100] },
    { joint: 'hip', start: [-5, 15], end: [-5, 15] },
    { joint: 'trunk', start: [78, 100], end: [0, 25] },
    { joint: 'ankle', start: [-10, 10], end: [-10, 10] },
  ],
  Machine,
})]
