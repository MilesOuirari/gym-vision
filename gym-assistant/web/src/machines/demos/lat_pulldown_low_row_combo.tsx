import { Beam, Cable, Carry, Cushion, Pulley, Shift, stackTop } from '../kit'
import { defineDemo, lerpN, type V3 } from '../demo'
import { feetOn } from '../shared/body'
import { FootPlates, HighCable, PulldownBar, PulldownTower, ThighRollersOnArm, VHandle } from '../shared/back'

// One tower, two pulleys. High: thighs under the rollers, bar to the upper chest. Low: the
// rollers are pinned up out of the way, the user slides back on the long seat, feet on the
// plates, and rows the double handle to the lower ribs with a still, upright trunk.
const SEAT = 0.46
const HIPS: V3 = [0, SEAT + 0.072, 0]
const LEAN = -14
const LINE = 0.11
const GRIP = 0.4
const TOWER = 1.0
const POST = TOWER - 0.18
const bar = (k: number): V3 => [0, lerpN(1.583, 0.985, k), LINE]

const ROW_HIPS: V3 = [0, SEAT + 0.072, -0.3]
const PLATE: V3 = [0.15, 0.3, 0.57]
const PLATE_N: V3 = [0, 0.42, -1]
const LOW: V3 = [0, 0.4, POST - 0.09] // where the cable leaves the low pulley
const row = (k: number): V3 => [0, lerpN(0.735, 0.7, k), lerpN(0.33, -0.11, k)]
const V = 0.055
const REACH = 0.12
// the handle points along the pull
const pull = (k: number): V3 => { const h = row(k); return [0, h[1] - LOW[1], h[2] - LOW[2]] }
const dirOf = (k: number): V3 => { const p = pull(k); const l = Math.hypot(...p); return [0, p[1] / l, p[2] / l] }
const tip = (k: number): V3 => { const h = row(k), d = dirOf(k); return [0, h[1] - d[1] * (REACH + 0.03), h[2] - d[2] * (REACH + 0.03)] }
/** Along the double handle's grips: upright, square to the pull. */
const gripOf = (k: number): V3 => { const d = dirOf(k); return [0, -d[2], d[1]] }

function Station({ rowing }: { rowing: boolean }) {
  const b = rowing ? (): V3 => [0, 1.75, LINE] : bar
  return (
    <PulldownTower line={LINE} stack={TOWER} back={-0.5} lift={(k) => (rowing ? Math.hypot(...pull(k)) - Math.hypot(...pull(0)) : bar(0)[1] - bar(k)[1])}>
      <Cushion at={[0, SEAT, -0.16]} normal={[0, 1, 0]} long={[0, 0, 1]} size={[0.34, 0.76]} name="seat" />
      <Beam from={[0, 0.05, -0.36]} to={[0, SEAT - 0.09, -0.36]} w={0.07} d={0.07} />
      <Beam from={[0, 0.05, 0.06]} to={[0, SEAT - 0.09, 0.06]} w={0.07} d={0.07} />
      <Beam from={[0, SEAT - 0.11, -0.44]} to={[0, SEAT - 0.11, 0.26]} w={0.06} d={0.05} face={[0, 1, 0]} />
      <ThighRollersOnArm y={rowing ? 1.06 : 0.695} z={0.29} post={POST} />
      <FootPlates at={PLATE} normal={PLATE_N} post={POST} />
      <HighCable line={LINE} stack={TOWER} end={(k) => [0, b(k)[1] + 0.09, LINE]} />
      <Shift by={(k) => [0, b(k)[1] - b(0)[1], 0]}><PulldownBar at={b(0)} grip={GRIP} /></Shift>
      <Pulley at={[0, LOW[1] - 0.05, LOW[2]]} r={0.05} />
      <Beam from={[0, LOW[1] - 0.05, LOW[2] + 0.04]} to={[0, LOW[1] - 0.05, POST]} w={0.06} d={0.05} face={[0, 1, 0]} finish="dark" />
      {rowing ? (
        <>
          <Cable path={(k) => [[0, 0.1, POST - 0.05], [0, LOW[1] - 0.05, LOW[2] + 0.05], [0, LOW[1], LOW[2]], tip(k)]} />
          <Carry at={(k) => row(k)} along={(k) => dirOf(k)} front={(k) => gripOf(k)}><VHandle half={V} reach={REACH} /></Carry>
        </>
      ) : (
        <>
          <Cable path={() => [[0, 0.1, POST - 0.05], [0, LOW[1] - 0.05, LOW[2] + 0.05], [0, LOW[1], LOW[2]], [0, LOW[1] - 0.05, LOW[2] - 0.055]]} />
          <group position={[0, LOW[1] - 0.05 - 0.02, LOW[2] - 0.06]}><group rotation={[Math.PI, 0, 0]}><group position={[0, REACH, 0]}><VHandle half={V} reach={REACH} /></group></group></group>
        </>
      )}
      <Cable path={() => [[0, stackTop(2.2), TOWER], [0, stackTop(2.2) - 0.1, TOWER]]} />
    </PulldownTower>
  )
}
const Pulldown = () => <Station rowing={false} />
const LowRow = () => <Station rowing />

