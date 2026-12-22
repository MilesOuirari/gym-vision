import { Beam, Both, Pivot, Swing } from '../kit'
import { defineDemo, type V3 } from '../demo'
import { feetOn } from '../shared/body'
import { Base, BentArm, Grip, onLever, pivotFor, PressSeat, RearStack, shoulderOf, sweep } from '../shared/push'

// Upright against a tall back pad, a pair of grips on each side of the head. The press arms are
// hinged on the column behind the pad and rise from ear height to straight overhead.
const HIPS: V3 = [0, 0.56, 0.07]
const LEAN = -6
const GRIP: V3 = [0.37, 1.22, 0.165]
const END: V3 = [0.31, 1.64, 0.055]
const P = pivotFor(GRIP, END, 0.7)
const PIVOT: V3 = [0.3, P[1], P[2]]
const AXIS: V3 = [1, 0.1, 0]
const BAR: V3 = [1, 0.18, 0]
const ANGLE = sweep(GRIP, PIVOT, AXIS, shoulderOf(HIPS, LEAN))
const COLUMN = PIVOT[2] - 0.05
const STACK_Z = COLUMN - 0.32

function Machine() {
  return (
    <>
      <PressSeat hips={HIPS} lean={LEAN} seatTilt={1} post={0.17} back={0.88} column={[0, 0.9, COLUMN]} />
      <Base front={0.36} back={STACK_Z} half={0.32} halfBack={0.32} />
      <Beam from={[0, 0.04, COLUMN]} to={[0, 1.9, COLUMN]} w={0.1} d={0.09} />
      <Beam from={[0, 1.82, STACK_Z]} to={[0, 1.82, COLUMN]} w={0.07} d={0.05} face={[0, 1, 0]} />
      <Beam from={[-PIVOT[0], PIVOT[1], PIVOT[2]]} to={[PIVOT[0], PIVOT[1], PIVOT[2]]} w={0.07} d={0.07} face={[0, 1, 0]} />
      <Both>{(s) => {
        const p: V3 = [s * PIVOT[0], PIVOT[1], PIVOT[2]]
        const axis: V3 = [1, s * AXIS[1], 0]
        return (
          <Swing key={s} pivot={p} axis={axis} angle={(k) => ANGLE * k}>
            <Pivot at={p} axis={axis} r={0.055} width={0.11} />
            <BentArm points={[[s * 0.34, p[1], p[2]], [s * 0.44, p[1] - 0.01, p[2] + 0.08], [s * 0.49, p[1] - 0.04, p[2] + 0.36], [s * 0.485, 1.225, 0.06], [s * 0.445, 1.23, 0.165]]} />
            {/* second, palms-in grip */}
            <Grip at={[0.27, 1.23, 0.245]} bar={[0, 0, 1]} side={s} half={0.055} arm={[0.3, 1.22, 0.175]} />
            <Grip at={GRIP} bar={BAR} side={s} half={0.075} />
          </Swing>
        )
      }}</Both>
      <RearStack z={STACK_Z} height={1.95} lift={(k) => 0.38 * k} to={[0, 1.93, COLUMN]} />
    </>
  )
}

export const demos = [defineDemo({
  id: 'shoulder_press',
  name: { en: 'Machine shoulder press', de: 'Schulterdrücken an der Maschine', fr: 'Développé épaules à la machine', ar: 'ضغط الكتف على الجهاز' },
  phases: ['press', 'lower'],
  view: 40,
  bounds: [[-0.6, 0, -1.1], [0.6, 2.0, 0.7]],
  muscles: { front_delts: 1, side_delts: 0.8, triceps: 0.6, chest: 0.2, upper_traps: 0.3 },
  pose: (k) => ({
    hips: HIPS,
    pelvis: { pitch: LEAN },
    head: { pitch: 5 },
    legs: feetOn(0.18, 0.54, 13),
    arms: { ...onLever(GRIP, BAR, PIVOT, AXIS, ANGLE * k), palm: [0, 0, 1], elbow: [0.8, -1, 0.15] },
  }),
  expect: [
    { joint: 'elbow', start: [100, 135], end: [5, 35] },
    { joint: 'shoulder', start: [30, 70], end: [135, 175] },
    { joint: 'trunk', start: [-12, 2], end: [-12, 2] },
  ],
  Machine,
})]
