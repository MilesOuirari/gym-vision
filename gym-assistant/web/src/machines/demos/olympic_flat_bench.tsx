import { Beam, Block, Both } from '../kit'
import { defineDemo, lerpN, type V3 } from '../demo'
import { Bench, HeldBarbell } from '../shared/gear'
import { feetOn } from '../shared/body'

// On the back, eyes under the bar, feet flat. The bar comes down to the lower chest with the
// elbows about 50° from the trunk, then back up and slightly toward the face.
const TOP = 0.45
const HIPS: V3 = [0, TOP + 0.08, 0.06]
const bar = (k: number): V3 => [0, lerpN(1.15, 0.742, k), lerpN(-0.4, -0.235, k)]

function Machine() {
  return (
    <>
      <Bench hinge={[0, TOP, 0.1]} back={1.02} seat={0.2} width={0.29} />
      <Both>{(s) => <group key={s}>
        <Beam from={[s * 0.56, 0, -0.66]} to={[s * 0.56, 1.12, -0.66]} w={0.07} d={0.07} />
        <Beam from={[s * 0.56, 0.035, -0.86]} to={[s * 0.56, 0.035, -0.3]} w={0.07} d={0.06} face={[0, 1, 0]} />
        <Block at={[s * 0.56, 1.0, -0.6]} size={[0.06, 0.03, 0.1]} finish="accent" name="hook" />
        <Block at={[s * 0.56, 1.03, -0.555]} size={[0.06, 0.07, 0.02]} finish="accent" name="hook" />
      </group>}</Both>
      <Beam from={[-0.56, 0.035, -0.8]} to={[0.56, 0.035, -0.8]} w={0.07} d={0.06} face={[0, 1, 0]} />
      <HeldBarbell at={bar} length={2.1} plate={0.2} count={2} />
    </>
  )
}

export const demos = [defineDemo({
  id: 'bench_press',
  name: { en: 'Barbell bench press', de: 'Bankdrücken', fr: 'Développé couché', ar: 'ضغط الصدر بالبار' },
  phases: ['lower', 'press'],
  tempo: { out: 1.8, hold: 0.25, back: 1.2, rest: 0.4 },
  view: 58,
  elevation: 14,
  bounds: [[-1.05, 0, -0.9], [1.05, 1.3, 0.75]],
  muscles: { chest: 1, front_delts: 0.6, triceps: 0.7 },
  pose: (k) => ({
    hips: HIPS,
    pelvis: { pitch: -90 },
    spine: { pitch: -3 },
    head: { pitch: 4 },
    legs: { ...feetOn(0.24, 0.44, 14), knee: [0.3, 1, 0.5] },
    arms: { hand: [0.41, bar(k)[1], bar(k)[2]], axis: [1, 0, 0], palm: [0, 1, 0.35], elbow: [0.75, -0.6, 0.55] },
  }),
  expect: [
    { joint: 'elbow', start: [0, 30], end: [85, 125] },
    { joint: 'shoulder', start: [70, 100], end: [30, 70] },
  ],
  Machine,
})]
