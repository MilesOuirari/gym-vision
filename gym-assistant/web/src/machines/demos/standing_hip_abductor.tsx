import { Beam, Bent, Block, Both, Cushion, FloorBar, FootPlate, Handle, Pivot, Plates, Swing, Tube } from '../kit'
import { BODY, defineDemo, type DemoPose, jointsOf, lerpN, turned, turnedDir, type V3 } from '../demo'
import { shouldersOf } from '../shared/body'
import { add, addScaled } from '../../three/vec'

// Standing on two foot plates, trunk leaning a little forward, knees soft. Plate, side pad and
// weight hang on one arm per leg that turns in line with the hip joint: both legs swing outward.
const STEP = 0.19
const HIPS: V3 = [0, STEP + 0.925, 0]
const PITCH = 28
const HIP: V3 = [BODY.hipHalf, HIPS[1], HIPS[2]]
const FOOT: V3 = [0.15, STEP, 0.07]
const OPEN = 29
const Z: V3 = [0, 0, 1]
const open = (k: number): number => lerpN(0, OPEN, k)
const SHOULDER = shouldersOf(HIPS, PITCH)
const BAR: V3 = [0, SHOULDER[1] - 0.27, SHOULDER[2] + 0.34]
const PIVOT_Z = 0.42
const MAST = 0.66

const pose = (k: number): DemoPose => {
  const a = open(k)
  const hand = (s: number): V3 => [s * 0.27, BAR[1], BAR[2]]
  return {
    hips: HIPS,
    pelvis: { pitch: PITCH },
    head: { pitch: -10 },
    legs: { foot: turned(FOOT, HIP, Z, a), up: turnedDir([0, 1, 0], Z, a), forward: [0.02, 0, 1], knee: turnedDir([0.1, 0.2, 1], Z, a) },
    arms: { hand: hand(1), axis: [1, 0, 0], palm: [0, -1, 0.3], elbow: [0.7, -1, -0.1] },
  }
}
const KNEE = jointsOf(pose(0)).left_knee as V3
const PAD: V3 = [KNEE[0] + 0.062, KNEE[1] + 0.075, KNEE[2] - 0.01]

function Arm({ s }: { s: 1 | -1 }) {
  const m = (x: number, y: number, z: number): V3 => [s * x, y, z]
  const x = 0.315
  const horn: V3 = m(0.53, HIPS[1] - 0.27, PIVOT_Z)
  return (
    <Swing pivot={m(HIP[0], HIP[1], 0)} axis={Z} angle={(k) => s * open(k)}>
      <Pivot at={m(HIP[0], HIP[1], PIVOT_Z)} axis={Z} r={0.055} width={0.09} />
      <Bent points={[m(HIP[0], HIP[1], PIVOT_Z), m(0.2, HIP[1] - 0.02, PIVOT_Z), m(x - 0.01, HIP[1] - 0.12, PIVOT_Z), m(x, KNEE[1] + 0.1, PIVOT_Z - 0.03), m(x, STEP + 0.09, PIVOT_Z - 0.08), m(x - 0.01, STEP - 0.05, PIVOT_Z - 0.18), m(x - 0.06, STEP - 0.055, 0.1), m(FOOT[0], STEP - 0.055, 0.08)]} r={0.026} finish="accent" tension={0.3} />
      {/* side pad on the outside of the leg just above the knee */}
      <Bent points={[m(x, PAD[1], PIVOT_Z - 0.03), m(x, PAD[1], PAD[2] + 0.1), m(x - 0.015, PAD[1], PAD[2] + 0.03), m(PAD[0] + 0.075, PAD[1], PAD[2])]} r={0.02} finish="accent" tension={0.3} />
      <Cushion at={m(PAD[0], PAD[1], PAD[2])} normal={[-s, 0, 0]} long={[0, 1, 0]} size={[0.19, 0.26]} thick={0.07} name="leg pad" />
      {/* foot plate */}
      <FootPlate at={m(FOOT[0], STEP, FOOT[2])} normal={[0, 1, 0]} long={Z} size={[0.13, 0.32]} />
      <Beam from={m(FOOT[0], STEP - 0.045, -0.04)} to={m(FOOT[0], STEP - 0.045, 0.19)} w={0.07} d={0.035} face={[0, 1, 0]} finish="dark" />
      {/* weight horn */}
      <Beam from={m(x, HIPS[1] - 0.27, PIVOT_Z - 0.02)} to={add(horn, [s * 0.02, 0, 0])} w={0.05} d={0.05} finish="accent" />
      <Beam from={m(x - 0.01, HIPS[1] - 0.1, PIVOT_Z)} to={m(0.48, HIPS[1] - 0.25, PIVOT_Z)} w={0.035} d={0.035} finish="accent" />
      <Plates at={addScaled(horn, Z, 0.045)} dir={Z} count={2} r={0.2} />
    </Swing>
  )
}

