import { Beam, Both, Cushion, FloorBar, Pivot, Swing } from '../kit'
import { CONTACT, defineDemo, type V3 } from '../demo'
import { chestPad, feetOn } from '../shared/body'
import { BentArm, FLY_AXIS, flyArm, flyAt, Grip, PinDisc, RearStack, shoulderOf } from '../shared/push'

// One seat, one pad, two long arms hung from shafts above the shoulders. Back to the pad: chest
// fly. Turned round, chest to the pad: reverse fly, with the arms pinned to start in front.
// Everything is drawn around the shafts at z = 0, so for the reverse fly the frame is simply
// turned half round while the figure keeps facing forward.
const LEAN = 4 // the pad's slope, away from the seat
const SEAT_Y = 0.56
const FLY_HIPS: V3 = [0, SEAT_Y, 0.007]
const REAR_HIPS: V3 = [0, SEAT_Y, -0.057]
const SH = shoulderOf(FLY_HIPS, -LEAN)
const SHAFT = [SH[0], 0] as const
const TOP = 1.74
const R = 0.615
const HAND_Y = SH[1] - 0.02
const STACK_Z = -0.98

/** The long arm, drawn at the angle it is pinned to at the start; `turn` is how far it swings from there. */
function FlyArms({ start, turn }: { start: number; turn: number }) {
  const at = (r: number, y: number): V3 => flyAt(SHAFT, start, r, y)
  return (
    <Both>{(s) => {
      const m = (p: V3): V3 => [s * p[0], p[1], p[2]]
      const shaft: V3 = [s * SHAFT[0], TOP, SHAFT[1]]
      return (
        <Swing key={s} pivot={shaft} axis={[0, s * FLY_AXIS[1], 0]} angle={(k) => turn * k}>
          <Pivot at={shaft} axis={[0, 1, 0]} r={0.052} width={0.1} />
          <BentArm r={0.026} tension={0.35} points={[m(at(0.03, TOP)), m(at(0.4, TOP)), m(at(0.55, TOP - 0.1)), m(at(R, 1.35)), m(at(R, HAND_Y + 0.08))]} />
          <Grip at={flyAt(SHAFT, start, R, HAND_Y)} bar={[0, 1, 0]} side={s} half={0.085} />
        </Swing>
      )
    }}</Both>
  )
}

/** The frame, seen by someone sitting with their back to the pad. */
function Frame({ pin, lift }: { pin: number; lift: number }) {
  const pad = chestPad(REAR_HIPS, LEAN, 0.36)
  const back = (p: V3): V3 => [-p[0], p[1], -p[2]] // the reverse-fly user's coordinates to the frame's
  const seat = SEAT_Y - CONTACT.hipToSeat
  return (
    <>
      <Cushion at={[0, seat, 0.075]} normal={[0, 1, 0]} long={[0, 0, 1]} size={[0.34, 0.37]} name="seat" />
      <Beam from={[0, 0.05, 0.08]} to={[0, 0.3, 0.08]} w={0.085} d={0.085} />
      <Beam from={[0, 0.16, 0.08]} to={[0, seat - 0.08, 0.08]} w={0.062} d={0.062} finish="steel" />
      <Cushion at={back(pad.at)} normal={back(pad.normal)} long={back(pad.long)} size={[0.25, 0.46]} name="pad" />
      <Beam from={[0, 0.96, -0.2]} to={[0, 0.96, -0.3]} w={0.06} d={0.06} face={[0, 1, 0]} />
      <Beam from={[0, 0.8, -0.2]} to={[0, 0.8, -0.3]} w={0.06} d={0.06} face={[0, 1, 0]} />
      <Beam from={[0, 0.04, -0.31]} to={[0, TOP + 0.14, -0.31]} w={0.085} d={0.085} />
      <Beam from={[0, TOP + 0.14, STACK_Z]} to={[0, TOP + 0.14, 0.05]} w={0.09} d={0.07} face={[0, 1, 0]} />
      <Beam from={[-SHAFT[0] - 0.06, TOP + 0.13, 0]} to={[SHAFT[0] + 0.06, TOP + 0.13, 0]} w={0.1} d={0.06} face={[0, 1, 0]} />
      <Both>{(s) => <PinDisc key={s} at={[s * SHAFT[0], TOP + 0.065, 0]} axis={[0, 1, 0]} r={0.12} from={0} to={330} pin={s * pin} />}</Both>
      <FloorBar from={[0, STACK_Z]} to={[0, 0.26]} w={0.08} />
      <FloorBar from={[-0.2, 0.26]} to={[0.2, 0.26]} />
      <FloorBar from={[-0.34, -0.57]} to={[0.34, -0.57]} />
      <FloorBar from={[-0.32, STACK_Z]} to={[0.32, STACK_Z]} />
      <RearStack z={STACK_Z} height={2} lift={(k) => lift * k} to={[0, TOP + 0.21, -0.14]} />
    </>
  )
}

