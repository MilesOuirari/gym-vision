import { Beam, Bent, Block, Both, Console, Cushion, FloorBar, Handle, Pivot, Swing, Tube } from '../kit'
import { CONTACT, defineDemo, type HandOn, turned, type V3 } from '../demo'
import { armsApart, CrankSet, Fan, joint2, legsApart, Link, pedalStroke, rise, Ring } from '../shared/cardio'

const HIPS: V3 = [0, 1.055, -0.26]
const CRANK: V3 = [0, 0.34, 0.03]
const FAN: V3 = [0, 0.44, 0.56]
const foot = pedalStroke({ centre: CRANK, x: 0.125 })
const SADDLE = HIPS[1] - CONTACT.hipToSeat - 0.012

// The arm levers hang on the same cranks: a rod runs from each crank to the lower end of its lever.
const PIVOT: V3 = [0, 0.66, 0.34]
const LOWER = 0.3
const ROD = 0.312
const pin = (t: number): V3 => { const a = t * 2 * Math.PI; return [0, CRANK[1] + Math.cos(a) * 0.066, CRANK[2] + Math.sin(a) * 0.066] }
const low = (t: number): V3 => joint2(pin(t), ROD, PIVOT, LOWER)
/** The levers are drawn hanging straight down. */
const swung = (t: number): number => -(rise(PIVOT, low(t)) + 90)
const GRIP: V3 = [0.24, 1.3, 0.33]
const hand = (t: number): HandOn => ({ hand: turned(GRIP, PIVOT, [1, 0, 0], swung(t)), axis: turned([1, 0.35, 0], [0, 0, 0], [1, 0, 0], swung(t)), palm: turned([0, -1, 0.35], [0, 0, 0], [1, 0, 0], swung(t)), elbow: [0.6, -1, -0.2], r: 0.018 })

