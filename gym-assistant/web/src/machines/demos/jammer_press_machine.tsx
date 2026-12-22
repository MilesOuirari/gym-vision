import { Beam, Block, Both, FloorBar, Pivot, Swing, Tube } from '../kit'
import { defineDemo, lerpN, type V3 } from '../demo'
import { shouldersOf } from '../shared/body'
import { BentArm, Grip, Horn, onLever, pivotFor, Storage, sweep } from '../shared/push'

// Standing in a split stance between two long arms hinged low at the front of an open frame.
// Hips and legs start the push, the arms finish it, forward and up; the trunk stays one line.
const HIPS = (k: number): V3 => [0, lerpN(0.79, 0.868, k), lerpN(-0.07, 0.09, k)]
const PITCH = (k: number): number => lerpN(12, 16, k)
const GRIP: V3 = [0.27, 1.25, 0.35]
const END: V3 = [0.27, 1.52, 0.79]
const P = pivotFor(GRIP, END, 1.42, 1)
const PIVOT: V3 = [0.4, P[1], P[2]]
const AXIS: V3 = [1, 0, 0]
const BAR: V3 = [0, 0.56, -0.83]
const END_SHOULDER = shouldersOf(HIPS(1), PITCH(1))
const ANGLE = sweep(GRIP, PIVOT, AXIS, [0.218, END_SHOULDER[1], END_SHOULDER[2]], 0.625, 1)
const arm = (x: number, f: number, up = 0): V3 => [x, PIVOT[1] + (GRIP[1] - PIVOT[1]) * f + up, PIVOT[2] + (GRIP[2] - PIVOT[2]) * f + up * 0.6]
const FRONT = PIVOT[2]
const REST = arm(0.42, 0.42, -0.05)

function Machine() {
  return (
    <>
      <Both>{(s) => (
        <group key={s}>
          <FloorBar from={[s * 0.5, -0.62]} to={[s * 0.5, FRONT + 0.18]} w={0.075} />
          {/* hinge bracket, and the arch that carries the rest for the arm */}
          <Beam from={[s * 0.5, 0.05, FRONT]} to={[s * 0.5, PIVOT[1] + 0.05, FRONT]} w={0.07} d={0.1} />
          <BentArm finish="frame" r={0.034} tension={0.35} points={[[s * 0.5, 0.06, FRONT - 0.12], [s * 0.5, 0.42, FRONT - 0.34], [s * 0.5, REST[1] - 0.04, REST[2] + 0.02], [s * 0.5, 0.42, REST[2] - 0.12], [s * 0.5, 0.06, REST[2] - 0.2]]} />
          <Block at={[s * 0.44, REST[1] - 0.035, REST[2] + 0.02]} size={[0.13, 0.05, 0.08]} rot={[42, 0, 0]} radius={0.015} finish="rubber" />
          <Storage at={[s * 0.535, 0.3, FRONT - 0.31]} dir={[s, 0, 0]} r={0.17} />
          <Swing pivot={[s * PIVOT[0], PIVOT[1], PIVOT[2]]} axis={AXIS} angle={(k) => ANGLE * k}>
            <Pivot at={[s * PIVOT[0], PIVOT[1], PIVOT[2]]} r={0.06} width={0.13} />
            <BentArm r={0.034} tension={0.3} points={[arm(s * 0.4, 0), arm(s * 0.405, 0.3), arm(s * 0.405, 0.8), arm(s * 0.38, 1.06)]} />
            <Horn at={arm(s * 0.44, 0.63)} dir={[s, 0, 0]} />
            {/* the grip, held at both ends */}
            <Tube from={[s * 0.27, GRIP[1] + 0.042, GRIP[2] - 0.062]} to={arm(s * 0.385, 1.05)} r={0.014} finish="steel" />
            <Tube from={[s * 0.27, GRIP[1] - 0.042, GRIP[2] + 0.062]} to={arm(s * 0.4, 0.95)} r={0.014} finish="steel" />
            <Grip at={GRIP} bar={BAR} side={s} half={0.085} />
          </Swing>
        </group>
      )}</Both>
      <FloorBar from={[-0.5, FRONT]} to={[0.5, FRONT]} />
      <FloorBar from={[-0.5, -0.62]} to={[0.5, -0.62]} w={0.06} h={0.03} />
      <Beam from={[-0.5, PIVOT[1] - 0.09, FRONT + 0.02]} to={[0.5, PIVOT[1] - 0.09, FRONT + 0.02]} w={0.06} d={0.06} face={[0, 1, 0]} />
      <Block at={[0, 0.004, -0.06]} size={[0.92, 0.008, 1.04]} radius={0.003} finish="mat" solid="ignore" />
    </>
  )
}

export const demos = [defineDemo({
  id: 'jammer_press',
  name: { en: 'Standing jammer press', de: 'Jammer Press im Stehen', fr: 'Jammer press debout', ar: 'ضغط الجامر واقفًا' },
  phases: ['drive', 'return'],
  tempo: { out: 1.1, hold: 0.35, back: 1.8 },
  view: 60,
  bounds: [[-0.72, 0, -0.75], [0.72, 1.75, 1.85]],
  muscles: { front_delts: 1, chest: 0.75, side_delts: 0.55, triceps: 0.7, quads: 0.45, glutes: 0.4, abs: 0.35, hamstrings: 0.25 },
  pose: (k) => {
    // the back heel lifts as the body drives forward
    const heel = lerpN(18, 34, k) * (Math.PI / 180)
    const hold = onLever(GRIP, BAR, PIVOT, AXIS, ANGLE * k)
    return {
      hips: HIPS(k),
      pelvis: { pitch: PITCH(k) },
      head: { pitch: lerpN(-8, -14, k) },
      legs: {
        left: { foot: [0.13, 0, 0.24], forward: [0.12, 0, 1], knee: [0.12, 0.2, 1] },
        right: { foot: [-0.15, 0.008, -0.3], at: 'ball', up: [0, Math.cos(heel), Math.sin(heel)], forward: [-0.12, -Math.sin(heel), Math.cos(heel)], knee: [-0.15, -0.2, 1] },
      },
      arms: { ...hold, palm: [-1, 0, 0], elbow: [0.5, -1, -0.15] },
    }
  },
  expect: [
    { joint: 'elbow', start: [100, 140], end: [5, 35] },
    { joint: 'shoulder', start: [5, 45], end: [90, 130] },
    { joint: 'knee', side: 'left', start: [45, 80], end: [15, 50] },
    { joint: 'trunk', start: [5, 25], end: [5, 25] },
    { joint: 'spine', start: [-8, 8], end: [-8, 8] },
  ],
  Machine,
})]
