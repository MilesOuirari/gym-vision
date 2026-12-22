import { Beam, Block, Both, Cable, Carry, Cushion, FloorBar, Pulley, Tube, WeightStack, stackTop } from '../kit'
import { defineDemo, lerpN, type V3 } from '../demo'
import { FootPlates, VHandle } from '../shared/back'

// On a long low bench facing the stack, feet on the slanted plates, knees soft. The trunk stays
// upright; the elbows brush past the ribs and the handle comes to the navel.
const SEAT = 0.42
const HIPS: V3 = [0, SEAT + 0.072, -0.38]
const PLATE: V3 = [0.16, 0.29, 0.515]
const PLATE_N: V3 = [0, 0.45, -1]
const LOW: V3 = [0, 0.52, 0.86] // where the cable leaves the low pulley
const TOWER = 1.12
const V = 0.055
const REACH = 0.12
const hand = (k: number): V3 => [0, lerpN(0.735, 0.665, k), lerpN(0.275, -0.2, k)]
const pull = (k: number): V3 => { const h = hand(k); return [0, h[1] - LOW[1], h[2] - LOW[2]] }
const dirOf = (k: number): V3 => { const p = pull(k); const l = Math.hypot(...p); return [0, p[1] / l, p[2] / l] }
const gripOf = (k: number): V3 => { const d = dirOf(k); return [0, -d[2], d[1]] }
const tip = (k: number): V3 => { const h = hand(k), d = dirOf(k); return [0, h[1] - d[1] * (REACH + 0.03), h[2] - d[2] * (REACH + 0.03)] }

function Machine() {
  const under = SEAT - 0.105
  return (
    <>
      <Cushion at={[0, SEAT, -0.27]} normal={[0, 1, 0]} long={[0, 0, 1]} size={[0.32, 0.98]} name="bench" />
      <Beam from={[0, under, -0.72]} to={[0, under, 0.8]} w={0.08} d={0.06} face={[0, 1, 0]} />
      <Beam from={[0, 0.05, -0.62]} to={[0, under, -0.62]} w={0.07} d={0.07} />
      <Beam from={[0, 0.05, 0.3]} to={[0, under, 0.3]} w={0.07} d={0.07} />
      <FloorBar from={[-0.27, -0.62]} to={[0.27, -0.62]} />
      <FloorBar from={[0, -0.62]} to={[0, TOWER]} />
      <FloorBar from={[-0.34, TOWER]} to={[0.34, TOWER]} />
      <FootPlates at={PLATE} normal={PLATE_N} post={0.7} size={[0.17, 0.32]} />
      <Both>{(s) => <group key={s}>
        <Beam from={[s * 0.05, under, 0.79]} to={[s * 0.05, LOW[1] + 0.04, LOW[2]]} w={0.012} d={0.07} finish="dark" />
        <Beam from={[s * 0.05, LOW[1] - 0.05, LOW[2]]} to={[s * 0.05, LOW[1] - 0.05, TOWER]} w={0.012} d={0.05} finish="dark" />
      </group>}</Both>
      <Pulley at={[0, LOW[1] - 0.055, LOW[2]]} r={0.055} />
      <Pulley at={[0, 0.14, LOW[2] + 0.09]} r={0.05} />
      <Tube from={[-0.06, 0.14, LOW[2] + 0.09]} to={[0.06, 0.14, LOW[2] + 0.09]} r={0.012} finish="steel" solid="ignore" />
      <Beam from={[0, 0.05, LOW[2] + 0.09]} to={[0, 0.1, LOW[2] + 0.09]} w={0.1} d={0.05} />
      <WeightStack at={[0, TOWER]} yaw={180} height={1.62} plates={16} chosen={7} lift={(k) => Math.hypot(...pull(k)) - Math.hypot(...pull(0))} />
      <Block at={[0, 1.62, TOWER]} size={[0.38, 0.06, 0.16]} finish="dark" />
      <Pulley at={[0, stackTop(1.62), TOWER - 0.05]} r={0.045} />
      <Cable path={(k) => [[0, stackTop(1.62) + 0.045, TOWER - 0.05], [0, stackTop(1.62), TOWER - 0.095], [0, 0.14, LOW[2] + 0.14], [0, 0.092, LOW[2] + 0.09], [0, LOW[1] - 0.055, LOW[2] + 0.055], [0, LOW[1], LOW[2]], tip(k)]} />
      <Carry at={(k) => hand(k)} along={(k) => dirOf(k)} front={(k) => gripOf(k)}><VHandle half={V} reach={REACH} /></Carry>
    </>
  )
}

export const demos = [defineDemo({
  id: 'seated_cable_row',
  name: { en: 'Seated cable row', de: 'Rudern am Kabelzug', fr: 'Tirage horizontal à la poulie', ar: 'تجديف بالكابل جالسًا' },
  phases: ['row', 'return'],
  tempo: { out: 1.2, hold: 0.5, back: 1.9 },
  view: 108,
  bounds: [[-0.45, 0, -0.8], [0.45, 1.68, 1.25]],
  muscles: { mid_back: 1, lats: 1, rear_delts: 0.5, biceps: 0.55, forearms: 0.3, lower_back: 0.25 },
  pose: (k) => ({
    hips: HIPS,
    pelvis: { pitch: lerpN(3, -4, k) },
    spine: { pitch: lerpN(2, -3, k) },
    girdle: { up: lerpN(0, -0.01, k), back: lerpN(-0.025, 0.03, k) },
    head: { pitch: 4 },
    legs: { foot: PLATE, up: PLATE_N, forward: [0.1, 1, 0.45], knee: [0.15, 1, 0.3] },
    arms: { hand: [V, hand(k)[1], hand(k)[2]], axis: gripOf(k), palm: [-1, 0, 0], elbow: [0.3, -0.7, -1] },
  }),
  expect: [
    { joint: 'elbow', start: [5, 35], end: [80, 115] },
    { joint: 'shoulder', start: [45, 80], end: [10, 45] },
    { joint: 'blades_back', start: [-5, -1], end: [1, 5] },
    { joint: 'trunk', start: [-8, 12], end: [-10, 10] },
    { joint: 'knee', start: [10, 45], end: [10, 45] },
  ],
  Machine,
})]
