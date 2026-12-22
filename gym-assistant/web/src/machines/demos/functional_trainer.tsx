import { Beam, Bent, Block, Both, Tube } from '../kit'
import { type DemoPose, defineDemo, jointsOf, lerpN, mixV, type V3 } from '../demo'
import { add, addScaled, cross, DEG, mid, normalize, perpendicular } from '../../three/vec'
import { AdjustableColumn, drawn, exitAt, ringOf, Stirrup } from '../shared/cables'

// One compact frame: two stacks at the back corners, two pulleys that slide on the front, a
// multi-grip pull-up bar across the top.
const APART = 0.57
const HEIGHT = 2.2
type Side = 1 | -1
interface Use { /** Where the cable ends on each side (the machine's own +side first); null = not in use. */ end: (side: Side) => ((k: number) => V3) | null; pulley: (side: Side) => number }
/** The machine stands at `at` and faces `yaw`; its column on side s is at `columnOf`. */
const place = (at: readonly [number, number], yaw: number) => {
  const f: V3 = [Math.sin(yaw * DEG), 0, Math.cos(yaw * DEG)]
  const side: V3 = [f[2], 0, -f[0]]
  return (s: number, y: number, z: number): V3 => addScaled(addScaled([at[0], y, at[1]], f, z), side, s)
}
const columnOf = (at: readonly [number, number], yaw: number, s: Side): readonly [number, number] => { const c = place(at, yaw)(s * APART, 0, 0); return [c[0], c[2]] }

function Trainer({ at, yaw, use }: { at: readonly [number, number]; yaw: number; use: Use }) {
  const p = place(at, yaw)
  const f = normalize([Math.sin(yaw * DEG), 0, Math.cos(yaw * DEG)])
  const W = APART + 0.19
  const flat: V3 = [0, 1, 0]
  return (
    <>
      <Both>{(s) => {
        const c = columnOf(at, yaw, s)
        const end = use.end(s)
        const exit = exitAt(c, yaw, use.pulley(s))
        return (
          <group key={s}>
            <AdjustableColumn at={c} yaw={yaw} pulley={use.pulley(s)} height={HEIGHT} base={false}
              lift={(k) => (end ? drawn(exit, end(0), end(k)) : 0)} end={end ? (k) => end(k) : undefined} />
            {/* side frame with its perforated shroud */}
            <Beam from={p(s * W, 0.02, 0.2)} to={p(s * W, HEIGHT, 0.2)} w={0.06} d={0.07} face={f} />
            <Beam from={p(s * W, 0.03, -0.2)} to={p(s * W, 0.03, 0.42)} w={0.07} d={0.05} face={flat} />
            <Beam from={p(s * W, 0.03, 0.42)} to={p(s * W, 0.03, 0.46)} w={0.08} d={0.058} face={flat} finish="rubber" />
            <Block at={p(s * W, 0.8, 0)} size={[0.018, 1.45, 0.3]} rot={[0, yaw, 0]} finish="dark" name="shroud" />
            <Beam from={p(s * W, 0.02, -0.17)} to={p(s * W, HEIGHT, -0.17)} w={0.05} d={0.05} face={f} />
            <Beam from={p(s * W, HEIGHT, -0.19)} to={p(s * W, HEIGHT, 0.23)} w={0.06} d={0.05} face={flat} />
            {/* grips on the pull-up bar: angled ends and parallel handles */}
            <Bent points={[p(s * W, HEIGHT + 0.01, 0.2), p(s * W, HEIGHT + 0.02, 0.5), p(s * (W - 0.1), HEIGHT + 0.02, 0.56), p(s * 0.3, HEIGHT + 0.08, 0.56), p(0, HEIGHT + 0.08, 0.56)]} r={0.017} finish="touch" segments={70} />
            <Tube from={p(s * 0.16, HEIGHT + 0.08, 0.56)} to={p(s * 0.16, HEIGHT + 0.06, 0.24)} r={0.015} finish="touch" />
          </group>
        )
      }}</Both>
      <Beam from={p(-W, HEIGHT, -0.17)} to={p(W, HEIGHT, -0.17)} w={0.06} d={0.05} face={flat} />
      <Beam from={p(-W, 0.05, -0.17)} to={p(W, 0.05, -0.17)} w={0.06} d={0.05} face={flat} />
      <Beam from={p(-W, HEIGHT + 0.03, 0.21)} to={p(W, HEIGHT + 0.03, 0.21)} w={0.06} d={0.05} face={flat} />
      {/* shelf with spare handles between the stacks */}
      <Beam from={p(-APART + 0.2, 1.05, -0.17)} to={p(APART - 0.2, 1.05, -0.17)} w={0.14} d={0.02} face={flat} finish="dark" />
      <Beam from={p(-W, 1.03, -0.19)} to={p(W, 1.03, -0.19)} w={0.04} d={0.04} face={flat} />
    </>
  )
}
const mirror = (s: Side, v: V3): V3 => [s * v[0], v[1], v[2]]