function Machine() {
  return (
    <>
      <FloorBar from={[-0.29, -0.52]} to={[0.29, -0.52]} />
      <FloorBar from={[-0.29, 0.8]} to={[0.29, 0.8]} />
      <Beam from={[0, 0.07, -0.52]} to={[0, 0.07, 0.8]} w={0.08} d={0.06} face={[0, 1, 0]} />
      <Beam from={[0, 0.08, -0.32]} to={[0, 0.62, -0.13]} w={0.06} d={0.08} />
      <Beam from={[0, 0.3, 0.03]} to={[0, 0.07, 0.03]} w={0.06} d={0.08} />
      <Beam from={[0, 0.34, 0.03]} to={[0, 0.7, -0.12]} w={0.055} d={0.08} />
      <Tube from={[0, 0.62, -0.12]} to={[0, SADDLE - 0.07, -0.235]} r={0.022} finish="steel" />
      <Beam from={[0, 0.62, -0.1]} to={[0, 0.72, 0.36]} w={0.055} d={0.07} />
      <Cushion at={[0, SADDLE, -0.29]} normal={[0, 1, 0]} long={[0, 0, 1]} size={[0.22, 0.17]} thick={0.055} name="saddle" />
      <Cushion at={[0, SADDLE - 0.006, -0.14]} normal={[0, 1, 0]} long={[0, 0, 1]} size={[0.07, 0.2]} thick={0.045} name="saddle nose" />
      <Fan at={FAN} r={0.31} width={0.13} turns={2} blades={9} />
      <Both>{(s) => <group key={s}>
        <Beam from={[s * 0.1, FAN[1], FAN[2]]} to={[s * 0.1, 0.07, 0.72]} w={0.025} d={0.05} />
        <Beam from={[s * 0.1, FAN[1], FAN[2]]} to={[s * 0.1, 0.72, 0.36]} w={0.025} d={0.05} />
        <Tube from={[0, PIVOT[1], PIVOT[2]]} to={[s * 0.215, PIVOT[1], PIVOT[2]]} r={0.024} finish="frame" solid="ignore" />
        <Pivot at={[s * 0.2, PIVOT[1], PIVOT[2]]} r={0.042} width={0.05} />
        <Link from={(t) => pin(s === 1 ? t : t + 0.5)} to={(t) => low(s === 1 ? t : t + 0.5)} x={s * 0.2} w={0.018} d={0.03} finish="steel" />
        <Swing pivot={CRANK} angle={(_, t) => t * 360}>
          <Tube from={[s * 0.19, pin(s === 1 ? 0 : 0.5)[1], CRANK[2]]} to={[s * 0.215, pin(s === 1 ? 0 : 0.5)[1], CRANK[2]]} r={0.014} finish="dark" solid="ignore" />
        </Swing>
        <Swing pivot={PIVOT} angle={(_, t) => swung(s === 1 ? t : t + 0.5)}>
          <Beam from={[s * 0.2, PIVOT[1], PIVOT[2]]} to={[s * 0.2, PIVOT[1] - LOWER, PIVOT[2]]} w={0.03} d={0.045} finish="accent" solid="ignore" />
          <Bent points={[[s * 0.2, PIVOT[1], PIVOT[2]], [s * 0.2, 0.95, 0.36], [s * 0.19, 1.2, 0.34], [s * 0.18, 1.275, 0.332], [s * 0.2, 1.286, 0.33], [s * 0.3, 1.321, 0.33]]} r={0.018} finish="accent" tension={0.3} />
          <Handle from={[s * 0.175, 1.277, 0.33]} to={[s * 0.31, 1.3245, 0.33]} r={0.0195} />
        </Swing>
        <Beam from={[s * 0.06, 0.2, 0.62]} to={[s * 0.3, 0.2, 0.62]} w={0.03} d={0.03} finish="steel" solid="ignore" />
        <Tube from={[s * 0.18, 0.2, 0.62]} to={[s * 0.32, 0.2, 0.62]} r={0.024} finish="touch" />
      </group>}</Both>
      <Block at={[-0.068, 0.39, 0.29]} size={[0.03, 0.17, 0.62]} rot={[-10, 0, 0]} radius={0.014} finish="dark" name="belt guard" />
      <Ring at={[-0.085, CRANK[1], CRANK[2]]} r={0.1} tube={0.012} finish="dark" />
      <Beam from={[0, 0.7, 0.37]} to={[0, 1.2, 0.56]} w={0.05} d={0.05} />
      <Console at={[0, 1.27, 0.56]} normal={[0, 0.5, -1]} size={[0.24, 0.18]} />
      <CrankSet centre={CRANK} r={0.17} foot={foot} x={0.085} />
    </>
  )
}

export const demos = [defineDemo({
  id: 'air_bike',
  name: { en: 'Air bike, arms and legs', de: 'Air Bike mit Armen und Beinen', fr: 'Air bike, bras et jambes', ar: 'دراجة الهواء بالذراعين والساقين' },
  cycle: 0.95,
  phases: ['pedal'],
  view: 66,
  bounds: [[-0.4, 0, -0.62], [0.4, 1.76, 0.92]],
  muscles: { quads: 1, glutes: 0.8, hamstrings: 0.7, front_delts: 0.75, chest: 0.7, mid_back: 0.7, triceps: 0.5, biceps: 0.5, abs: 0.4, calves: 0.5 },
  pose: (_, t) => {
    const s = Math.sin(t * 2 * Math.PI) // left pedal in front: left handle back
    return {
      hips: HIPS,
      pelvis: { pitch: 14 },
      spine: { pitch: 4, yaw: 6 * s },
      head: { pitch: -10, yaw: -4 * s },
      legs: legsApart(foot, t),
      arms: armsApart(hand, t),
    }
  },
  expect: [
    { joint: 'knee', side: 'left', start: [85, 120], end: [20, 45] },
    { joint: 'knee', side: 'right', start: [20, 45], end: [85, 120] },
    { joint: 'trunk', start: [8, 25], end: [8, 25] },
  ],
  Machine,
})]
