import { Beam, Block, Cushion, FloorBar, Pivot, Tube } from '../kit'
import { defineDemo, type V3 } from '../demo'
import { HeldBarbell } from '../shared/gear'
import { feetOn } from '../shared/body'
import { BACK_SQUAT, behindBar, benchPress, Catch, LOW_BAR, Pair, squat } from '../shared/racks'

// The powerlifting competition rack: two short posts that telescope, each raised by a long lever
// jack. With the bench in place it is set low; for squats the bench is taken out and it is set high.
const X = 0.6
const SEAT = 0.44
const HIPS: V3 = [0, SEAT + 0.082, 0.05]
const press = benchPress({ hips: HIPS, pitch: -86, spine: -11, touch: [-0.15, 0.13], grip: 0.46, reachUp: 0.563, legs: { ...feetOn(0.28, 0.42, 20), knee: [0.45, 1, 0.5] } })
const lift = squat({ carry: LOW_BAR, lean: [8, 41], stance: 0.24, out: 28, deep: 0.475, grip: 0.42, arms: behindBar })

function Uprights({ z, y, safety }: { z: number; y: number; safety: number }) {
  return (
    <>
      <Pair>{(s) => <>
        {/* outer sleeve, sliding inner post, bar cradle */}
        <Beam from={[s * X, 0.04, z]} to={[s * X, y - 0.32, z]} w={0.085} d={0.085} />
        <Beam from={[s * X, y - 0.5, z]} to={[s * X, y - 0.05, z]} w={0.06} d={0.06} finish="steel" />
        <Block at={[s * X, y - 0.34, z]} size={[0.1, 0.05, 0.1]} finish="dark" />
        <Catch x={s * X} y={y} z={z + 0.02} side={1} deep={0.05} finish="accent" />
        <Beam from={[s * X, y - 0.06, z - 0.035]} to={[s * X, y + 0.13, z - 0.055]} w={0.05} d={0.02} finish="accent" name="catch" />
        {/* lever jack */}
        <Pivot at={[s * (X + 0.065), 0.3, z]} r={0.04} width={0.05} />
        <Beam from={[s * (X + 0.065), 0.3, z]} to={[s * (X + 0.09), 0.62, z - 0.62]} w={0.03} d={0.04} finish="accent" name="lever jack" />
        <Tube from={[s * (X + 0.09), 0.62, z - 0.62]} to={[s * (X + 0.1), 0.69, z - 0.755]} r={0.018} finish="touch" name="lever grip" />
        {/* short safety arm */}
        <Block at={[s * (X - 0.01), safety - 0.02, z + 0.02]} size={[0.11, 0.13, 0.12]} finish="accent" name="safety bracket" />
        <Beam from={[s * (X - 0.03), safety - 0.03, z]} to={[s * (X - 0.03), safety - 0.03, z + 0.52]} w={0.05} d={0.05} face={[0, 1, 0]} finish="accent" name="safety arm" />
        <Tube from={[s * (X - 0.03), safety - 0.02, z + 0.505]} to={[s * (X - 0.03), safety + 0.05, z + 0.505]} r={0.015} finish="accent" name="safety arm" />
        <FloorBar from={[s * X, z - 0.36]} to={[s * X, z + 0.78]} w={0.1} h={0.06} />
      </>}</Pair>
      <Beam from={[-X, 0.037, z - 0.12]} to={[X, 0.037, z - 0.12]} w={0.1} d={0.06} face={[0, 1, 0]} />
    </>
  )
}

const HOOK = press.bar(0)[1] - 0.09
const POST = -0.72
export const demos = [defineDemo({
  id: 'competition_bench_press',
  name: { en: 'Competition bench press', de: 'Wettkampf-Bankdrücken', fr: 'Développé couché de compétition', ar: 'ضغط الصدر بقواعد المنافسة' },
  phases: ['lower', 'press'],
  tempo: { out: 1.8, hold: 0.8, back: 1.2, rest: 0.5 },
  view: 56,
  elevation: 14,
  bounds: [[-1.1, 0, -1.4], [1.1, 1.3, 0.6]],
  muscles: { chest: 1, triceps: 0.7, front_delts: 0.6 },
  pose: press.pose,
  expect: [
    { joint: 'blades_back', start: [0.5, 2.5], end: [0.5, 2.5] },
    { joint: 'elbow', start: [0, 30], end: [85, 125] },
    { joint: 'shoulder', start: [70, 100], end: [30, 70] },
    { joint: 'spine', start: [-18, -5], end: [-18, -5] },
    { joint: 'knee', start: [80, 115], end: [80, 115] },
  ],
  Machine: () => (
    <>
      <Uprights z={POST} y={HOOK} safety={0.68} />
      <Cushion at={[0, SEAT, -0.4]} normal={[0, 1, 0]} long={[0, 0, 1]} size={[0.3, 1.22]} thick={0.075} />
      <Beam from={[0, SEAT - 0.115, -0.96]} to={[0, SEAT - 0.115, 0.14]} w={0.08} d={0.06} face={[0, 1, 0]} />
      <Beam from={[0, 0.05, 0.06]} to={[0, SEAT - 0.12, 0.06]} w={0.07} d={0.07} />
      <FloorBar from={[-0.2, 0.06]} to={[0.2, 0.06]} w={0.07} />
      <Beam from={[0, 0.05, -0.84]} to={[0, SEAT - 0.12, -0.84]} w={0.08} d={0.08} />
      <FloorBar from={[0, -0.84]} to={[0, 0.06]} w={0.07} />
      <HeldBarbell at={press.bar} length={2.2} plate={0.225} count={2} />
    </>
  ),
}), defineDemo({
  ...BACK_SQUAT,
  id: 'competition_squat',
  name: { en: 'Competition squat', de: 'Wettkampf-Kniebeuge', fr: 'Squat de compétition', ar: 'القرفصاء بقواعد المنافسة' },
  view: 84,
  bounds: [[-1.1, 0, -0.65], [1.1, 1.8, 1.2]],
  pose: lift.pose,
  expect: [
    { joint: 'knee', start: [0, 25], end: [105, 130] },
    { joint: 'hip', start: [0, 30], end: [100, 135] },
    { joint: 'trunk', start: [0, 18], end: [32, 52] },
    { joint: 'spine', start: [-5, 5], end: [-5, 5] },
  ],
  Machine: () => (
    <>
      <group rotation={[0, Math.PI, 0]}><Uprights z={-0.4} y={lift.bar(0)[1] - 0.06} safety={lift.bar(1)[1] - 0.03} /></group>
      <HeldBarbell at={lift.bar} length={2.2} plate={0.225} count={2} />
    </>
  ),
})]
