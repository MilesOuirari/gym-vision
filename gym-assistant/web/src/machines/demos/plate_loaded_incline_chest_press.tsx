import { Beam, Both, Pivot, Swing } from '../kit'
import { defineDemo, type V3 } from '../demo'
import { feetOn } from '../shared/body'
import { Base, BentArm, fromShoulder, Grip, Horn, onLever, pivotFor, PressSeat, shoulderOf, Storage, sweep } from '../shared/push'

// Leaning back about 33°, handles at the upper chest. The levers hang from high pivots behind
// the head, so the handles travel diagonally up and a little together.
const HIPS: V3 = [0, 0.55, 0.1]
const LEAN = -33
const GRIP: V3 = fromShoulder(HIPS, LEAN, 0.12, -0.04, 0.27)
const END: V3 = fromShoulder(HIPS, LEAN, 0.02, 0.14, 0.59)
const P = pivotFor(GRIP, END, 0.68)
const PIVOT: V3 = [0.3, P[1], P[2]]
const AXIS: V3 = [1, 0.1, 0.08]
const BAR: V3 = [1, 0.2, 0.14]
const ANGLE = sweep(GRIP, PIVOT, AXIS, shoulderOf(HIPS, LEAN))
const along = (f: number, x: number, up = 0): V3 => [x, PIVOT[1] + (GRIP[1] - PIVOT[1]) * f + up, PIVOT[2] + (GRIP[2] - PIVOT[2]) * f + up]

function Machine() {
  return (
    <>
      <PressSeat hips={HIPS} lean={LEAN} seatTilt={2} post={0.18} column={[0, 0.72, -0.52]} />
      <Base front={0.33} back={-0.86} half={0.3} halfBack={0.42} />
      <Beam from={[0, 0.05, -0.62]} to={[0, 0.8, -0.52]} w={0.08} d={0.08} />
      <Both>{(s) => {
        const m = (p: V3): V3 => [s * p[0], p[1], p[2]]
        const axis: V3 = [1, s * AXIS[1], s * AXIS[2]]
        return (
          <group key={s}>
            <BentArm finish="frame" r={0.034} tension={0.3} points={[[s * 0.38, 0.05, -0.86], [s * 0.35, 0.8, -0.86], [s * 0.3, PIVOT[1] - 0.14, -0.8], [s * 0.3, PIVOT[1], PIVOT[2]]]} />
            <BentArm finish="frame" r={0.026} points={[[s * 0.16, 0.05, -0.3], [s * 0.3, 0.75, -0.66], [s * 0.34, 1.0, -0.84]]} />
            <Storage at={[s * 0.39, 0.42, -0.86]} dir={[s, 0, 0]} />
            <Swing pivot={m(PIVOT)} axis={axis} angle={(k) => ANGLE * k}>
              <Pivot at={m(PIVOT)} axis={axis} r={0.055} width={0.11} />
              <BentArm points={[m(PIVOT), m(along(0.14, 0.44, 0.03)), m(along(0.5, 0.48, 0.06)), m(along(0.86, 0.46, 0.02)), m([GRIP[0] + 0.07, GRIP[1], GRIP[2]])]} />
              <Horn at={m(along(0.3, 0.49, 0.045))} dir={[s, 0, 0]} />
              <Grip at={GRIP} bar={BAR} side={s} />
            </Swing>
          </group>
        )
      }}</Both>
      <Beam from={[-0.36, 0.78, -0.86]} to={[0.36, 0.78, -0.86]} w={0.07} d={0.06} face={[0, 1, 0]} />
      <Beam from={[0, 0.78, -0.88]} to={[0, 0.74, -0.5]} w={0.07} d={0.06} face={[0, 1, 0]} />
      <Beam from={[-0.3, PIVOT[1] - 0.14, -0.8]} to={[0.3, PIVOT[1] - 0.14, -0.8]} w={0.06} d={0.06} face={[0, 1, 0]} />
    </>
  )
}

export const demos = [defineDemo({
  id: 'incline_press',
  name: { en: 'Plate-loaded incline press', de: 'Schrägbankdrücken mit Scheiben', fr: 'Développé incliné à charge libre', ar: 'ضغط الصدر المائل بالأقراص' },
  phases: ['press', 'lower'],
  view: 48,
  bounds: [[-0.72, 0, -0.95], [0.72, 1.75, 0.75]],
  muscles: { chest: 1, front_delts: 0.75, triceps: 0.6 },
  pose: (k) => ({
    hips: HIPS,
    pelvis: { pitch: LEAN },
    head: { pitch: 2 },
    legs: feetOn(0.19, 0.55, 14),
    arms: { ...onLever(GRIP, BAR, PIVOT, AXIS, ANGLE * k), palm: [0, 0.2, 1], elbow: [0.75, -0.8, -0.1] },
  }),
  expect: [
    { joint: 'elbow', start: [95, 130], end: [8, 35] },
    { joint: 'shoulder', start: [25, 65], end: [90, 120] },
    { joint: 'trunk', start: [-40, -25], end: [-40, -25] },
  ],
  Machine,
})]
