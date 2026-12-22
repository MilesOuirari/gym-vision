import { Beam, Block, Handle, Pivot, Plates, Swing, Tube } from '../kit'
import { defineDemo, lerpN, turned, type V3 } from '../demo'
import { feetOn } from '../shared/body'
import { bentRow, JHook, Pair, POST as TUBE, Post } from '../shared/racks'

// Two long arms hinged on brackets that are pinned to the posts of a rack. The handles, and the
// hands with them, can only follow the arc around the hinge: up and toward the rack.
const X = 0.57
const ARM = 1.3 // hinge to handle
const H = 2.2
const ax: V3 = [1, 0, 0]

/** The rack stands in front of the lifter; `pivot` = height and depth of the hinges, `grip` = the handle at the start. */
function RackWithArms({ pivot, grip, angle, stop, plates }: { pivot: readonly [number, number]; grip: V3; angle: (k: number) => number; stop: number; plates: number }) {
  const [py, pz] = pivot
  const zf = pz + 0.09
  const zb = zf + 0.74
  const x = X
  const d: V3 = [0, grip[1] - py, grip[2] - pz] // hinge to handle
  const l = Math.hypot(d[1], d[2])
  const at = (sx: number, m: number): V3 => [sx, py + (d[1] * m) / l, pz + (d[2] * m) / l]
  return (
    <>
      <Pair>{(s) => <>
        <Post x={s * X} z={zf} height={H} />
        <Post x={s * X} z={zb} height={H} holes={[0.45, 0.5]} />
        <Beam from={[s * X, 0.04, zf]} to={[s * X, 0.04, zb]} w={0.07} d={0.07} face={[0, 1, 0]} />
        <Beam from={[s * X, H - 0.035, zf]} to={[s * X, H - 0.035, zb]} w={0.07} d={0.07} face={[0, 1, 0]} />
        <JHook x={s * X} y={1.62} z={zf} side={1} />
        {/* bracket pinned to the post, with the hinge on it */}
        <Block at={[s * x, py, zf]} size={[0.094, 0.26, 0.094]} finish="accent" name="bracket" />
        {[0.09, -0.09].map((o) => <Tube key={o} from={[s * (x - 0.07), py + o, zf]} to={[s * (x + 0.075), py + o, zf]} r={0.011} finish="steel" solid="ignore" name="pin" />)}
        {[1, -1].map((o) => <Block key={o} at={[s * x + o * 0.04, py, pz + 0.015]} size={[0.012, 0.12, 0.1]} finish="accent" name="hinge cheek" />)}
        {/* rubber-topped stop the arm rests on between sets */}
        <Beam from={[s * x, py - stop - 0.03, zf - 0.04]} to={[s * x, py - stop, zf - 0.22]} w={0.05} d={0.04} face={[0, 1, 0]} finish="dark" name="stop" />
        <Swing pivot={[s * x, py, pz]} axis={ax} angle={angle}>
          <Pivot at={[s * x, py, pz]} r={0.034} width={0.11} />
          <Beam from={at(s * x, 0)} to={at(s * x, l + 0.12)} w={0.06} d={0.06} face={[0, 1, 0]} finish="accent" name="lever arm" />
          <Beam from={at(s * x, l + 0.1)} to={at(s * x, l + 0.135)} w={0.066} d={0.066} face={[0, 1, 0]} finish="rubber" />
          <Tube from={[s * (x - 0.02), grip[1], grip[2]]} to={[s * (grip[0] - 0.08), grip[1], grip[2]]} r={0.013} finish="steel" solid="ignore" />
          <Handle from={[s * (grip[0] + 0.075), grip[1], grip[2]]} to={[s * (grip[0] - 0.075), grip[1], grip[2]]} />
          <Plates at={at(s * (x + TUBE / 2 + 0.03), l - 0.2)} dir={[s, 0, 0]} count={plates} r={0.2} />
        </Swing>
      </>}</Pair>
      <Beam from={[-X, H - 0.035, zf]} to={[X, H - 0.035, zf]} w={0.07} d={0.07} face={[0, 1, 0]} />
      <Beam from={[-X, H - 0.035, zb]} to={[X, H - 0.035, zb]} w={0.07} d={0.07} face={[0, 1, 0]} />
      <Beam from={[-X, 0.04, zb]} to={[X, 0.04, zb]} w={0.07} d={0.07} face={[0, 1, 0]} />
    </>
  )
}
/** Depth of the hinge for a handle at `grip` when the hinge is `py` high. */
const hingeFor = (grip: V3, py: number): number => grip[2] + Math.sqrt(ARM ** 2 - (grip[1] - py) ** 2)

