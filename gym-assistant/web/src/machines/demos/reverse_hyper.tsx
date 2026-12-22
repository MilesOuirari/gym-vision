import { Beam, Block, Both, Cushion, FloorBar, Handle, Pivot, Plates, Roller, Swing, Tube } from '../kit'
import { CONTACT, defineDemo, jointsOf, lerpN, type V3 } from '../demo'
import { frame } from '../shared/core'

// Face down on the high table, the hip joints just past its rear edge and level with the axle of
// the pendulum. The legs swing from hanging straight down up to the line of the trunk.
const HIPS: V3 = [0, 1.14, -0.16]
const LIE = 86.5 // the chest is a little deeper than the hips, so both rest on a level table
const body = frame(HIPS, LIE)
const legPitch = (k: number): number => lerpN(3, 85, k)
const LEGS = (k: number) => ({ flex: LIE - legPitch(k), bend: 5, abduct: 0, ankle: lerpN(8, 14, k) })
const ankle = jointsOf({ hips: HIPS, pelvis: { pitch: LIE }, legs: LEGS(0) }).left_ankle
const leg = frame([0, ankle[1], ankle[2]], legPitch(0) + 5)
const RR = 0.05
const ROLL = leg.at(0, 0.075, -(CONTACT.shinBack + RR - 0.016))
const turn = (k: number): number => legPitch(k) - legPitch(0)
const TOP = body.at(0, 0.3, 0.145)[1] - 0.006
const REAR = HIPS[2] + 0.085
const FRONT = REAR + 0.6
const ARM_X = 0.29
const hang = (d: number): V3 => [0, HIPS[1] + (ROLL[1] - HIPS[1]) * d, HIPS[2] + (ROLL[2] - HIPS[2]) * d]
const PEG = hang(0.66)
const GRIP: V3 = [0.235, 0.9, FRONT + 0.03]

function Machine() {
  return (
    <>
      <Cushion at={[0, TOP, (REAR + FRONT) / 2]} normal={[0, 1, 0]} long={[0, 0, 1]} size={[0.37, FRONT - REAR]} thick={0.09} />
      <Beam from={[0, TOP - 0.125, REAR + 0.03]} to={[0, TOP - 0.125, FRONT - 0.03]} w={0.24} d={0.045} face={[0, 1, 0]} />
      <Beam from={[-0.245, TOP - 0.17, FRONT - 0.06]} to={[0.245, TOP - 0.17, FRONT - 0.06]} w={0.06} d={0.06} />
      <Beam from={[-0.245, TOP - 0.17, 0.05]} to={[0.245, TOP - 0.17, 0.05]} w={0.06} d={0.06} />
      <Both>{(s) => <group key={s}>
        <Beam from={[s * 0.235, 0.05, FRONT + 0.06]} to={[s * 0.235, TOP - 0.14, FRONT - 0.06]} w={0.06} d={0.07} />
        <Beam from={[s * 0.235, 0.05, 0.36]} to={[s * 0.235, HIPS[1], HIPS[2]]} w={0.05} d={0.075} />
        <Beam from={[s * 0.235, TOP - 0.17, 0.0]} to={[s * 0.235, TOP - 0.17, FRONT - 0.04]} w={0.05} d={0.06} face={[0, 1, 0]} />
        <Pivot at={[s * 0.27, HIPS[1], HIPS[2]]} r={0.05} width={0.1} />
        <Tube from={[s * 0.235, GRIP[1], FRONT - 0.02]} to={[s * 0.235, GRIP[1], FRONT + 0.02]} r={0.016} />
        <FloorBar from={[s * 0.235, -0.42]} to={[s * 0.235, 0.64]} />
        <Handle from={[s * 0.235, GRIP[1] - 0.02, FRONT + 0.0]} to={[s * 0.235, GRIP[1] + 0.02, FRONT + 0.15]} r={0.018} />
      </group>}</Both>
      <FloorBar from={[-0.36, -0.38]} to={[0.36, -0.38]} />
      <FloorBar from={[-0.36, 0.58]} to={[0.36, 0.58]} />
      <Block at={[0, 0.2, FRONT - 0.02]} size={[0.44, 0.03, 0.14]} finish="touch" name="step" />
      <Beam from={[-0.235, 0.17, FRONT + 0.03]} to={[0.235, 0.17, FRONT + 0.03]} w={0.045} d={0.045} />
      <Swing pivot={HIPS} angle={turn}>
        <Both>{(s) => <group key={s}>
          <Beam from={[s * ARM_X, HIPS[1] + 0.03, HIPS[2]]} to={[s * ARM_X, ROLL[1] - 0.02, ROLL[2]]} w={0.035} d={0.065} finish="accent" />
          <Plates at={[s * (ARM_X + 0.045), PEG[1], PEG[2]]} dir={[s, 0, 0]} count={1} r={0.17} />
        </group>}</Both>
        <Roller from={[-0.23, ROLL[1], ROLL[2]]} to={[0.23, ROLL[1], ROLL[2]]} r={RR} />
        <Tube from={[-ARM_X, ROLL[1], ROLL[2]]} to={[ARM_X, ROLL[1], ROLL[2]]} r={0.014} finish="steel" />
      </Swing>
    </>
  )
}

export const demos = [defineDemo({
  id: 'reverse_hyperextension',
  name: { en: 'Reverse hyperextension', de: 'Umgekehrte Hyperextension', fr: 'Hyperextension inversée', ar: 'تمديد الورك العكسي' },
  phases: ['raise', 'lower'],
  tempo: { out: 1.4, hold: 0.4, back: 2, rest: 0.3 },
  view: 108,
  bounds: [[-0.45, 0, -1.2], [0.45, 1.4, 0.75]],
  muscles: { glutes: 1, lower_back: 0.8, hamstrings: 0.8 },
  pose: (k) => ({
    hips: HIPS,
    pelvis: { pitch: LIE },
    head: { pitch: -8 },
    legs: LEGS(k),
    arms: { hand: [GRIP[0], GRIP[1] + 0.003, FRONT + 0.08], axis: [0, 0.25, 1], palm: [-1, 0, 0], elbow: [0.8, -1, 0.2], r: 0.018 },
  }),
  expect: [
    { joint: 'hip', start: [70, 95], end: [-5, 12] },
    { joint: 'knee', start: [0, 12], end: [0, 12] },
    { joint: 'trunk', start: [80, 97], end: [80, 97] },
    { joint: 'spine', start: [-6, 6], end: [-6, 6] },
  ],
  Machine,
})]
