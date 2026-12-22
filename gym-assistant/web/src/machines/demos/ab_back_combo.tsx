import { Beam, Bent, Block, FootPlate, Pivot, Roller, Swing, Tube } from '../kit'
import { CONTACT, defineDemo, type DemoPose, lerpN, type V3 } from '../demo'
import { chestOf, followSurface, frame, LeverStack, SeatBase, SHOULDER_F } from '../shared/core'

// One seat, one lever with one roller. In front of the chest it is a crunch, behind the shoulder
// blades a back extension. The lever's axle is level with the waist.
const HIPS: V3 = [0, 0.62, 0]
const AXLE: V3 = [0, HIPS[1] + 0.1, 0]
const R = 0.062
const X = -0.41
const plate = frame([0, 0.18, 0.68], 46)
const GRIP: V3 = [0.26, HIPS[1] + 0.01, 0.06]

interface Move { pelvis: (k: number) => number; spine: (k: number) => number; roller: V3; turn: (k: number) => number; selector: number }
function move(pelvis: Move['pelvis'], spine: Move['spine'], u: number, f: number, selector: number): Move {
  const chest = (k: number) => chestOf(HIPS, pelvis(k), spine(k))
  const roller = chest(0).at(0, u, f)
  const n = (k: number): V3 => (f > 0 ? chest(k).front : chest(k).back)
  return { pelvis, spine, roller, selector, turn: followSurface(AXLE, roller, (k) => ({ p: chest(k).at(0, u, f), n: n(k) })) }
}
const crunch = move((k) => lerpN(-6, 2, k), (k) => lerpN(-2, 42, k), 0.262, SHOULDER_F + CONTACT.chestToPad + R - 0.012, 30)
const extend = move((k) => lerpN(14, -10, k), (k) => lerpN(20, -5, k), 0.25, SHOULDER_F - CONTACT.shoulderToBack - R + 0.012, -40)

function machineFor(m: Move) {
  const at = (x: number, a: number, side = 0): V3 => { // a along the lever from its axle, side across it
    const dy = m.roller[1] - AXLE[1], dz = m.roller[2] - AXLE[2], l = Math.hypot(dy, dz)
    return [x, AXLE[1] + dy * a - (dz / l) * side, AXLE[2] + dz * a + (dy / l) * side]
  }
  const out = m.roller[2] > AXLE[2] + 0.1 && m === crunch ? 0.05 : -0.05 // the arm bows away from the body
  return function Machine() {
    return (
      <>
        <SeatBase hips={HIPS} rear={-0.42} front={0.78} grip={GRIP} back={{ pitch: 0, along: 0.02, length: 0.17 }} />
        <FootPlate at={plate.o} normal={plate.back} long={plate.up} size={[0.46, 0.32]} />
        <Beam from={[0, 0.05, 0.76]} to={plate.at(0, 0.02, 0.04)} w={0.08} d={0.06} />
        <LeverStack pivot={AXLE} x={X} stack={[-0.75, -0.14]} angle={m.turn} joinZ={-0.1} />
        <Tube from={[X + 0.03, AXLE[1], AXLE[2]]} to={[X + 0.045, AXLE[1], AXLE[2]]} r={0.115} finish="dark" solid="ignore" segments={40} />
        {[-60, -40, -20, 0, 20, 40, 60].map((a) => {
          const p = frame(AXLE, a).at(X + 0.046, 0.092, 0)
          return <Tube key={a} from={p} to={[p[0] + 0.004, p[1], p[2]]} r={0.009} finish={a === (m.selector > 0 ? 20 : -40) ? 'red' : 'steel'} solid="ignore" segments={14} />
        })}
        <Swing pivot={AXLE} angle={m.turn}>
          <Pivot at={[X + 0.06, AXLE[1], AXLE[2]]} r={0.055} width={0.04} />
          <Bent points={[at(X + 0.055, 0), at(X + 0.055, 0.5, out), at(X + 0.055, 0.9, out * 0.6), at(X + 0.1, 1), at(-0.2, 1)]} r={0.026} finish="accent" tension={0.35} />
          <Block at={at(X + 0.055, 0.5, out)} size={[0.045, 0.07, 0.07]} finish="dark" />
          <Roller from={at(-0.235, 1)} to={at(0.235, 1)} r={R} name="trunk roller" />
        </Swing>
      </>
    )
  }
}
const pose = (m: Move, nod: readonly [number, number]) => (k: number): DemoPose => ({
  hips: HIPS,
  pelvis: { pitch: m.pelvis(k) },
  spine: { pitch: m.spine(k) },
  head: { pitch: lerpN(nod[0], nod[1], k) },
  legs: { foot: plate.at(0.12, 0, 0), up: plate.back, forward: plate.dir(0.1, 1, 0), knee: [0.1, 1, 0.6] },
  arms: { hand: GRIP, axis: [0, 0, 1], palm: [-0.4, -1, 0], elbow: [0.25, -0.2, -1] },
})
const bounds = [[-0.9, 0, -0.6], [0.4, 1.55, 0.92]] as const

export const demos = [
  defineDemo({
    id: 'combo_crunch',
    name: { en: 'Seated abdominal crunch', de: 'Bauchpressen im Sitzen', fr: 'Crunch abdominal assis', ar: 'طحن البطن جالسًا' },
    phases: ['crunch', 'return'],
    tempo: { out: 1.3, hold: 0.45, back: 2, rest: 0.35 },
    view: 62,
    bounds,
    muscles: { abs: 1, obliques: 0.45, hip_flexors: 0.2 },
    pose: pose(crunch, [2, 10]),
    expect: [
      { joint: 'spine', start: [-8, 8], end: [32, 52] },
      { joint: 'trunk', start: [-20, 0], end: [14, 42] },
      { joint: 'hip', start: [70, 100], end: [70, 105] },
      { joint: 'knee', start: [35, 75], end: [35, 75] },
    ],
    Machine: machineFor(crunch),
  }),
  defineDemo({
    id: 'combo_back_extension',
    name: { en: 'Seated back extension', de: 'Rückenstrecken im Sitzen', fr: 'Extension lombaire assise', ar: 'تمديد الظهر جالسًا' },
    phases: ['extend', 'return'],
    tempo: { out: 1.5, hold: 0.4, back: 2.1, rest: 0.35 },
    view: 116,
    bounds,
    muscles: { lower_back: 1, glutes: 0.5, hamstrings: 0.25 },
    pose: pose(extend, [-10, 6]),
    expect: [
      { joint: 'trunk', start: [15, 40], end: [-30, -5] },
      { joint: 'spine', start: [5, 25], end: [-12, 4] },
      { joint: 'hip', start: [85, 125], end: [55, 90] },
      { joint: 'knee', start: [35, 75], end: [35, 75] },
    ],
    Machine: machineFor(extend),
  }),
]
