import { Beam, Cushion, FloorBar, Handle, Tube } from '../kit'
import { defineDemo, lerpN, type V3 } from '../demo'
import { backPad, seatPad } from '../shared/body'
import { HeldDumbbells } from '../shared/gear'
import { ease, onChest, Pair } from '../shared/racks'

// Short seat, tall fixed backrest at 82°, foot pegs. Dumbbells go from ear height straight up.
const PITCH = -8
const HIPS: V3 = [0, 0.555, 0]
const sh = onChest(HIPS, PITCH, [0, 0, 0])
const PEG: V3 = [0.17, 0.14, 0.42]
const at = (k: number): V3 => [lerpN(0.46, 0.2, Math.sin((k * Math.PI) / 2) ** 1.4), sh[1] + lerpN(0.21, 0.625, k), sh[2] + lerpN(0.075, 0.03, k)]
const axis = (k: number): V3 => [1, 0, lerpN(-0.2, 0, k)]

// Curl: elbows stay under the shoulders, the hands turn from facing the thighs to palms up.
const bendOf = (k: number): number => (lerpN(12, 128, k) * Math.PI) / 180
const curlAt = (k: number): V3 => {
  const a = bendOf(k)
  return [lerpN(0.325, 0.29, ease(k, 0.65, 1)) + 0.02 * Math.sin(Math.PI * k), sh[1] - 0.285 - Math.cos(a) * 0.345, sh[2] + 0.012 + Math.sin(a) * 0.345]
}
const turnOf = (k: number): number => (lerpN(5, 90, ease(k, 0.1, 0.75)) * Math.PI) / 180
const mixTurn = (k: number, along: number, side: number): V3 => {
  const a = bendOf(k)
  return [side, Math.sin(a) * along, Math.cos(a) * along]
}
const curlAxis = (k: number): V3 => mixTurn(k, Math.cos(turnOf(k)), Math.sin(turnOf(k)))
const curlPalm = (k: number): V3 => mixTurn(k, Math.sin(turnOf(k)), -Math.cos(turnOf(k)))

function Bench() {
  return (
    <>
      <Cushion {...backPad(HIPS, PITCH, 0.37)} size={[0.28, 0.72]} name="backrest" />
      <Cushion {...seatPad(HIPS, 0.1)} size={[0.32, 0.36]} name="seat" />
      <Beam from={[0, 0.05, 0.12]} to={[0, 0.385, 0.12]} w={0.08} d={0.08} />
      <Beam from={[0, 0.378, 0.24]} to={[0, 0.378, -0.2]} w={0.08} d={0.05} face={[0, 1, 0]} />
      <Beam from={[0, 0.05, -0.46]} to={[0, 0.42, -0.2]} w={0.07} d={0.07} />
      <Beam from={[0, 0.36, -0.185]} to={[0, 1.2, -0.29]} w={0.07} d={0.06} />
      <FloorBar from={[0, -0.5]} to={[0, 0.46]} w={0.08} />
      <FloorBar from={[-0.29, -0.48]} to={[0.29, -0.48]} />
      <FloorBar from={[-0.24, 0.26]} to={[0.24, 0.26]} />
      {/* foot pegs on a short upright */}
      <Beam from={[0, 0.05, PEG[2]]} to={[0, PEG[1] - 0.02, PEG[2]]} w={0.06} d={0.06} />
      <Pair>{(s) => <Handle from={[s * 0.03, PEG[1] - 0.02, PEG[2]]} to={[s * 0.27, PEG[1] - 0.02, PEG[2]]} r={0.02} name="foot peg" />}</Pair>
      <Tube from={[-0.03, PEG[1] - 0.02, PEG[2]]} to={[0.03, PEG[1] - 0.02, PEG[2]]} r={0.026} finish="dark" />
    </>
  )
}
const legs = { foot: PEG, at: 'mid', forward: [0.15, -0.12, 1], up: [0, 1, 0.12] } as const

export const demos = [defineDemo({
  id: 'seated_dumbbell_press',
  name: { en: 'Seated dumbbell shoulder press', de: 'Schulterdrücken mit Kurzhanteln sitzend', fr: 'Développé épaules haltères assis', ar: 'ضغط الكتف بالدمبل جالسًا' },
  phases: ['press', 'lower'],
  tempo: { out: 1.3, hold: 0.3, back: 1.8, rest: 0.3 },
  view: 38,
  bounds: [[-0.65, 0, -0.6], [0.65, 1.8, 0.7]],
  muscles: { front_delts: 1, side_delts: 0.9, triceps: 0.6, upper_traps: 0.3 },
  pose: (k) => ({
    hips: HIPS, pelvis: { pitch: PITCH }, legs,
    arms: { hand: at(k), axis: axis(k), palm: [0, 0.25, 1], elbow: [1, lerpN(-0.75, -0.6, k), lerpN(0.3, 0.1, k)] },
  }),
  expect: [
    { joint: 'elbow', start: [90, 125], end: [5, 30] },
    { joint: 'shoulder', start: [45, 85], end: [155, 180] },
    { joint: 'trunk', start: [-15, 0], end: [-15, 0] },
    { joint: 'knee', start: [70, 110], end: [70, 110] },
  ],
  Machine: () => <><Bench /><HeldDumbbells at={at} axis={axis} head={0.06} /></>,
}), defineDemo({
  id: 'seated_dumbbell_curl',
  name: { en: 'Seated dumbbell curl', de: 'Bizepscurl sitzend', fr: 'Curl haltères assis', ar: 'ثني المرفقين بالدمبل جالسًا' },
  phases: ['curl', 'lower'],
  tempo: { out: 1.3, hold: 0.35, back: 1.9, rest: 0.3 },
  view: 58,
  bounds: [[-0.55, 0, -0.6], [0.55, 1.45, 0.7]],
  muscles: { biceps: 1, forearms: 0.5 },
  pose: (k) => ({
    hips: HIPS, pelvis: { pitch: PITCH }, legs,
    arms: { hand: curlAt(k), axis: curlAxis(k), palm: curlPalm(k), elbow: [0.12, -1, -0.12] },
  }),
  expect: [
    { joint: 'elbow', start: [5, 30], end: [110, 145] },
    { joint: 'shoulder', start: [0, 20], end: [0, 25] },
    { joint: 'trunk', start: [-15, 0], end: [-15, 0] },
  ],
  Machine: () => <><Bench /><HeldDumbbells at={curlAt} axis={curlAxis} head={0.055} /></>,
})]
