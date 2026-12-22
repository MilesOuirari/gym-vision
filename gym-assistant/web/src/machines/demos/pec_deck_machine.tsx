import { Beam, Both, Cushion, Pivot, Swing, Tube } from '../kit'
import { CONTACT, defineDemo, type V3 } from '../demo'
import { feetOn } from '../shared/body'
import { Base, BentArm, FLY_AXIS, flyAt, Grip, PinDisc, PressSeat, RearStack, shoulderOf } from '../shared/push'

// Sitting tall, upper arms level, forearms upright against the pads. Each arm turns about an
// upright shaft over the shoulder joint, so the elbow angle never changes: the pads close like a book.
const HIPS: V3 = [0, 0.56, 0]
const LEAN = -5
const SH = shoulderOf(HIPS, LEAN)
const SHAFT = [SH[0], SH[2]] as const
const OPEN = 4
const CLOSED = 109
const TOP = 1.68
const R = 0.292 // the elbow's distance from the shaft
const HAND_Y = SH[1] + 0.325
const PAD = CONTACT.forearm + 0.004 // forearm bone to the pad's face
const at = (r: number, y: number, c = 0, deg = OPEN): V3 => flyAt(SHAFT, deg, r, y, c)
const dir = (r: number, y: number, c: number, deg = OPEN): V3 => { const a = flyAt([0, 0], deg, r, y, c); return a }
const STACK_Z = -0.66

function Machine() {
  return (
    <>
      <PressSeat hips={HIPS} lean={LEAN} back={0.82} backWidth={0.28} post={0.12} column={[0, 0.95, -0.36]} />
      <Base front={0.32} back={STACK_Z} half={0.32} halfBack={0.32} />
      {/* column and overhead boom carrying the two shafts */}
      <Beam from={[0, 0.04, -0.36]} to={[0, TOP + 0.12, -0.36]} w={0.1} d={0.08} />
      <Beam from={[0, TOP + 0.12, STACK_Z]} to={[0, TOP + 0.12, SHAFT[1] + 0.05]} w={0.09} d={0.07} face={[0, 1, 0]} />
      <Beam from={[-SHAFT[0] - 0.05, TOP + 0.11, SHAFT[1]]} to={[SHAFT[0] + 0.05, TOP + 0.11, SHAFT[1]]} w={0.09} d={0.06} face={[0, 1, 0]} />
      <Both>{(s) => {
        const m = (p: V3): V3 => [s * p[0], p[1], p[2]]
        const shaft: V3 = [s * SHAFT[0], TOP, SHAFT[1]]
        return (
          <group key={s}>
            <PinDisc at={[shaft[0], TOP + 0.055, shaft[2]]} axis={[0, 1, 0]} r={0.105} from={0} to={330} pin={s * 60} />
            <Swing pivot={shaft} axis={[0, s * FLY_AXIS[1], 0]} angle={(k) => (CLOSED - OPEN) * k}>
              <Pivot at={shaft} axis={[0, 1, 0]} r={0.05} width={0.1} />
              <BentArm r={0.026} points={[m(at(0.03, TOP)), m(at(0.24, TOP, 0.03)), m(at(0.315, TOP - 0.07, 0.09)), m(at(0.31, 1.42, 0.098)), m(at(0.305, SH[1] - 0.02, 0.098))]} />
              <Cushion at={m(at(R + 0.005, SH[1] + 0.12, PAD))} normal={m(dir(0, 0, -1))} long={[0, 1, 0]} size={[0.15, 0.3]} thick={0.036} name="arm pad" />
              <Tube from={m(at(R, SH[1] + 0.16, PAD + 0.03))} to={m(at(R + 0.01, SH[1] + 0.16, 0.098))} r={0.016} finish="steel" solid="ignore" />
              {/* the grip above the pad */}
              <Tube from={m(at(R + 0.075, HAND_Y, 0.03))} to={m(at(R + 0.02, HAND_Y, 0.1))} r={0.012} finish="steel" solid="ignore" />
              <Tube from={m(at(R - 0.055, HAND_Y, 0.03))} to={m(at(R + 0.01, HAND_Y, 0.1))} r={0.012} finish="steel" solid="ignore" />
              <Grip at={at(R + 0.01, HAND_Y, 0.03)} bar={dir(1, 0, 0)} side={s} half={0.065} />
            </Swing>
          </group>
        )
      }}</Both>
      <RearStack z={STACK_Z} height={1.95} lift={(k) => 0.36 * k} to={[0, TOP + 0.2, -0.34]} />
    </>
  )
}

export const demos = [defineDemo({
  id: 'pec_deck_fly',
  name: { en: 'Pec deck fly', de: 'Butterfly an der Maschine', fr: 'Pec deck (butterfly)', ar: 'فراشة الصدر على الجهاز' },
  phases: ['close', 'open'],
  tempo: { out: 1.5, hold: 0.5, back: 2 },
  view: 30,
  bounds: [[-0.62, 0, -0.8], [0.62, 2.0, 0.62]],
  muscles: { chest: 1, front_delts: 0.45 },
  pose: (k) => {
    const deg = OPEN + (CLOSED - OPEN) * k
    const u = dir(1, 0, 0, deg)
    return {
      hips: HIPS,
      pelvis: { pitch: LEAN },
      head: { pitch: 4 },
      legs: feetOn(0.17, 0.46, 12),
      arms: { hand: at(R + 0.01, HAND_Y, 0.03, deg), axis: u, palm: dir(0, 0, 1, deg), elbow: [u[0], -0.03, u[2]] },
    }
  },
  expect: [
    { joint: 'shoulder_out', start: [65, 90], end: [-35, 0] },
    { joint: 'elbow', start: [75, 105], end: [75, 105] },
    { joint: 'shoulder', start: [75, 100], end: [75, 100] },
  ],
  Machine,
})]
