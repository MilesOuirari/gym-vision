import { Beam, Both, Pivot, Swing } from '../kit'
import { defineDemo, type V3 } from '../demo'
import { feetOn } from '../shared/body'
import { Base, BentArm, Grip, Horn, onLever, PressSeat, shoulderOf, Storage, sweep } from '../shared/push'

// Seated upright, two separate levers hung from pivots above and behind the head. Each carries
// its own plates; the handles start at mid-chest and move forward and slightly together.
const HIPS: V3 = [0, 0.56, 0]
const LEAN = -8
const PIVOT: V3 = [0.3, 1.74, 0.02]
const AXIS: V3 = [1, 0.12, 0]
const GRIP: V3 = [0.34, 0.915, 0.235]
const BAR: V3 = [1, 0, 0.16] // the grips are turned a little, square to the forearms
const ANGLE = sweep(GRIP, PIVOT, AXIS, shoulderOf(HIPS, LEAN))

function Machine() {
  return (
    <>
      <PressSeat hips={HIPS} lean={LEAN} column={[0, 0.9, -0.5]} />
      <Base front={0.3} back={-0.62} half={0.3} halfBack={0.42} />
      <Beam from={[0, 0.05, -0.62]} to={[0, 0.95, -0.49]} w={0.08} d={0.08} />
      <Both>{(s) => (
        <group key={s}>
          <BentArm finish="frame" r={0.034} tension={0.35} points={[[s * 0.38, 0.05, -0.62], [s * 0.34, 0.95, -0.49], [s * 0.3, 1.62, -0.27], [s * 0.3, 1.74, 0.02]]} />
          <Storage at={[s * 0.38, 0.5, -0.56]} dir={[s, 0, 0]} />
          <Swing pivot={[s * PIVOT[0], PIVOT[1], PIVOT[2]]} axis={[1, s * AXIS[1], 0]} angle={(k) => ANGLE * k}>
            <Pivot at={[s * PIVOT[0], PIVOT[1], PIVOT[2]]} axis={[1, s * AXIS[1], 0]} r={0.055} width={0.11} />
            <BentArm points={[[s * 0.31, 1.72, 0.03], [s * 0.45, 1.58, 0.07], [s * 0.485, 1.26, 0.13], [s * 0.47, 1.0, 0.21], [s * 0.41, 0.915, 0.25]]} />
            <Horn at={[s * 0.5, 1.36, 0.105]} dir={[s, 0, 0]} />
            <Grip at={GRIP} bar={BAR} side={s} />
          </Swing>
        </group>
      )}</Both>
      <Beam from={[-0.34, 0.95, -0.49]} to={[0.34, 0.95, -0.49]} w={0.07} d={0.06} face={[0, 1, 0]} />
      <Beam from={[-0.3, 1.62, -0.28]} to={[0.3, 1.62, -0.28]} w={0.06} d={0.06} face={[0, 1, 0]} />
    </>
  )
}

export const demos = [defineDemo({
  id: 'chest_press',
  name: { en: 'Plate-loaded chest press', de: 'Brustpresse mit Scheiben', fr: 'Développé assis à charge libre', ar: 'ضغط الصدر جالسًا بالأقراص' },
  phases: ['push', 'return'],
  view: 36,
  bounds: [[-0.72, 0, -0.72], [0.72, 1.85, 0.72]],
  muscles: { chest: 1, front_delts: 0.6, triceps: 0.6 },
  pose: (k) => ({
    hips: HIPS,
    pelvis: { pitch: LEAN },
    head: { pitch: 6 },
    legs: feetOn(0.17, 0.46, 12),
    arms: { ...onLever(GRIP, BAR, PIVOT, AXIS, ANGLE * k), palm: [0, -0.2, 1], elbow: [0.8, -0.62, -0.6] },
  }),
  expect: [
    { joint: 'elbow', start: [95, 130], end: [8, 35] },
    { joint: 'shoulder', start: [25, 60], end: [70, 100] },
    { joint: 'trunk', start: [-15, 0], end: [-15, 0] },
  ],
  Machine,
})]
