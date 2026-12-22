import { Beam, Both, Pivot, Swing } from '../kit'
import { defineDemo, type V3 } from '../demo'
import { feetOn } from '../shared/body'
import { Base, BentArm, Grip, Horn, onLever, pivotFor, PressSeat, shoulderOf, Storage, sweep } from '../shared/push'

// Almost upright. The two levers are hinged behind the back and come forward beside the head;
// the handles rise from ear height to straight overhead. The plates ride at the rear.
const HIPS: V3 = [0, 0.56, 0.08]
const LEAN = -13
const GRIP: V3 = [0.375, 1.19, 0.15]
const END: V3 = [0.31, 1.63, 0.05]
const P = pivotFor(GRIP, END, 0.74)
const PIVOT: V3 = [0.36, P[1], P[2]]
const AXIS: V3 = [1, 0.11, 0]
const BAR: V3 = [1, 0.2, 0]
const ANGLE = sweep(GRIP, PIVOT, AXIS, shoulderOf(HIPS, LEAN))
const REAR = PIVOT[2] - 0.08

function Machine() {
  return (
    <>
      <PressSeat hips={HIPS} lean={LEAN} seatTilt={2} post={0.16} column={[0, 0.84, REAR + 0.02]} />
      <Base front={0.34} back={REAR} half={0.3} halfBack={0.5} />
      <Beam from={[0, 0.05, REAR]} to={[0, 0.88, REAR]} w={0.08} d={0.08} />
      <Both>{(s) => {
        const p: V3 = [s * PIVOT[0], PIVOT[1], PIVOT[2]]
        const axis: V3 = [1, s * AXIS[1], 0]
        return (
          <group key={s}>
            <BentArm finish="frame" r={0.036} points={[[s * 0.46, 0.05, REAR], [s * 0.44, 0.7, REAR], [s * 0.36, 1.08, REAR], [s * 0.36, PIVOT[1], PIVOT[2]]]} />
            <BentArm finish="frame" r={0.026} points={[[s * 0.05, 0.12, 0.1], [s * 0.3, 0.55, REAR + 0.2], [s * 0.42, 0.82, REAR + 0.02]]} />
            <Storage at={[s * 0.47, 0.42, REAR]} dir={[s, 0, 0]} />
            <Swing pivot={p} axis={axis} angle={(k) => ANGLE * k}>
              <Pivot at={p} axis={axis} r={0.055} width={0.12} />
              <BentArm points={[[s * 0.4, p[1], p[2]], [s * 0.5, p[1] - 0.005, p[2] + 0.1], [s * 0.54, 1.24, p[2] + 0.4], [s * 0.52, 1.185, 0.06], [s * 0.45, 1.19, 0.13]]} />
              <Horn at={[s * 0.545, p[1] - 0.02, p[2] + 0.24]} dir={[s, 0, 0]} />
              <Grip at={GRIP} bar={BAR} side={s} />
            </Swing>
          </group>
        )
      }}</Both>
      <Beam from={[-0.42, 0.86, REAR]} to={[0.42, 0.86, REAR]} w={0.07} d={0.06} face={[0, 1, 0]} />
    </>
  )
}

export const demos = [defineDemo({
  id: 'shoulder_press',
  name: { en: 'Plate-loaded shoulder press', de: 'Schulterpresse mit Scheiben', fr: 'Développé épaules à charge libre', ar: 'ضغط الكتف بالأقراص' },
  phases: ['press', 'lower'],
  view: 40,
  bounds: [[-0.74, 0, -0.95], [0.74, 1.75, 0.75]],
  muscles: { front_delts: 1, side_delts: 0.8, triceps: 0.6, chest: 0.25, upper_traps: 0.3 },
  pose: (k) => ({
    hips: HIPS,
    pelvis: { pitch: LEAN },
    head: { pitch: 8 },
    legs: feetOn(0.18, 0.54, 13),
    arms: { ...onLever(GRIP, BAR, PIVOT, AXIS, ANGLE * k), palm: [0, 0, 1], elbow: [0.75, -1, 0.15] },
  }),
  expect: [
    { joint: 'elbow', start: [100, 135], end: [5, 35] },
    { joint: 'shoulder', start: [30, 70], end: [130, 170] },
    { joint: 'trunk', start: [-20, -5], end: [-20, -5] },
  ],
  Machine,
})]
