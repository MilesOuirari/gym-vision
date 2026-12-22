import { Beam, Block, Both, Carry, Skin, Tube } from '../kit'
import { defineDemo, lerpN, type V3 } from '../demo'
import { add, addScaled, DEG, distance, normalize, sub } from '../../three/vec'
import { ankleOver, between, Gallows, girdled, Strap, straightBody } from '../shared/cables'

// One overhead anchor, two straps of fixed length. The body is one straight line that turns about
// the feet; the hands swing on the straps, so the angle of the elbows follows by itself.
const TOP = 2.62
const ANCHOR: V3 = [0, TOP - 0.13, 0]

interface Way { hand: (k: number) => V3; /** The line of the grip. */ axis: (k: number) => V3 }

function Trainer({ way }: { way: Way }) {
  const apex = (k: number): V3 => addScaled(way.hand(k), normalize(sub(ANCHOR, way.hand(k))), 0.17)
  return (
    <>
      <Gallows height={TOP} half={0.85} />
      <Beam from={[-0.85, 0.031, 0]} to={[0.85, 0.031, 0]} w={0.06} d={0.05} face={[0, 1, 0]} />
      {/* anchor strap round the beam, carabiner and the loop both straps run through */}
      <Block at={[0, TOP + 0.04, 0]} size={[0.045, 0.092, 0.092]} radius={0.004} finish="belt" solid="ignore" />
      <Tube from={[0, TOP, 0]} to={[0, TOP - 0.06, 0]} r={0.014} finish="touch" solid="ignore" />
      <mesh position={[0, TOP - 0.09, 0]} userData={{ solid: 'ignore' }}><torusGeometry args={[0.03, 0.006, 10, 30]} /><Skin of="steel" /></mesh>
      <Both>{(s) => {
        const m = (v: V3): V3 => [s * v[0], v[1], v[2]]
        const part = (k: number, f: number): V3 => { const a = apex(k); return m([ANCHOR[0] + (a[0] - ANCHOR[0]) * f + 0.008, ANCHOR[1] + (a[1] - ANCHOR[1]) * f, ANCHOR[2] + (a[2] - ANCHOR[2]) * f]) }
        const pull = (k: number): V3 => m(normalize(sub(ANCHOR, way.hand(k))))
        const end = (k: number, d: number): V3 => m(addScaled(way.hand(k), normalize(way.axis(k)), d))
        return (
          <group key={s}>
            <Strap from={(k) => part(k, 0)} to={(k) => part(k, 0.55)} w={0.036} finish="belt" />
            <Strap from={(k) => part(k, 0.5)} to={(k) => part(k, 1)} w={0.036} finish="touch" />
            <Carry at={(k) => part(k, 0.55)} along={pull}><Block at={[0, 0, 0]} size={[0.05, 0.06, 0.02]} finish="dark" solid="ignore" name="buckle" /></Carry>
            {/* the triangle of webbing down to the grip, and the foot cradle under it */}
            {[0.062, -0.062].map((d) => <Strap key={d} from={(k) => m(apex(k))} to={(k) => end(k, d)} w={0.022} finish="belt" />)}
            <Carry at={(k) => m(way.hand(k))} along={(k) => m(way.axis(k))}>
              <Tube from={[0, -0.066, 0]} to={[0, 0.066, 0]} r={0.017} finish="touch" solid="ignore" name="handle" />
              {[1, -1].map((e) => <Tube key={e} from={[0, e * 0.064, 0]} to={[0, e * 0.073, 0]} r={0.022} finish="dark" solid="ignore" />)}
            </Carry>
            {[0.05, -0.05].map((d) => <Strap key={d} from={(k) => end(k, d)} to={(k) => add(end(k, d * 0.55), [0, -0.13, 0])} w={0.022} finish="belt" />)}
            <Strap from={(k) => add(end(k, 0.028), [0, -0.13, 0])} to={(k) => add(end(k, -0.028), [0, -0.13, 0])} w={0.022} finish="belt" face={[0, 1, 0]} />
          </group>
        )
      }}</Both>
    </>
  )
}