/** Both handles, one in each hand: the cable's ends and the drawing of the handles. */
function pair(at: readonly [number, number], yaw: number, pulley: number, hand: (k: number) => V3, axis: (k: number) => V3) {
  // seen from the figure's left (+x) the machine's own side may be the other one
  const flip: Side = Math.cos(yaw * DEG) > 0 ? 1 : -1
  const exit = (sx: Side): V3 => exitAt(columnOf(at, yaw, (sx * flip) as Side), yaw, pulley)
  return () => (
    <>
      <Trainer at={at} yaw={yaw} use={{ pulley: () => pulley, end: (s) => { const sx = (s * flip) as Side; return (k) => ringOf(mirror(sx, hand(k)), exit(sx), 0.17) } }} />
      <Both>{(sx) => <Stirrup key={sx} at={(k) => mirror(sx, hand(k))} axis={(k) => mirror(sx, axis(k))} to={exit(sx)} />}</Both>
    </>
  )
}

// ---- press: facing away, pulleys at chest height, split stance
const pressHand = (k: number): V3 => mixV([0.385, 1.2, 0.345], [0.12, 1.25, 0.684], k)
const PRESS_AT = [0, -1.02] as const

// ---- row: facing the machine, pulleys at chest height
const rowHand = (k: number): V3 => mixV([0.225, 1.2, 0.645], [0.255, 1.085, 0.195], k)
const ROW_AT = [0, 1.62] as const

// ---- wood chop: side-on, one pulley high on the left; hips and trunk turn, the arms only guide
const CHOP_PULLEY = 1.95
const CHOP_AT = [1.62, 0.52] as const
const CHOP_YAW = -90
const CHOP_SIDE: Side = -1
const chopBody = (k: number): DemoPose => ({
  hips: [lerpN(0.05, -0.06, k), lerpN(0.885, 0.835, k), -0.04],
  pelvis: { pitch: lerpN(3, 14, k), yaw: lerpN(26, -24, k) },
  spine: { pitch: lerpN(0, 8, k), yaw: lerpN(30, -30, k) },
  head: { yaw: lerpN(4, -4, k) },
  legs: {
    left: { foot: [0.27, lerpN(0, 0.03, k), 0.02], at: 'ball', up: [0, 1, 0], forward: [lerpN(0.45, -0.25, k), 0, 1], knee: [lerpN(0.4, 0, k), 0.2, 1] },
    right: { foot: [-0.27, 0, 0.02], at: 'ball', forward: [lerpN(0.1, -0.45, k), 0, 1], knee: [lerpN(0, -0.45, k), 0.2, 1] },
  },
})
const chopDir = (k: number): V3 => {
  const y = lerpN(58, -58, k) * DEG, e = lerpN(30, -46, k) * DEG
  return [Math.sin(y) * Math.cos(e), Math.sin(e), Math.cos(y) * Math.cos(e)]
}
const chopHand = (k: number): V3 => {
  const j = jointsOf(chopBody(k))
  return addScaled(mid(j.left_shoulder as V3, j.right_shoulder as V3), chopDir(k), 0.575)
}
const chopAxis = (k: number): V3 => perpendicular([0, 1, 0], chopDir(k))
const CHOP_EXIT = exitAt(columnOf(CHOP_AT, CHOP_YAW, CHOP_SIDE), CHOP_YAW, CHOP_PULLEY)