// ---- standing press
const GRIP: V3 = [0.33, 1.3, 0.2]
const PIVOT: readonly [number, number] = [1.0, hingeFor(GRIP, 1.0)]
const pressAngle = (k: number): number => lerpN(0, 27.3, k) // the free end goes up and toward the rack
const press = (k: number): V3 => turned(GRIP, [0, PIVOT[0], PIVOT[1]], ax, pressAngle(k))

// ---- bent-over row on low hinges
const still = bentRow({ pitch: 50, z: 0.05 })
const LOW: V3 = [0.34, still.bar(0)[1], still.bar(0)[2]]
const R_PIVOT: readonly [number, number] = [0.72, hingeFor(LOW, 0.72)]
const rowAngle = (k: number): number => lerpN(0, 12.8, k)
const row = (k: number): V3 => turned(LOW, [0, R_PIVOT[0], R_PIVOT[1]], ax, rowAngle(k))

export const demos = [defineDemo({
  id: 'lever_press',
  name: { en: 'Standing lever arm press', de: 'Hebelarm-Drücken im Stehen', fr: 'Développé debout aux bras de levier', ar: 'ضغط أذرع الرافعة وقوفًا' },
  phases: ['press', 'lower'],
  tempo: { out: 1.2, hold: 0.3, back: 1.8, rest: 0.35 },
  view: 100,
  bounds: [[-0.95, 0, -0.6], [0.95, 2.2, 2.4]],
  muscles: { front_delts: 1, chest: 0.8, triceps: 0.7, side_delts: 0.5, abs: 0.35 },
  pose: (k) => ({
    hips: [0, 0.895, lerpN(-0.05, 0.0, k)], pelvis: { pitch: lerpN(8, 15, k) }, head: { pitch: -6 },
    legs: {
      left: { foot: [0.13, 0, 0.17], forward: [0.1, 0, 1], knee: [0.1, 0, 1] },
      right: { foot: [-0.13, 0, -0.18], forward: [-0.3, 0, 1], knee: [-0.2, 0, 1] },
    },
    arms: { hand: press(k), axis: ax, palm: [0, lerpN(0.7, 0.5, k), 1], elbow: [lerpN(0.6, 0.7, k), -1, lerpN(0.1, -0.1, k)] },
  }),
  expect: [
    { joint: 'elbow', start: [105, 150], end: [5, 35] },
    { joint: 'shoulder', start: [10, 45], end: [110, 150] },
    { joint: 'trunk', start: [0, 18], end: [8, 25] },
    { joint: 'spine', start: [-5, 5], end: [-5, 5] },
  ],
  Machine: () => <RackWithArms pivot={PIVOT} grip={GRIP} angle={pressAngle} stop={0} plates={2} />,
}), defineDemo({
  id: 'lever_row',
  name: { en: 'Bent-over lever arm row', de: 'Vorgebeugtes Hebelarm-Rudern', fr: 'Rowing penché aux bras de levier', ar: 'تجديف أذرع الرافعة بانحناء' },
  phases: ['row', 'lower'],
  tempo: { out: 1.2, hold: 0.35, back: 1.8, rest: 0.35 },
  view: 100,
  bounds: [[-0.95, 0, -0.6], [0.95, 2.2, 2.3]],
  muscles: { mid_back: 1, lats: 0.9, rear_delts: 0.5, biceps: 0.5, lower_back: 0.4 },
  pose: (k) => ({
    ...still.pose(k),
    legs: { ...feetOn(0.15, 0, 10), knee: [0.15, 0.2, 1] },
    arms: { hand: row(k), axis: ax, palm: [0, 0, -1], elbow: [0.25, 0.2, -1] },
  }),
  expect: [
    { joint: 'blades_back', start: [-3, -1], end: [2, 4] },
    { joint: 'elbow', start: [0, 30], end: [75, 115] },
    { joint: 'shoulder', start: [35, 65], end: [-1, 42] },
    { joint: 'trunk', start: [40, 62], end: [40, 62] },
    { joint: 'knee', start: [20, 50], end: [20, 50] },
  ],
  Machine: () => <RackWithArms pivot={R_PIVOT} grip={LOW} angle={rowAngle} stop={0.085} plates={2} />,
})]
