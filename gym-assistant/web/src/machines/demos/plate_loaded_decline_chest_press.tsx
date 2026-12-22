import { Beam, Both, Pivot, Swing } from '../kit'
import { defineDemo, type V3 } from '../demo'
import { feetOn } from '../shared/body'
import { Base, BentArm, Grip, Horn, LapBelt, onLever, pivotFor, PressSeat, shoulderOf, Storage, sweep } from '../shared/push'

// Seated upright and belted in, handles at the lower chest. The levers hang from a gantry above
// the head and a little in front of it, so the handles go forward AND down; the plates sit on
// the front end of each lever and rise.
const HIPS: V3 = [0, 0.56, 0]
const LEAN = -6
const GRIP: V3 = [0.33, 0.895, 0.235]
const END: V3 = [0.27, 0.765, 0.52]
const P = pivotFor(GRIP, END, 0.86, 1)
const PIVOT: V3 = [0.32, P[1], P[2]]
const AXIS: V3 = [1, 0.1, 0]
const BAR: V3 = [1, 0, 0.16]
const ANGLE = sweep(GRIP, PIVOT, AXIS, shoulderOf(HIPS, LEAN))

function Machine() {
  return (
    <>
      <PressSeat hips={HIPS} lean={LEAN} column={[0, 0.9, -0.52]} />
      <LapBelt hips={HIPS} />
      <Base front={0.32} back={-0.62} half={0.3} halfBack={0.42} />
      <Beam from={[0, 0.05, -0.62]} to={[0, 0.95, -0.52]} w={0.08} d={0.08} />
      <Both>{(s) => {
        const p: V3 = [s * PIVOT[0], PIVOT[1], PIVOT[2]]
        const axis: V3 = [1, s * AXIS[1], 0]
        return (
          <group key={s}>
            <BentArm finish="frame" r={0.036} tension={0.35} points={[[s * 0.38, 0.05, -0.62], [s * 0.36, 1.0, -0.54], [s * 0.32, 1.72, -0.4], [s * 0.32, 1.86, -0.1], [s * 0.32, p[1] + 0.12, 0.36], p]} />
            <Storage at={[s * 0.395, 0.5, -0.585]} dir={[s, 0, 0]} />
            <Swing pivot={p} axis={axis} angle={(k) => ANGLE * k}>
              <Pivot at={p} axis={axis} r={0.055} width={0.11} />
              <BentArm points={[p, [s * 0.44, p[1] - 0.09, p[2] - 0.07], [s * 0.47, 1.25, 0.4], [s * 0.46, 1.0, 0.25], [s * 0.4, GRIP[1], GRIP[2] + 0.01]]} />
              <BentArm points={[[s * 0.4, p[1] - 0.05, p[2] - 0.04], [s * 0.45, p[1] - 0.04, p[2] + 0.1], [s * 0.45, p[1] - 0.1, p[2] + 0.26]]} />
              <Horn at={[s * 0.465, p[1] - 0.08, p[2] + 0.22]} dir={[s, 0, 0]} />
              <Grip at={GRIP} bar={BAR} side={s} />
            </Swing>
          </group>
        )
      }}</Both>
      <Beam from={[-0.36, 0.95, -0.545]} to={[0.36, 0.95, -0.545]} w={0.07} d={0.06} face={[0, 1, 0]} />
      <Beam from={[-0.32, 1.72, -0.4]} to={[0.32, 1.72, -0.4]} w={0.06} d={0.06} face={[0, 1, 0]} />
      <Beam from={[-0.32, 1.84, 0]} to={[0.32, 1.84, 0]} w={0.06} d={0.05} face={[0, 1, 0]} />
    </>
  )
}

export const demos = [defineDemo({
  id: 'decline_press',
  name: { en: 'Plate-loaded decline press', de: 'Negativ-Brustpresse mit Scheiben', fr: 'Développé décliné à charge libre', ar: 'ضغط الصدر السفلي بالأقراص' },
  phases: ['push', 'return'],
  view: 56,
  bounds: [[-0.7, 0, -0.72], [0.7, 1.92, 1.15]],
  muscles: { chest: 1, triceps: 0.7, front_delts: 0.4 },
  pose: (k) => ({
    hips: HIPS,
    pelvis: { pitch: LEAN },
    head: { pitch: 6 },
    legs: feetOn(0.17, 0.46, 12),
    arms: { ...onLever(GRIP, BAR, PIVOT, AXIS, ANGLE * k), palm: [0, -0.3, 1], elbow: [0.75, -0.6, -0.75] },
  }),
  expect: [
    { joint: 'elbow', start: [95, 130], end: [8, 35] },
    { joint: 'shoulder', start: [20, 60], end: [45, 75] },
    { joint: 'trunk', start: [-15, 0], end: [-15, 0] },
  ],
  Machine,
})]
