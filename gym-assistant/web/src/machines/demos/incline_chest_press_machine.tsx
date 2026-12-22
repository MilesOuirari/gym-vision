import { Beam, Both, Pivot, Swing } from '../kit'
import { defineDemo, type V3 } from '../demo'
import { feetOn } from '../shared/body'
import { Base, BentArm, fromShoulder, Grip, onLever, pivotFor, PressSeat, RearStack, shoulderOf, sweep } from '../shared/push'

// The selectorized incline press: seat and back leaning back, one press yoke hung from the head
// of the frame, the stack in its tower behind. Handles start just below the collarbones.
const HIPS: V3 = [0, 0.55, 0.12]
const LEAN = -30
const GRIP: V3 = fromShoulder(HIPS, LEAN, 0.12, -0.05, 0.265)
const END: V3 = fromShoulder(HIPS, LEAN, 0.03, 0.12, 0.59)
const P = pivotFor(GRIP, END, 0.72)
const PIVOT: V3 = [0.24, P[1], P[2]]
const AXIS: V3 = [1, 0.08, 0.06]
const BAR: V3 = [1, 0.2, 0.14]
const ANGLE = sweep(GRIP, PIVOT, AXIS, shoulderOf(HIPS, LEAN))
const along = (f: number, x: number, up = 0): V3 => [x, PIVOT[1] + (GRIP[1] - PIVOT[1]) * f + up, PIVOT[2] + (GRIP[2] - PIVOT[2]) * f + up]
const STACK_Z = -1.02
const COLUMN = STACK_Z + 0.3

function Machine() {
  const top = PIVOT[1]
  return (
    <>
      <PressSeat hips={HIPS} lean={LEAN} seatTilt={2} post={0.2} back={0.8} column={[0, 0.7, COLUMN]} />
      <Base front={0.36} back={STACK_Z} half={0.32} halfBack={0.3} />
      <Beam from={[0, 0.04, COLUMN]} to={[0, top, COLUMN]} w={0.09} d={0.08} />
      <Beam from={[0, top, COLUMN - 0.03]} to={[0, top, PIVOT[2] - 0.01]} w={0.08} d={0.07} face={[0, 1, 0]} />
      <Beam from={[0, top, STACK_Z]} to={[0, top, COLUMN]} w={0.07} d={0.05} face={[0, 1, 0]} />
      <Beam from={[-PIVOT[0], top, PIVOT[2]]} to={[PIVOT[0], top, PIVOT[2]]} w={0.065} d={0.065} face={[0, 1, 0]} />
      <Both>{(s) => {
        const m = (p: V3): V3 => [s * p[0], p[1], p[2]]
        const axis: V3 = [1, s * AXIS[1], s * AXIS[2]]
        return (
          <Swing key={s} pivot={m(PIVOT)} axis={axis} angle={(k) => ANGLE * k}>
            <Pivot at={m(PIVOT)} axis={axis} r={0.055} width={0.1} />
            <BentArm points={[m([PIVOT[0] + 0.03, top, PIVOT[2]]), m(along(0.12, 0.38, 0.05)), m(along(0.45, 0.47, 0.08)), m(along(0.85, 0.46, 0.03)), m([GRIP[0] + 0.075, GRIP[1] + 0.012, GRIP[2] + 0.01])]} />
            {/* second, palms-in grip */}
            <Grip at={[0.43, GRIP[1] + 0.12, GRIP[2] + 0.04]} bar={[0, 0.8, 0.7]} arm={along(0.8, 0.465, 0.03)} side={s} half={0.055} />
            <Grip at={GRIP} bar={BAR} side={s} />
          </Swing>
        )
      }}</Both>
      <RearStack z={STACK_Z} height={1.86} lift={(k) => 0.4 * k} to={[0, top + 0.06, PIVOT[2] - 0.03]} />
    </>
  )
}

export const demos = [defineDemo({
  id: 'incline_press',
  name: { en: 'Machine incline press', de: 'Schrägbankdrücken an der Maschine', fr: 'Développé incliné à la machine', ar: 'ضغط الصدر المائل على الجهاز' },
  phases: ['press', 'lower'],
  view: 50,
  bounds: [[-0.55, 0, -1.15], [0.55, 1.92, 0.75]],
  muscles: { chest: 1, front_delts: 0.75, triceps: 0.6 },
  pose: (k) => ({
    hips: HIPS,
    pelvis: { pitch: LEAN },
    head: { pitch: 2 },
    legs: feetOn(0.19, 0.57, 14),
    arms: { ...onLever(GRIP, BAR, PIVOT, AXIS, ANGLE * k), palm: [0, 0.2, 1], elbow: [0.72, -0.85, -0.15] },
  }),
  expect: [
    { joint: 'elbow', start: [95, 130], end: [8, 35] },
    { joint: 'shoulder', start: [25, 65], end: [90, 120] },
    { joint: 'trunk', start: [-38, -22], end: [-38, -22] },
  ],
  Machine,
})]