const FLY = { open: 5, closed: 104 }
const REAR = { front: 88, back: 3 }

function FlyMachine() {
  return <><Frame pin={40} lift={0.36} /><FlyArms start={FLY.open} turn={FLY.closed - FLY.open} /></>
}
function RearMachine() {
  return (
    <>
      <group rotation={[0, Math.PI, 0]}><Frame pin={130} lift={0.3} /></group>
      <FlyArms start={REAR.front} turn={REAR.back - REAR.front} />
    </>
  )
}

export const demos = [
  defineDemo({
    id: 'chest_fly',
    name: { en: 'Machine chest fly', de: 'Butterfly', fr: 'Écarté à la machine', ar: 'تفتيح الصدر على الجهاز' },
    phases: ['close', 'open'],
    tempo: { out: 1.6, hold: 0.5, back: 2.1 },
    view: 32,
    bounds: [[-0.9, 0, -1.1], [0.9, 2.05, 0.75]],
    muscles: { chest: 1, front_delts: 0.45 },
    pose: (k) => ({
      hips: FLY_HIPS,
      pelvis: { pitch: -LEAN },
      head: { pitch: 4 },
      legs: feetOn(0.17, 0.46, 12),
      arms: flyArm(SHAFT, FLY.open + (FLY.closed - FLY.open) * k, R, HAND_Y),
    }),
    expect: [
      { joint: 'shoulder_out', start: [65, 90], end: [-20, 15] },
      { joint: 'elbow', start: [15, 45], end: [15, 45] },
      { joint: 'shoulder', start: [70, 100], end: [70, 100] },
    ],
    Machine: FlyMachine,
  }),
  defineDemo({
    id: 'reverse_fly',
    name: { en: 'Reverse fly (rear delts)', de: 'Reverse Butterfly', fr: 'Écarté inversé (deltoïdes postérieurs)', ar: 'التفتيح العكسي للكتف الخلفي' },
    phases: ['open', 'return'],
    tempo: { out: 1.5, hold: 0.45, back: 2.1 },
    view: 142,
    bounds: [[-0.9, 0, -0.62], [0.9, 2.05, 1.1]],
    muscles: { rear_delts: 1, mid_back: 0.6, upper_traps: 0.25 },
    pose: (k) => ({
      hips: REAR_HIPS,
      pelvis: { pitch: LEAN },
      head: { pitch: -3 },
      legs: { foot: [0.25, 0, 0.3], forward: [0.3, 0, 1], knee: [0.42, 0.3, 1] },
      arms: flyArm(SHAFT, REAR.front + (REAR.back - REAR.front) * k, R, HAND_Y),
    }),
    expect: [
      { joint: 'shoulder_out', start: [-5, 30], end: [65, 90] },
      { joint: 'elbow', start: [15, 45], end: [15, 45] },
      { joint: 'shoulder', start: [70, 100], end: [70, 100] },
      { joint: 'trunk', start: [0, 12], end: [0, 12] },
    ],
    Machine: RearMachine,
  }),
]