export const demos = [
  defineDemo({
    id: 'standing_chest_press',
    name: { en: 'Standing cable chest press', de: 'Brustpresse stehend am Kabelzug', fr: 'Développé debout à la poulie', ar: 'ضغط الصدر واقفًا بالكابل' },
    phases: ['push', 'return'],
    view: 48,
    bounds: [[-0.85, 0, -1.25], [0.85, 2.3, 0.78]],
    muscles: { chest: 1, front_delts: 0.65, triceps: 0.6, abs: 0.35, side_delts: 0.2 },
    pose: (k) => ({
      hips: [0, 0.895, -0.03],
      pelvis: { pitch: 10 },
      head: { pitch: -5 },
      legs: {
        left: { foot: [0.12, 0, 0.27], forward: [0.1, 0, 1], knee: [0.12, 0.2, 1] },
        right: { foot: [-0.13, 0.035, -0.4], at: 'ball', up: [0, 0.87, 0.5], forward: [-0.12, -0.5, 0.87], knee: [-0.12, 0.1, 1] },
      },
      arms: { hand: pressHand(k), axis: [1, 0.12, 0], palm: [0, -0.15, 1], elbow: mixV([0.85, -0.55, -0.8], [0.9, -0.6, -0.2], k) },
    }),
    expect: [
      { joint: 'elbow', start: [85, 125], end: [5, 35] },
      { joint: 'shoulder', start: [25, 65], end: [65, 100] },
      { joint: 'trunk', start: [4, 22], end: [4, 22] },
    ],
    Machine: pair(PRESS_AT, 0, 1.28, pressHand, () => [1, 0.12, 0]),
  }),
  defineDemo({
    id: 'standing_row',
    name: { en: 'Standing cable row', de: 'Rudern stehend am Kabelzug', fr: 'Tirage debout à la poulie', ar: 'السحب الأفقي واقفًا بالكابل' },
    phases: ['pull', 'return'],
    view: 118,
    bounds: [[-0.85, 0, -0.45], [0.85, 2.3, 1.85]],
    muscles: { mid_back: 1, lats: 0.75, rear_delts: 0.55, biceps: 0.6, forearms: 0.3, abs: 0.25 },
    pose: (k) => ({
      hips: [0, 0.905, -0.05],
      pelvis: { pitch: lerpN(6, 2, k) },
      girdle: { back: lerpN(-0.02, 0.03, k) },
      arms: { hand: rowHand(k), axis: [0.1, 1, 0.2], palm: [-1, 0, 0], elbow: [0.25, -0.8, -1] },
      legs: { foot: [0.15, 0, 0], forward: [0.18, 0, 1], knee: [0.2, 0.2, 1] },
    }),
    expect: [
      { joint: 'elbow', start: [0, 30], end: [85, 125] },
      { joint: 'shoulder', start: [60, 95], end: [10, 50] },
      { joint: 'blades_back', start: [-4, -1], end: [2, 4] },
      { joint: 'trunk', start: [0, 18], end: [-5, 14] },
      { joint: 'knee', start: [15, 45], end: [15, 45] },
    ],
    Machine: pair(ROW_AT, 180, 1.2, rowHand, () => [0.1, 1, 0.2]),
  }),
  defineDemo({
    id: 'wood_chop',
    name: { en: 'Cable wood chop', de: 'Holzhacker am Kabelzug', fr: 'Bûcheron à la poulie', ar: 'حركة الحطّاب بالكابل' },
    phases: ['twist', 'return'],
    tempo: { out: 1.3, hold: 0.35, back: 1.9, rest: 0.4 },
    view: 8,
    bounds: [[-0.7, 0, -0.45], [1.9, 2.3, 1.35]],
    muscles: { obliques: 1, abs: 0.8, glutes: 0.4, front_delts: 0.4, lats: 0.35, quads: 0.25 },
    pose: (k) => {
      const d = chopDir(k), a = chopAxis(k), h = chopHand(k)
      const out = normalize(cross(a, d)) // to the figure's left, seen along the arms
      const inn: V3 = [-out[0], -out[1], -out[2]]
      return {
        ...chopBody(k),
        arms: {
          left: { hand: addScaled(h, a, 0.03), axis: a, palm: inn, elbow: add(out, [0, -0.7, 0]) },
          right: { hand: addScaled(h, a, -0.03), axis: a, palm: out, elbow: add(inn, [0, -0.7, 0]) },
        },
      }
    },
    expect: [
      { joint: 'twist', start: [15, 45], end: [-45, -15] },
      { joint: 'elbow', start: [0, 40], end: [0, 40] },
      { joint: 'elbow', side: 'right', start: [0, 40], end: [0, 40] },
      { joint: 'shoulder', start: [85, 130], end: [35, 75] },
    ],
    Machine: () => (
      <>
        <Trainer at={CHOP_AT} yaw={CHOP_YAW} use={{ pulley: (s) => (s === CHOP_SIDE ? CHOP_PULLEY : 0.35), end: (s) => (s === CHOP_SIDE ? (k) => ringOf(chopHand(k), CHOP_EXIT, 0.17) : null) }} />
        <Stirrup at={chopHand} axis={chopAxis} to={CHOP_EXIT} />
      </>
    ),
  }),
]