export const demos = [
  defineDemo({
    id: 'lat_pulldown',
    name: { en: 'Lat pulldown', de: 'Latzug', fr: 'Tirage vertical', ar: 'سحب علوي للظهر' },
    phases: ['pull', 'return'],
    tempo: { out: 1.3, hold: 0.4, back: 2 },
    view: 128,
    bounds: [[-0.62, 0, -0.6], [0.62, 2.3, 1.12]],
    muscles: { lats: 1, mid_back: 0.7, biceps: 0.55, rear_delts: 0.4, forearms: 0.3 },
    pose: (k) => ({
      hips: HIPS,
      pelvis: { pitch: LEAN },
      girdle: { up: lerpN(0.035, -0.02, k), back: lerpN(0, 0.02, k) },
      head: { pitch: 2 },
      legs: feetOn(0.17, 0.4, 10),
      arms: { hand: [GRIP, bar(k)[1], LINE], axis: [1, 0, 0], palm: [0, -0.25, 1], elbow: [0.6, -1, -0.15] },
    }),
    expect: [
      { joint: 'elbow', start: [5, 35], end: [100, 135] },
      { joint: 'shoulder', start: [135, 170], end: [25, 60] },
      { joint: 'blades_up', start: [1, 6], end: [-4, 0] },
      { joint: 'blades_back', start: [-3, 1], end: [1, 4] },
      { joint: 'trunk', start: [-20, -5], end: [-20, -5] },
    ],
    Machine: Pulldown,
  }),
  defineDemo({
    id: 'low_row',
    name: { en: 'Low cable row', de: 'Rudern am tiefen Zug', fr: 'Tirage horizontal poulie basse', ar: 'تجديف بالكابل السفلي' },
    phases: ['row', 'return'],
    tempo: { out: 1.2, hold: 0.5, back: 1.9 },
    view: 112,
    bounds: [[-0.62, 0, -0.6], [0.62, 2.3, 1.12]],
    muscles: { mid_back: 1, lats: 1, rear_delts: 0.5, biceps: 0.55, forearms: 0.3, lower_back: 0.25 },
    pose: (k) => ({
      hips: ROW_HIPS,
      pelvis: { pitch: lerpN(3, -4, k) },
      spine: { pitch: lerpN(2, -3, k) },
      girdle: { up: lerpN(0, -0.01, k), back: lerpN(-0.025, 0.03, k) },
      head: { pitch: 4 },
      legs: { foot: PLATE, up: PLATE_N, forward: [0.12, 1, 0.42], knee: [0.15, 1, 0.3] },
      arms: { hand: [V, row(k)[1], row(k)[2]], axis: gripOf(k), palm: [-1, 0, 0], elbow: [0.3, -0.7, -1] },
    }),
    expect: [
      { joint: 'elbow', start: [5, 35], end: [80, 115] },
      { joint: 'shoulder', start: [45, 80], end: [15, 45] },
      { joint: 'blades_back', start: [-5, -1], end: [1, 5] },
      { joint: 'trunk', start: [-8, 12], end: [-10, 10] },
      { joint: 'knee', start: [15, 50], end: [15, 50] },
    ],
    Machine: LowRow,
  }),
]
