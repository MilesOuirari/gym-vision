import { Beam, Cushion, FloorBar, FootPlate, Plates } from '../kit'
import { defineDemo, lerpN, type V3 } from '../demo'
import { HeldBarbell } from '../shared/gear'
import { backPad, seatPad } from '../shared/body'
import { Catch, onChest, Pair, SpotterStep } from '../shared/racks'

// Sitting with the back against a nearly upright rest. The bar starts at the collarbones,
// passes close in front of the face and ends over the shoulders; the head moves back to let it by.
const PITCH = -9
const HIPS: V3 = [0, 0.56, 0.06]
const low = onChest(HIPS, PITCH, [0, 0.065, 0.148])
const top = onChest(HIPS, PITCH, [0, 0, 0])
const bar = (k: number): V3 => [0, lerpN(low[1], top[1] + 0.61, k), lerpN(low[2], top[2] + 0.035, k * k) + 0.02 * Math.sin(Math.PI * Math.min(1, k * 1.6))]
const X = 0.57
const POST = -0.42

function Machine() {
  return (
    <>
      <Cushion {...backPad(HIPS, PITCH, 0.36)} size={[0.3, 0.72]} name="backrest" />
      <Cushion {...seatPad(HIPS, 0.12)} size={[0.36, 0.42]} name="seat" />
      <Beam from={[0, 0.04, 0.16]} to={[0, 0.4, 0.16]} w={0.09} d={0.09} />
      <Beam from={[0, 0.38, -0.12]} to={[0, 0.38, 0.32]} w={0.08} d={0.05} face={[0, 1, 0]} />
      <Beam from={[0, 0.4, -0.12]} to={[0, 1.24, -0.27]} w={0.08} d={0.06} />
      <Beam from={[0, 1.12, POST]} to={[0, 1.12, -0.24]} w={0.07} d={0.06} face={[0, 1, 0]} />
      <Beam from={[-X, 1.12, POST]} to={[X, 1.12, POST]} w={0.08} d={0.06} face={[0, 1, 0]} />
      <FloorBar from={[0, POST]} to={[0, 0.62]} w={0.08} />
      <Pair>{(s) => <>
        <Beam from={[s * X, 0, POST]} to={[s * X, 1.72, POST]} w={0.075} d={0.075} />
        {[1.36, 1.49, 1.62].map((y) => <Catch key={y} x={s * X} y={y} z={POST + 0.09} side={1} deep={0.06} />)}
        <FloorBar from={[s * X, -0.84]} to={[s * X, 0.05]} w={0.08} />
        <Plates at={[s * (X + 0.05), 0.95, POST]} dir={[s, 0, 0]} count={2} r={0.2} />
        <Plates at={[s * (X + 0.05), 0.45, POST]} dir={[s, 0, 0]} count={2} r={0.17} />
        <FootPlate at={[s * 0.2, 0.115, 0.56]} normal={[0, 1, 0]} long={[0, 0, 1]} size={[0.2, 0.32]} />
        <Beam from={[s * 0.2, 0.05, 0.56]} to={[s * 0.2, 0.09, 0.56]} w={0.06} d={0.24} />
      </>}</Pair>
      <FloorBar from={[-0.32, 0.56]} to={[0.32, 0.56]} />
      <FloorBar from={[-X, -0.72]} to={[X, -0.72]} />
      <SpotterStep z={-0.78} y={0.24} />
      <HeldBarbell at={bar} length={2.2} plate={0.19} />
    </>
  )
}

export const demos = [defineDemo({
  id: 'seated_barbell_press',
  name: { en: 'Seated barbell shoulder press', de: 'Schulterdrücken sitzend', fr: 'Développé épaules assis', ar: 'ضغط الكتف بالبار جالسًا' },
  phases: ['press', 'lower'],
  tempo: { out: 1.4, hold: 0.3, back: 1.9, rest: 0.35 },
  view: 42,
  bounds: [[-1.1, 0, -1], [1.1, 1.85, 0.8]],
  muscles: { front_delts: 1, side_delts: 0.8, triceps: 0.7, upper_traps: 0.3 },
  pose: (k) => {
    const b = bar(k)
    return {
      hips: HIPS,
      pelvis: { pitch: PITCH },
      head: { pitch: lerpN(-6, 7, k * k) },
      legs: { foot: [0.2, 0.115, 0.5], forward: [0.2, 0, 1] },
      arms: { hand: [0.36, b[1], b[2]], axis: [1, 0, 0], palm: [0, lerpN(0.5, 0.8, k), 0.8], elbow: [lerpN(0.4, 0.9, k), -1, lerpN(0.55, 0.05, k)] },
    }
  },
  expect: [
    { joint: 'elbow', start: [110, 150], end: [5, 30] },
    { joint: 'shoulder', start: [15, 55], end: [145, 180] },
    { joint: 'trunk', start: [-15, 0], end: [-15, 0] },
    { joint: 'knee', start: [70, 110], end: [70, 110] },
  ],
  Machine,
})]