function Machine() {
  return (
    <>
      <Both>{(s) => <group key={s}>
        <Arm s={s} />
        {/* bearing of the arm on the front frame */}
        <Tube from={[s * HIP[0], HIP[1], PIVOT_Z]} to={[s * HIP[0], HIP[1], MAST]} r={0.026} finish="steel" />
        <Beam from={[s * 0.15, 0.05, MAST]} to={[s * 0.11, HIPS[1] + 0.1, MAST]} w={0.07} d={0.08} />
        <Bent points={[[s * 0.11, HIPS[1] + 0.08, MAST], [s * 0.12, BAR[1] - 0.05, MAST - 0.01], [s * 0.2, BAR[1] - 0.02, BAR[2] + 0.03], [s * 0.36, BAR[1] - 0.02, BAR[2] + 0.02], [s * 0.38, BAR[1], BAR[2]]]} r={0.02} tension={0.3} />
        <FloorBar from={[s * 0.15, MAST + 0.12]} to={[s * 0.15, -0.42]} />
        {/* pegs for spare plates, empty */}
        <Tube from={[s * 0.16, 0.42, MAST]} to={[s * 0.3, 0.44, MAST]} r={0.02} finish="steel" />
      </group>}</Both>
      <Beam from={[-0.13, HIP[1], MAST]} to={[0.13, HIP[1], MAST]} w={0.13} d={0.07} face={Z} />
      <Beam from={[-0.14, 0.45, MAST]} to={[0.14, 0.45, MAST]} w={0.07} d={0.06} />
      <FloorBar from={[-0.36, MAST + 0.08]} to={[0.36, MAST + 0.08]} />
      <FloorBar from={[-0.34, -0.36]} to={[0.34, -0.36]} />
      <Handle from={[-0.4, BAR[1], BAR[2]]} to={[0.4, BAR[1], BAR[2]]} />
      {/* step to climb up from behind */}
      <FootPlate at={[0, 0.13, -0.31]} normal={[0, 1, 0]} long={Z} size={[0.42, 0.18]} />
      <Block at={[0, 0.077, -0.31]} size={[0.38, 0.07, 0.15]} finish="dark" name="step" />
    </>
  )
}

export const demos = [defineDemo({
  id: 'standing_hip_abductor',
  name: { en: 'Standing hip abduction', de: 'Hüftabduktion stehend', fr: 'Abduction de hanche debout', ar: 'إبعاد الفخذين واقفًا' },
  phases: ['open', 'close'],
  tempo: { out: 1.3, hold: 0.5, back: 2 },
  view: 152,
  elevation: 12,
  bounds: [[-0.8, 0, -0.45], [0.8, 1.9, 0.84]],
  muscles: { abductors: 1, glutes: 0.85 },
  pose,
  expect: [
    { joint: 'hip_out', side: 'left', start: [-3, 12], end: [22, 42] },
    { joint: 'hip_out', side: 'right', start: [-3, 12], end: [22, 42] },
    { joint: 'knee', start: [10, 35], end: [10, 35] },
    { joint: 'trunk', start: [15, 40], end: [15, 40] },
  ],
  Machine,
})]
