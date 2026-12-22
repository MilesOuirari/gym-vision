import { Beam, Both, Tube } from '../kit'
import { defineDemo, lerpN, type V3 } from '../demo'
import { BoltPlate, hipsUnder, Wall } from '../shared/cables'

// Hanging from the top rung, which sticks out, with the back against the ladder. The straight
// legs are lifted to the horizontal and lowered without swinging.
const RUNGS = -0.105 // front of the rungs, where the back lies
const R = 0.019
const LADDER = RUNGS - R
const TOP = 2.44
const OUT = 0.03 // the top rung stands in front of the others
const HALF = 0.33
const WIDE = 0.46

function Machine() {
  const back = LADDER - 0.03
  return (
    <>
      <Wall z={back - 0.1} width={1.9} height={2.75} />
      <Both>{(s) => <group key={s}>
        <Beam from={[s * WIDE, 0, back + 0.005]} to={[s * WIDE, 2.5, back + 0.005]} w={0.035} d={0.12} finish="wood" />
        {/* the shaped head that carries the top rung out */}
        <Beam from={[s * WIDE, TOP - 0.05, back]} to={[s * WIDE, TOP + 0.02, OUT + 0.035]} w={0.035} d={0.1} face={[0, 1, 0]} finish="wood" />
        {[0.35, 1.3, 2.2].map((y) => <BoltPlate key={y} at={[s * (WIDE + 0.045), y, back - 0.09]} normal={[0, 0, 1]} size={[0.09, 0.1]} />)}
        {[0.35, 1.3, 2.2].map((y) => <Beam key={y} from={[s * (WIDE + 0.022), y, back - 0.1]} to={[s * (WIDE + 0.022), y, back + 0.03]} w={0.008} d={0.07} face={[0, 1, 0]} finish="steel" />)}
      </group>}</Both>
      {Array.from({ length: 14 }, (_, i) => 0.16 + i * 0.16).map((y) => (
        <Tube key={y} from={[-WIDE, y, LADDER]} to={[WIDE, y, LADDER]} r={R} finish="wood" name="rung" />
      ))}
      <Tube from={[-WIDE - 0.01, TOP, OUT]} to={[WIDE + 0.01, TOP, OUT]} r={0.02} finish="touch" name="bar" />
    </>
  )
}

const shoulders = (k: number): V3 => [0, TOP + lerpN(-0.63, -0.612, k), 0.022]

export const demos = [defineDemo({
  id: 'hanging_leg_raise',
  name: { en: 'Hanging leg raise', de: 'Beinheben im Hang', fr: 'Relevé de jambes suspendu', ar: 'رفع الساقين معلقًا' },
  phases: ['raise', 'lower'],
  tempo: { out: 1.5, hold: 0.4, back: 2.2, rest: 0.4 },
  view: 58,
  bounds: [[-0.95, 0, -0.32], [0.95, 2.78, 0.98]],
  muscles: { abs: 1, hip_flexors: 1, obliques: 0.4, quads: 0.3, forearms: 0.45, lats: 0.3 },
  pose: (k) => {
    const pitch = lerpN(1, -14, k), spine = lerpN(0, 12, k)
    return {
      hips: hipsUnder(shoulders(k), pitch, spine),
      pelvis: { pitch }, spine: { pitch: spine },
      head: { pitch: lerpN(4, 10, k) },
      arms: { hand: [HALF, TOP, OUT], axis: [1, 0, 0], palm: [0, 0, 1], elbow: [1, -0.3, 0.5] },
      legs: { flex: lerpN(4, 101, k), abduct: -3, bend: lerpN(6, 10, k), ankle: lerpN(28, 22, k) },
    }
  },
  expect: [
    { joint: 'hip', start: [-5, 15], end: [80, 115] },
    { joint: 'knee', start: [0, 20], end: [0, 25] },
    { joint: 'elbow', start: [0, 35], end: [0, 45] },
    { joint: 'shoulder', start: [150, 180], end: [150, 180] },
  ],
  Machine,
})]
