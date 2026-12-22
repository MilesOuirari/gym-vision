import { Beam, Bent, Block, Both, Cushion, FloorBar, Handle, Swing, Tube } from '../kit'
import { CONTACT, defineDemo, type V3 } from '../demo'
import { CrankSet, legsApart, pedalStroke, Ring } from '../shared/cardio'

const HIPS: V3 = [0, 1.055, -0.24]
const CRANK: V3 = [0, 0.34, 0.06]
const WHEEL: V3 = [0, 0.33, 0.56]
const foot = pedalStroke({ centre: CRANK, x: 0.11 })
const SADDLE = HIPS[1] - CONTACT.hipToSeat - 0.012
const HAND: V3 = [0.2, 1.12, 0.62]

function Machine() {
  return (
    <>
      <FloorBar from={[-0.27, -0.5]} to={[0.27, -0.5]} />
      <FloorBar from={[-0.27, 0.78]} to={[0.27, 0.78]} />
      {/* the frame: low chain stay to the bottom bracket, seat tube, down tube to the head, fork over the flywheel */}
      <Beam from={[0, 0.08, -0.48]} to={[0, 0.36, 0.06]} w={0.05} d={0.07} />
      <Beam from={[0, 0.32, 0.03]} to={[0, 0.68, -0.13]} w={0.055} d={0.075} />
      <Beam from={[0, 0.34, 0.02]} to={[0, 0.76, 0.42]} w={0.055} d={0.085} />
      <Beam from={[0, 0.6, -0.1]} to={[0, 0.72, 0.38]} w={0.045} d={0.05} />
      <Beam from={[0, 0.64, 0.4]} to={[0, 0.86, 0.415]} w={0.06} d={0.08} />
      <Tube from={[0, 0.66, -0.12]} to={[0, SADDLE - 0.09, -0.215]} r={0.021} finish="steel" />
      <Beam from={[0, SADDLE - 0.078, -0.32]} to={[0, SADDLE - 0.078, -0.08]} w={0.035} d={0.025} face={[0, 1, 0]} finish="steel" solid="ignore" />
      <Tube from={[0, 0.8, 0.4]} to={[0, 1.08, 0.505]} r={0.021} finish="steel" />
      <Both>{(s) => <group key={s}>
        <Beam from={[s * 0.05, 0.74, 0.42]} to={[s * 0.05, WHEEL[1], WHEEL[2]]} w={0.018} d={0.05} />
        <Beam from={[s * 0.05, WHEEL[1], WHEEL[2]]} to={[s * 0.05, 0.08, 0.76]} w={0.018} d={0.05} />
        <Tube from={[s * 0.02, WHEEL[1], WHEEL[2]]} to={[s * 0.075, WHEEL[1], WHEEL[2]]} r={0.028} finish="dark" solid="ignore" />
        <Tube from={[s * 0.045, 0.7, -0.075]} to={[s * 0.075, 0.7, -0.09]} r={0.02} finish="dark" solid="ignore" />
        <Bent points={[[s * 0.02, 1.09, 0.51], [s * 0.1, 1.1, 0.52], [s * 0.19, 1.105, 0.53], [s * 0.2, 1.12, 0.59], [s * 0.2, 1.125, 0.69], [s * 0.18, 1.17, 0.72]]} r={0.014} finish="steel" tension={0.3} />
        <Handle from={[s * 0.2, 1.114, 0.55]} to={[s * 0.2, 1.128, 0.69]} r={0.0165} />
      </group>}</Both>
      <Bent points={[[0.1, 1.1, 0.52], [0.075, 1.12, 0.63], [0.05, 1.13, 0.69], [-0.05, 1.13, 0.69], [-0.075, 1.12, 0.63], [-0.1, 1.1, 0.52]]} r={0.013} finish="touch" />
      <Block at={[0, 1.105, 0.53]} size={[0.08, 0.02, 0.1]} radius={0.008} finish="dark" />
      {/* the heavy flywheel, bare */}
      <Swing pivot={WHEEL} angle={(_, t) => t * 720}>
        <Tube from={[-0.012, WHEEL[1], WHEEL[2]]} to={[0.012, WHEEL[1], WHEEL[2]]} r={0.235} finish="iron" segments={64} solid="ignore" />
        <Ring at={WHEEL} r={0.225} tube={0.02} finish="steel" />
        {[0, 1, 2, 3, 4].map((i) => { const a = (i / 5) * 2 * Math.PI; const p: V3 = [0, WHEEL[1] + Math.cos(a) * 0.13, WHEEL[2] + Math.sin(a) * 0.13]; return <Tube key={i} from={[-0.0135, p[1], p[2]]} to={[0.0135, p[1], p[2]]} r={0.042} finish={i === 0 ? 'accent' : 'dark'} solid="ignore" segments={24} /> })}
      </Swing>
      {/* belt guard, brake pad and the red resistance knob */}
      <Block at={[-0.055, 0.337, 0.3]} size={[0.03, 0.15, 0.6]} radius={0.014} finish="dark" name="belt guard" />
      <Tube from={[-0.074, CRANK[1], CRANK[2]]} to={[-0.038, CRANK[1], CRANK[2]]} r={0.1} finish="dark" solid="ignore" segments={40} />
      <Tube from={[0, 0.83, 0.24]} to={[0, 0.7, 0.29]} r={0.009} finish="steel" />
      <Tube from={[0, 0.86, 0.228]} to={[0, 0.82, 0.243]} r={0.024} finish="red" name="resistance knob" />
      <Block at={[0, 0.575, 0.5]} size={[0.045, 0.05, 0.07]} rot={[-35, 0, 0]} finish="dark" solid="ignore" name="brake" />
      <Cushion at={[0, SADDLE, -0.275]} normal={[0, 1, 0]} long={[0, 0, 1]} size={[0.16, 0.14]} thick={0.045} name="saddle" />
      <Cushion at={[0, SADDLE - 0.006, -0.15]} normal={[0, 1, 0]} long={[0, 0, 1]} size={[0.06, 0.2]} thick={0.04} name="saddle nose" />
      <CrankSet centre={CRANK} r={0.17} foot={foot} />
    </>
  )
}

export const demos = [defineDemo({
  id: 'cycling',
  name: { en: 'Indoor cycling, seated', de: 'Indoor Cycling im Sitzen', fr: 'Cyclisme en salle, assis', ar: 'ركوب الدراجة الداخلية جلوسًا' },
  cycle: 0.72,
  phases: ['pedal'],
  view: 70,
  bounds: [[-0.36, 0, -0.6], [0.36, 1.72, 0.88]],
  muscles: { quads: 1, glutes: 0.8, hamstrings: 0.6, calves: 0.6, abs: 0.3, hip_flexors: 0.3 },
  pose: (_, t) => ({
    hips: HIPS,
    pelvis: { pitch: 36 },
    spine: { pitch: 8 },
    head: { pitch: -28 },
    legs: legsApart(foot, t),
    arms: { hand: HAND, axis: [0, 0.1, 1], palm: [-1, -0.45, 0], elbow: [0.4, -1, -0.2], r: 0.0165 },
  }),
  expect: [
    { joint: 'knee', side: 'left', start: [85, 120], end: [20, 45] },
    { joint: 'knee', side: 'right', start: [20, 45], end: [85, 120] },
    { joint: 'trunk', start: [30, 50], end: [30, 50] },
    { joint: 'elbow', start: [10, 45], end: [10, 45] },
  ],
  Machine,
})]
