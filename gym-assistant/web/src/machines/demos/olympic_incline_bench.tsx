import { Beam, Cushion, FloorBar, Pivot, Plates } from '../kit'
import { defineDemo, type V3 } from '../demo'
import { HeldBarbell } from '../shared/gear'
import { backPad, feetOn, seatPad } from '../shared/body'
import { benchPress, Catch, Pair, SpotterStep } from '../shared/racks'

// Backrest fixed at 35°. The bar comes down to the upper chest, just below the collarbones,
// and goes straight up again; it is racked on the posts behind the head.
const PITCH = -55
const HIPS: V3 = [0, 0.54, 0.12]
const press = benchPress({ hips: HIPS, pitch: PITCH, touch: [-0.07, 0.15], head: 6, grip: 0.43, elbow: [0.8, -0.72, -0.4], legs: { ...feetOn(0.22, 0.56, 14), knee: [0.3, 0.6, 1] } })
const X = 0.57
const POST = -0.68
const RACK = press.bar(0)[1] - 0.1

function Machine() {
  return (
    <>
      <Cushion {...backPad(HIPS, PITCH, 0.37)} size={[0.3, 0.86]} name="bench back" />
      <Cushion {...seatPad(HIPS, 0.13)} size={[0.34, 0.34]} name="bench seat" />
      {/* centre frame: seat post, sloping beam under the backrest */}
      <Beam from={[0, 0.04, 0.3]} to={[0, 0.39, 0.27]} w={0.07} d={0.07} />
      <Beam from={[0, 0.365, 0.36]} to={[0, 0.365, 0.02]} w={0.07} d={0.05} face={[0, 1, 0]} />
      <Beam from={[0, 0.34, 0.12]} to={[0, 0.83, -0.58]} w={0.07} d={0.06} face={[0, 1, 0]} />
      <Beam from={[0, 0.04, -0.3]} to={[0, 0.62, -0.3]} w={0.07} d={0.07} />
      <Pivot at={[0, 0.375, 0.2]} r={0.028} width={0.1} />
      <FloorBar from={[0, POST]} to={[0, 0.32]} w={0.08} />
      <FloorBar from={[-0.3, 0.3]} to={[0.3, 0.3]} />
      <Beam from={[-X, 0.8, POST]} to={[X, 0.8, POST]} w={0.08} d={0.06} face={[0, 1, 0]} />
      <Beam from={[0, 0.8, POST]} to={[0, 0.82, -0.55]} w={0.07} d={0.06} face={[0, 1, 0]} />
      <Pair>{(s) => <>
        <Beam from={[s * X, 0, POST]} to={[s * X, 1.52, POST]} w={0.075} d={0.075} />
        {[RACK - 0.24, RACK - 0.12, RACK].map((y) => <Catch key={y} x={s * X} y={y} z={POST + 0.09} side={1} deep={0.06} />)}
        <FloorBar from={[s * X, -1.02]} to={[s * X, -0.2]} w={0.08} />
        <Plates at={[s * (X + 0.05), 0.95, POST]} dir={[s, 0, 0]} count={2} r={0.225} />
        <Plates at={[s * (X + 0.05), 0.42, POST]} dir={[s, 0, 0]} count={2} r={0.17} />
      </>}</Pair>
      <FloorBar from={[-X, -0.94]} to={[X, -0.94]} />
      <SpotterStep z={-1.02} y={0.24} />
      <HeldBarbell at={press.bar} length={2.2} plate={0.2} count={2} />
    </>
  )
}

export const demos = [defineDemo({
  id: 'incline_bench_press',
  name: { en: 'Incline bench press', de: 'Schrägbankdrücken', fr: 'Développé incliné', ar: 'ضغط الصدر المائل لأعلى' },
  phases: ['lower', 'press'],
  tempo: { out: 1.8, hold: 0.25, back: 1.2, rest: 0.4 },
  view: 58,
  elevation: 12,
  bounds: [[-1.1, 0, -1.2], [1.1, 1.6, 0.8]],
  muscles: { chest: 1, front_delts: 0.8, triceps: 0.6 },
  pose: press.pose,
  expect: [
    { joint: 'blades_back', start: [0.5, 2.5], end: [0.5, 2.5] },
    { joint: 'elbow', start: [0, 30], end: [95, 135] },
    { joint: 'shoulder', start: [110, 140], end: [40, 75] },
    { joint: 'trunk', start: [-65, -45], end: [-65, -45] },
    { joint: 'knee', start: [60, 100], end: [60, 100] },
  ],
  Machine,
})]
