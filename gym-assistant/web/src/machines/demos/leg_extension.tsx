import { Beam, Both, Cable, Cushion, FloorBar, Handle, Pivot, Pulley, Roller, stackTop, Swing, Tube, WeightStack } from '../kit'
import { BODY, CONTACT, defineDemo, lerpN, type V3 } from '../demo'

// Seated, back supported, knees level with the machine's pivot. The pad on the front of the
// shins is lifted by straightening the knees; nothing else moves.
const HIPS: V3 = [0, 0.66, -0.02]
const LEAN = -14
const KNEE: V3 = [0, HIPS[1] + 0.005, HIPS[2] + BODY.thigh]
const START = 98
const END = 6
const bend = (k: number): number => lerpN(START, END, k)
const SEAT = HIPS[1] - CONTACT.hipToSeat
const R = 0.055
// the roller, on the front of the shin just above the ankle, at the start of the rep
const DOWN = 0.35
const a = (START * Math.PI) / 180 - Math.PI / 2 // shin direction from straight down
const shin: V3 = [0, -Math.cos(a), -Math.sin(a)]
const front: V3 = [0, -shin[2], shin[1] * -1]
const PAD: V3 = [0, KNEE[1] + shin[1] * DOWN + front[1] * (CONTACT.shinFront + R), KNEE[2] + shin[2] * DOWN + front[2] * (CONTACT.shinFront + R)]
const turn = (k: number): number => -(START - bend(k))
// the back pad lies along the leaning trunk
const trunk: V3 = [0, Math.cos((LEAN * Math.PI) / 180), Math.sin((LEAN * Math.PI) / 180)]
const BACK: V3 = [0, HIPS[1] + trunk[1] * 0.3 + trunk[2] * 0.085, HIPS[2] + trunk[2] * 0.3 - trunk[1] * 0.085]
const STACK: readonly [number, number] = [-0.52, -0.42]

function Machine() {
  return (
    <>
      <Cushion at={[0, SEAT, 0.17]} normal={[0, 1, 0.04]} long={[0, 0, 1]} size={[0.42, 0.46]} />
      <Cushion at={BACK} normal={[0, -trunk[2], trunk[1]]} long={trunk} size={[0.38, 0.62]} />
      <Beam from={[0, 0.06, 0.1]} to={[0, SEAT - 0.09, 0.1]} w={0.08} d={0.1} />
      <Beam from={[0, SEAT - 0.11, -0.2]} to={[0, SEAT - 0.11, 0.3]} w={0.07} d={0.05} face={[0, 1, 0]} />
      <Beam from={[0, SEAT - 0.12, -0.2]} to={[0, SEAT + 0.5, -0.37]} w={0.07} d={0.05} />
      <FloorBar from={[0, -0.42]} to={[0, 0.34]} />
      <FloorBar from={[-0.36, 0.34]} to={[0.36, 0.34]} />
      <FloorBar from={[-0.66, -0.42]} to={[0.36, -0.42]} />
      <Both>{(s) => <group key={s}>
        <Tube from={[s * 0.22, SEAT - 0.11, 0.06]} to={[s * 0.27, SEAT - 0.02, 0.06]} r={0.014} />
        <Handle from={[s * 0.27, SEAT + 0.015, -0.02]} to={[s * 0.27, SEAT + 0.015, 0.13]} />
      </group>}</Both>
      <Beam from={[0.27, SEAT - 0.11, 0.24]} to={[0.27, KNEE[1], KNEE[2]]} w={0.04} d={0.06} />
      <Beam from={[0, SEAT - 0.11, 0.24]} to={[0.29, SEAT - 0.11, 0.24]} w={0.05} d={0.05} />
      <Swing pivot={KNEE} angle={turn}>
        <Pivot at={[0.27, KNEE[1], KNEE[2]]} r={0.06} />
        <Beam from={[0.31, KNEE[1], KNEE[2]]} to={[0.31, PAD[1], PAD[2]]} w={0.03} d={0.055} finish="accent" />
        <Tube from={[0.31, PAD[1], PAD[2]]} to={[-0.2, PAD[1], PAD[2]]} r={0.013} finish="steel" />
        <Roller from={[0.25, PAD[1], PAD[2]]} to={[-0.25, PAD[1], PAD[2]]} r={R} />
      </Swing>
      <WeightStack at={STACK} yaw={90} lift={(k) => 0.3 * k} />
      <Pulley at={[STACK[0], stackTop(), STACK[1]]} />
      <Cable path={() => [[STACK[0], stackTop() + 0.05, STACK[1] + 0.05], [STACK[0], 0.16, STACK[1] + 0.05], [0, 0.16, 0.1]]} />
    </>
  )
}

export const demos = [defineDemo({
  id: 'leg_extension',
  name: { en: 'Leg extension', de: 'Beinstrecken', fr: 'Extension des jambes', ar: 'تمديد الساقين' },
  phases: ['extend', 'lower'],
  tempo: { out: 1.3, hold: 0.5, back: 2 },
  view: 62,
  bounds: [[-0.72, 0, -0.62], [0.45, 1.6, 1.05]],
  muscles: { quads: 1 },
  pose: (k) => ({
    hips: HIPS,
    pelvis: { pitch: LEAN },
    head: { pitch: 8 },
    legs: { flex: 90 + LEAN, abduct: 0, bend: bend(k), ankle: -4 },
    arms: { hand: [0.27, SEAT + 0.015, 0.05], axis: [0, 0, 1], palm: [-0.4, -1, 0], elbow: [0.5, -0.4, -1] },
  }),
  expect: [
    { joint: 'knee', start: [85, 110], end: [0, 15] },
    { joint: 'hip', start: [70, 95], end: [70, 95] },
  ],
  Machine,
})]