// ---- row: leaning back, facing the anchor, heels on the floor below it, toes up
const HEEL: V3 = [0.09, 0, 0.12]
const rowLean = (k: number): number => lerpN(-57, -30, k)
const rowFoot = (k: number): { up: V3; forward: V3 } => {
  const a = (90 + rowLean(k) * 0.6) * DEG
  return { up: [0, Math.sin(a), -Math.cos(a)], forward: [0.1, Math.cos(a), Math.sin(a)] }
}
const rowBody = (k: number) => { const f = rowFoot(k); return straightBody(rowLean(k), ankleOver(HEEL, f.up, f.forward, 'heel')) }
const rowBlades = (k: number) => ({ back: lerpN(-0.02, 0.03, k) })
const rowShoulders = (k: number): V3 => girdled(rowBody(k).shoulders, rowLean(k), rowBlades(k))
const rowReach = (k: number): number => lerpN(0.638, 0.272, k)
const ROW_STRAP = distance(ANCHOR, rowShoulders(0)) - rowReach(0)
const rowHand = (k: number): V3 => between(ANCHOR, ROW_STRAP, rowShoulders(k), rowReach(k), lerpN(0.2, 0.24, k), [0, 3, 0])
const row: Way = { hand: rowHand, axis: (k) => { const d = normalize(sub(ANCHOR, rowHand(k))); return [0, -d[2], d[1]] } }

// ---- chest press: facing away, leaning forward on straps let down to mid-calf, balls of the feet on the floor
const BALL: V3 = [0.1, 0.045, -0.12]
const SOLE = { up: [0, 0.62, 0.785], forward: [0, -0.785, 0.62] } as const
const pressLean = (k: number): number => lerpN(37, 53, k)
const pressBody = (k: number) => straightBody(pressLean(k), ankleOver(BALL, SOLE.up, SOLE.forward, 'ball'))
const pressReach = (k: number): number => lerpN(0.634, 0.285, k)
// arms at right angles to the trunk at the start
const front = (k: number): V3 => [0, -Math.sin(pressLean(k) * DEG), Math.cos(pressLean(k) * DEG)]
const PRESS_STRAP = distance(ANCHOR, addScaled(pressBody(0).shoulders, front(0), pressReach(0)))
const pressHand = (k: number): V3 => between(ANCHOR, PRESS_STRAP, pressBody(k).shoulders, pressReach(k), lerpN(0.24, 0.36, k), [0, 0, -0.1])
const press: Way = { hand: pressHand, axis: () => [1, 0, 0] }

export const demos = [
  defineDemo({
    id: 'row',
    name: { en: 'Suspension row', de: 'Rudern im Schlingentrainer', fr: 'Tirage aux sangles', ar: 'السحب بأحزمة التعليق' },
    phases: ['pull', 'return'],
    view: 122,
    bounds: [[-0.95, 0, -1.3], [0.95, 2.72, 0.65]],
    muscles: { mid_back: 1, lats: 0.8, biceps: 0.65, rear_delts: 0.6, forearms: 0.35, abs: 0.35, glutes: 0.25 },
    pose: (k) => ({
      hips: rowBody(k).hips,
      pelvis: { pitch: rowLean(k) },
      girdle: rowBlades(k),
      arms: { hand: rowHand(k), axis: row.axis(k), palm: [-1, 0, 0], elbow: [0.3, -0.5, -1], r: 0.017 },
      legs: { foot: HEEL, at: 'heel', ...rowFoot(k), knee: [0, 1, 0.3] },
    }),
    expect: [
      { joint: 'elbow', start: [0, 25], end: [85, 125] },
      { joint: 'trunk', start: [-62, -45], end: [-40, -22] },
      { joint: 'blades_back', start: [-4, -1], end: [2, 4] },
      { joint: 'hip', start: [-8, 12], end: [-8, 12] },
      { joint: 'knee', start: [0, 15], end: [0, 15] },
    ],
    Machine: () => <Trainer way={row} />,
  }),
  defineDemo({
    id: 'chest_press',
    name: { en: 'Suspension chest press', de: 'Brustpresse im Schlingentrainer', fr: 'Pompe aux sangles', ar: 'ضغط الصدر بأحزمة التعليق' },
    phases: ['lower', 'press'],
    tempo: { out: 1.9, hold: 0.25, back: 1.3, rest: 0.4 },
    view: 62,
    bounds: [[-0.95, 0, -0.65], [0.95, 2.72, 1.45]],
    muscles: { chest: 1, triceps: 0.6, front_delts: 0.6, abs: 0.55 },
    pose: (k) => ({
      hips: pressBody(k).hips,
      pelvis: { pitch: pressLean(k) },
      head: { pitch: lerpN(-6, -12, k) },
      arms: { hand: pressHand(k), axis: [1, 0, 0], palm: front(k), elbow: [0.75, -0.55, -0.85], r: 0.017 },
      legs: { foot: BALL, at: 'ball', ...SOLE, knee: [0, -0.4, 1] },
    }),
    expect: [
      { joint: 'elbow', start: [0, 30], end: [90, 130] },
      { joint: 'trunk', start: [28, 48], end: [45, 65] },
      { joint: 'hip', start: [-8, 12], end: [-8, 12] },
      { joint: 'shoulder', start: [70, 100], end: [30, 75] },
    ],
    Machine: () => <Trainer way={press} />,
  }),
]
