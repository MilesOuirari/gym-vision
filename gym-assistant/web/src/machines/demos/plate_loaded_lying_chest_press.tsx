import { Beam, Both, Cushion, FloorBar, Pivot, Swing } from '../kit'
import { defineDemo, type V3 } from '../demo'
import { feetOn } from '../shared/body'
import { BentArm, Grip, Horn, onLever, pivotFor, shoulderOf, Storage, sweep } from '../shared/push'

// Flat on the back, one lever on each side of the bench, hinged low behind the head. The handles
// rise from just above mid-chest to over the shoulders, the path of a bench press.
const TOP = 0.45
const HIPS: V3 = [0, TOP + 0.08, 0.12]
const GRIP: V3 = [0.385, 0.765, -0.175]
const END: V3 = [0.32, 1.16, -0.32]
const P = pivotFor(GRIP, END, 0.88)
const PIVOT: V3 = [0.42, P[1], P[2]]
const AXIS: V3 = [1, 0.1, 0]
const BAR: V3 = [1, 0.12, 0.05]
const ANGLE = sweep(GRIP, PIVOT, AXIS, shoulderOf(HIPS, -90), 0.62)
const BENCH_BACK = -0.84 // z of the head end of the pad

function Machine() {
  const under = TOP - 0.1
  return (
    <>
      <Cushion at={[0, TOP, (BENCH_BACK + 0.3) / 2]} normal={[0, 1, 0]} long={[0, 0, 1]} size={[0.3, 0.3 - BENCH_BACK]} thick={0.08} name="bench" />
      <Beam from={[0, under, BENCH_BACK + 0.06]} to={[0, under, 0.22]} w={0.08} d={0.05} face={[0, 1, 0]} />
      <Beam from={[0, 0.05, 0.12]} to={[0, under, 0.12]} w={0.08} d={0.08} />
      <Beam from={[0, 0.05, -0.62]} to={[0, under, -0.62]} w={0.08} d={0.08} />
      <FloorBar from={[0, PIVOT[2] - 0.05]} to={[0, 0.2]} w={0.08} />
      <FloorBar from={[-0.27, 0.16]} to={[0.27, 0.16]} />
      <FloorBar from={[-0.58, PIVOT[2] - 0.05]} to={[0.58, PIVOT[2] - 0.05]} />
      <Beam from={[-0.36, PIVOT[1] - 0.2, PIVOT[2] - 0.04]} to={[0.36, PIVOT[1] - 0.2, PIVOT[2] - 0.04]} w={0.06} d={0.06} face={[0, 1, 0]} />
      <Both>{(s) => {
        const p: V3 = [s * PIVOT[0], PIVOT[1], PIVOT[2]]
        const axis: V3 = [1, s * AXIS[1], 0]
        return (
          <group key={s}>
            <BentArm finish="frame" r={0.036} points={[[s * 0.44, 0.05, PIVOT[2] - 0.05], [s * 0.38, 0.3, PIVOT[2] - 0.05], [s * 0.345, PIVOT[1] - 0.12, PIVOT[2] - 0.03], [s * 0.345, PIVOT[1] + 0.03, PIVOT[2]]]} />
            {/* rests the levers come down on, just below the start of the rep */}
            <BentArm finish="frame" r={0.024} points={[[s * 0.05, 0.3, -0.62], [s * 0.3, 0.32, -0.62], [s * 0.505, 0.42, -0.62], [s * 0.505, 0.6, -0.62]]} />
            <Storage at={[s * 0.14, 0.27, PIVOT[2] - 0.05]} dir={[0, 0, -1]} r={0.15} />
            <Swing pivot={p} axis={axis} angle={(k) => ANGLE * k}>
              <Pivot at={p} axis={axis} r={0.055} width={0.15} />
              <BentArm points={[[s * 0.44, p[1], p[2]], [s * 0.5, p[1] + 0.015, p[2] + 0.14], [s * 0.505, 0.665, -0.6], [s * 0.505, 0.705, -0.32], [s * 0.45, 0.765, -0.17]]} />
              <Horn at={[s * 0.535, 0.665, -0.66]} dir={[s, 0, 0]} />
              <Grip at={GRIP} bar={BAR} side={s} />
            </Swing>
          </group>
        )
      }}</Both>
    </>
  )
}

export const demos = [defineDemo({
  id: 'lying_press',
  name: { en: 'Lying machine bench press', de: 'Liegende Brustpresse mit Scheiben', fr: 'Développé couché à la machine', ar: 'ضغط الصدر مستلقيًا على الجهاز' },
  phases: ['press', 'lower'],
  view: 52,
  elevation: 15,
  bounds: [[-0.74, 0, -1.3], [0.74, 1.25, 0.75]],
  muscles: { chest: 1, front_delts: 0.6, triceps: 0.65 },
  pose: (k) => ({
    hips: HIPS,
    pelvis: { pitch: -90 },
    spine: { pitch: -3 },
    head: { pitch: 4 },
    legs: { ...feetOn(0.23, 0.5, 14), knee: [0.3, 1, 0.5] },
    arms: { ...onLever(GRIP, BAR, PIVOT, AXIS, ANGLE * k), palm: [0, 1, 0.35], elbow: [0.75, -0.6, 0.55] },
  }),
  expect: [
    { joint: 'elbow', start: [90, 125], end: [5, 35] },
    { joint: 'shoulder', start: [25, 70], end: [75, 105] },
    { joint: 'trunk', start: [-95, -85], end: [-95, -85] },
  ],
  Machine,
})]
