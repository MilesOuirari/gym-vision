import { Beam, Bent, Both, Cushion, FloorBar, Handle, Pivot, Pulley, Roller, Swing, Tube } from '../kit'
import { CONTACT, defineDemo, lerpN, type V3 } from '../demo'
import { backPad, seatPad } from '../shared/body'
import { at, Cam, down, flexFor, kneeOf, rollerOn, SeatGrips, StackLine } from '../shared/legs_b'
import { addScaled } from '../../three/vec'

// Seated, thighs clamped under a pad, knees level with the pivot. The roller lies under the
// calves with the legs nearly straight and is pulled down and back under the seat.
const HIPS: V3 = [0, 0.7, -0.12]
const LEAN = -14
const THIGH = 90
const KNEE = kneeOf(HIPS, THIGH)
const START = 12
const END = 106
const bend = (k: number): number => lerpN(START, END, k)
const turn = (k: number): number => bend(k) - START
const R = 0.055
const PAD = rollerOn(KNEE, THIGH - START, 'back', 0.35, R)
const SEAT = HIPS[1] - CONTACT.hipToSeat
const CLAMP: V3 = [0, KNEE[1] + 0.082, KNEE[2] - 0.13]
const X = 0.3
const STACK: readonly [number, number] = [-0.62, -0.32]

function Machine() {
  const arm = addScaled(KNEE, down(THIGH - START), 0.35)
  return (
    <>
      <Cushion {...seatPad(HIPS, 0.14)} size={[0.42, 0.44]} name="seat" />
      <Cushion {...backPad(HIPS, LEAN, 0.33)} size={[0.38, 0.6]} name="back pad" />
      <Beam from={[0, 0.05, -0.15]} to={[0, SEAT - 0.09, -0.12]} w={0.08} d={0.11} />
      <Beam from={[0, SEAT - 0.115, -0.3]} to={[0, SEAT - 0.115, 0.18]} w={0.08} d={0.06} face={[0, 1, 0]} />
      <Beam from={[0, SEAT - 0.12, -0.29]} to={[0, SEAT + 0.45, -0.42]} w={0.07} d={0.05} />
      <Beam from={[0, 0.05, -0.52]} to={[0, SEAT - 0.12, -0.29]} w={0.06} d={0.06} />
      <FloorBar from={[0, -0.56]} to={[0, 0.5]} />
      <FloorBar from={[-0.36, 0.5]} to={[0.36, 0.5]} />
      <FloorBar from={[-0.72, -0.5]} to={[0.34, -0.5]} />
      <SeatGrips y={SEAT} z={0.0} />
      {/* bracket carrying the pivot beside the knee */}
      <Bent points={[[0.02, SEAT - 0.115, 0.14], [0.2, SEAT - 0.115, 0.14], [X - 0.035, SEAT - 0.1, 0.17], [X - 0.035, KNEE[1], KNEE[2]]]} r={0.026} tension={0.25} />
      {/* thigh pad on a post at the far side, let down onto the thighs */}
      <Beam from={[-0.02, SEAT - 0.115, CLAMP[2] - 0.02]} to={[-0.29, SEAT - 0.115, CLAMP[2] - 0.02]} w={0.05} d={0.05} />
      <Beam from={[-0.29, SEAT - 0.14, CLAMP[2] - 0.02]} to={[-0.29, CLAMP[1] + 0.03, CLAMP[2] - 0.02]} w={0.05} d={0.06} />
      <Tube from={[-0.29, CLAMP[1], CLAMP[2] - 0.02]} to={[-0.29, CLAMP[1] + 0.13, CLAMP[2] - 0.02]} r={0.018} finish="steel" />
      <Beam from={[-0.31, CLAMP[1] + 0.115, CLAMP[2] - 0.02]} to={[0.13, CLAMP[1] + 0.115, CLAMP[2] - 0.02]} w={0.045} d={0.045} />
      <Tube from={[-0.32, CLAMP[1] + 0.02, CLAMP[2] - 0.02]} to={[-0.36, CLAMP[1] + 0.02, CLAMP[2] - 0.02]} r={0.02} finish="red" solid="ignore" />
      <Cushion at={CLAMP} normal={[0, -1, 0]} long={[0, 0, 1]} size={[0.42, 0.17]} thick={0.08} name="thigh pad" />
      <Both>{(s) => <group key={s}>
        <Tube from={[s * 0.1, CLAMP[1] + 0.115, CLAMP[2] - 0.02]} to={[s * 0.1, CLAMP[1] + 0.2, CLAMP[2] + 0.01]} r={0.012} finish="steel" />
      </group>}</Both>
      <Handle from={[-0.15, CLAMP[1] + 0.205, CLAMP[2] + 0.012]} to={[0.15, CLAMP[1] + 0.205, CLAMP[2] + 0.012]} />
      <Swing pivot={KNEE} angle={turn}>
        <Pivot at={at(X, KNEE)} r={0.05} width={0.075} />
        <Cam at={at(X + 0.055, KNEE)} />
        <Beam from={at(X + 0.022, KNEE)} to={at(X + 0.022, arm)} w={0.03} d={0.055} finish="accent" />
        <Beam from={at(X + 0.022, addScaled(arm, down(THIGH - START), -0.02))} to={at(X + 0.022, PAD)} w={0.03} d={0.045} finish="accent" />
        <Tube from={at(X + 0.03, PAD)} to={at(-0.2, PAD)} r={0.013} finish="steel" />
        <Roller from={at(0.23, PAD)} to={at(-0.23, PAD)} r={R} />
      </Swing>
      <Pulley at={[X + 0.055, 0.12, KNEE[2] - 0.13]} r={0.045} />
      <Beam from={[0.02, 0.055, KNEE[2] - 0.13]} to={[X + 0.05, 0.055, KNEE[2] - 0.13]} w={0.05} d={0.045} />
      <StackLine at={STACK} lift={(k) => 0.32 * k} path={() => [[X - 0.02, 0.1, KNEE[2] - 0.1], [X + 0.055, 0.12, KNEE[2] - 0.085], [X + 0.055, KNEE[1], KNEE[2] - 0.085]]} />
    </>
  )
}

export const demos = [defineDemo({
  id: 'seated_leg_curl',
  name: { en: 'Seated leg curl', de: 'Beinbeugen sitzend', fr: 'Flexion des jambes assis', ar: 'ثني الساقين جالسًا' },
  phases: ['curl', 'return'],
  tempo: { out: 1.3, hold: 0.45, back: 2.1 },
  view: 60,
  bounds: [[-0.74, 0, -0.62], [0.45, 1.6, 0.9]],
  muscles: { hamstrings: 1, calves: 0.35 },
  pose: (k) => ({
    hips: HIPS,
    pelvis: { pitch: LEAN },
    head: { pitch: 8 },
    legs: { flex: flexFor(THIGH, LEAN), abduct: 0, bend: bend(k), ankle: -2 },
    arms: { hand: [0.27, SEAT + 0.015, 0.0], axis: [0, 0, 1], palm: [-0.4, -1, 0], elbow: [0.5, -0.4, -1] },
  }),
  expect: [
    { joint: 'knee', start: [5, 25], end: [90, 120] },
    { joint: 'hip', start: [65, 90], end: [65, 90] },
    { joint: 'trunk', start: [-25, -5], end: [-25, -5] },
  ],
  Machine,
})]
