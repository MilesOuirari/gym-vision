import { Beam, Carry, Cushion, DumbbellShape, FloorBar } from '../kit'
import { defineDemo, lerpN, type V3 } from '../demo'
import { feetOn } from '../shared/body'
import { HeldDumbbells } from '../shared/gear'
import { dumbbellPress, onChest, Pair, squeeze } from '../shared/racks'

// One long pad on a low frame, nothing on it moves.
const TOP = 0.44
function FlatBench({ x = 0, z = 0 }: { x?: number; z?: number }) {
  const L = 1.2
  return (
    <group position={[x, 0, z]}>
      <Cushion at={[0, TOP, 0]} normal={[0, 1, 0]} long={[0, 0, 1]} size={[0.29, L]} thick={0.075} name="bench" />
      <Beam from={[0, TOP - 0.112, -L / 2 + 0.06]} to={[0, TOP - 0.112, L / 2 - 0.06]} w={0.08} d={0.05} face={[0, 1, 0]} />
      {[1, -1].map((e) => (
        <group key={e}>
          <Beam from={[-0.12, TOP - 0.1, e * 0.4]} to={[0.12, TOP - 0.1, e * 0.4]} w={0.05} d={0.04} face={[0, 1, 0]} />
          <Pair>{(s) => <Beam from={[s * 0.045, TOP - 0.13, e * 0.4]} to={[s * 0.17, 0.05, e * 0.47]} w={0.05} d={0.05} />}</Pair>
          <FloorBar from={[-0.23, e * 0.47]} to={[0.23, e * 0.47]} w={0.06} />
        </group>
      ))}
      <Beam from={[0, 0.03, -0.45]} to={[0, 0.03, 0.45]} w={0.05} d={0.04} face={[0, 1, 0]} />
    </group>
  )
}

const HIPS: V3 = [0, TOP + 0.082, 0.06]
const press = dumbbellPress({ hips: HIPS, pitch: -90, elbow: [0.85, -0.65, -0.5], down: 0.2, toFeet: 0.13, reachUp: 0.615, wide: 0.46, legs: { ...feetOn(0.24, 0.4, 14), knee: [0.3, 1, 0.5] } })

// Row: right knee and right hand on the bench, left foot on the floor, back flat.
const R_PITCH = 76
const R_HIPS: V3 = [0, 0.912, -0.2]
const BENCH_X = -0.17
const sh = onChest(R_HIPS, R_PITCH, [0.21835, 0, 0])
const row = (k: number): V3 => [lerpN(0.235, 0.31, k), sh[1] + lerpN(-0.655, -0.265, k), sh[2] + lerpN(0.0, -0.24, k)]

export const demos = [defineDemo({
  id: 'dumbbell_bench_press',
  name: { en: 'Dumbbell bench press', de: 'Bankdrücken mit Kurzhanteln', fr: 'Développé couché haltères', ar: 'ضغط الصدر بالدمبل' },
  phases: ['lower', 'press'],
  tempo: { out: 1.8, hold: 0.3, back: 1.2, rest: 0.35 },
  view: 56,
  elevation: 14,
  bounds: [[-0.65, 0, -0.85], [0.65, 1.3, 0.6]],
  muscles: { chest: 1, front_delts: 0.6, triceps: 0.6 },
  pose: press.pose,
  expect: [
    { joint: 'blades_back', start: [0.5, 2.5], end: [0.5, 2.5] },
    { joint: 'elbow', start: [0, 30], end: [85, 120] },
    { joint: 'shoulder', start: [75, 100], end: [35, 80] },
    { joint: 'knee', start: [75, 110], end: [75, 110] },
  ],
  Machine: () => <><FlatBench z={-0.35} /><HeldDumbbells at={press.at} axis={press.axis} head={0.062} /></>,
}), defineDemo({
  id: 'one_arm_row',
  name: { en: 'One-arm dumbbell row', de: 'Einarmiges Kurzhantelrudern', fr: 'Rowing haltère à un bras', ar: 'تجديف بالدمبل بذراع واحدة' },
  phases: ['row', 'lower'],
  tempo: { out: 1.2, hold: 0.35, back: 1.7, rest: 0.35 },
  view: 62,
  elevation: 12,
  bounds: [[-0.6, 0, -0.8], [0.6, 1.35, 0.85]],
  works: 'left',
  muscles: { lats: 1, mid_back: 0.8, rear_delts: 0.5, biceps: 0.5 },
  pose: (k) => ({
    hips: R_HIPS, pelvis: { pitch: R_PITCH }, head: { pitch: -14 }, girdle: { left: squeeze(k), right: {} },
    legs: {
      left: { foot: [0.24, 0, -0.16], forward: [0.2, 0, 1], knee: [0.15, 0, 1] },
      right: { flex: 80, abduct: 2, bend: 89, ankle: 66 },
    },
    arms: {
      left: { hand: row(k), axis: [0, 0, 1], palm: [-1, 0, 0], elbow: [0.25, 0.25, -1] },
      right: { hand: [-0.2, TOP + 0.012, 0.3], axis: [1, 0, 0], palm: [0, -1, 0], elbow: [-0.6, -0.2, -0.7], r: 0.004, curl: 'open' },
    },
  }),
  expect: [
    { joint: 'blades_back', start: [-3, -1], end: [2, 4] },
    { joint: 'elbow', start: [0, 25], end: [80, 115] },
    { joint: 'shoulder', start: [65, 95], end: [-1, 40] },
    { joint: 'trunk', start: [65, 90], end: [65, 90] },
    { joint: 'spine', start: [-5, 5], end: [-5, 5] },
    { joint: 'hip', side: 'right', start: [70, 95], end: [70, 95] },
  ],
  Machine: () => <><FlatBench x={BENCH_X} z={-0.05} /><Carry at={(k) => row(k)} along={() => [0, 0, 1]}><DumbbellShape head={0.068} /></Carry></>,
})]
