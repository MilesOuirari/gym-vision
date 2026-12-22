import { Beam, Bent, Block, Both, Cable, Cushion, FloorBar, Handle, Pulley, Shift, stackTop, Tube, WeightStack } from '../kit'
import { add, DEG } from '../../three/vec'
import { type DemoPose, defineDemo, lerpN, type V3 } from '../demo'
import { ankleOf, CalfBar, legLength, onCalfBar, solveFor } from '../shared/legs_a'

// Standing tall with the balls of the feet on a narrow bar and the shoulders under two pads.
// The pads ride straight up and down on the column in front: the whole body rises and sinks
// as one piece, from the ankles.
const BAR: V3 = [0, 0.16, 0]
const R = 0.032
const LOW = -20
const HIGH = 33
const LEG = legLength(6)
const SHOULDER_Z = -0.035 // the shoulders stay over the bar
const raise = (k: number): number => lerpN(LOW, HIGH, k)

/** The body as a straight line from the ankle, leaning just enough to keep the shoulders under the pads. */
function body(k: number): { hips: V3; lean: number; shoulder: V3; foot: ReturnType<typeof onCalfBar> } {
  const foot = onCalfBar([0.12, BAR[1], BAR[2]], R, raise(k), 5)
  const a = ankleOf(foot)
  const at = (lean: number): { hips: V3; shoulder: V3 } => {
    const c = Math.cos(lean * DEG), s = Math.sin(lean * DEG)
    const hips: V3 = [0, a[1] + LEG * c, a[2] + LEG * s]
    return { hips, shoulder: [0, hips[1] + 0.4584 * c - 0.025 * s, hips[2] + 0.4584 * s + 0.025 * c] }
  }
  const lean = solveFor((l) => at(l).shoulder[2] - SHOULDER_Z, -15, 25)
  return { ...at(lean), lean, foot }
}
const B0 = body(0)
const rise = (k: number): number => body(k).shoulder[1] - B0.shoulder[1]
const PAD_Y = B0.shoulder[1] + 0.088
const COL = 0.5 // the rods of the column
const HAND: V3 = [0.2, B0.shoulder[1] - 0.07, 0.29]
const STACK_Z = 0.74
const H = 1.95

function Machine() {
  return (
    <>
      <CalfBar at={BAR} r={R} />
      <Both>{(s) => <group key={s}>
        <Beam from={[s * 0.285, 0.03, BAR[2]]} to={[s * 0.285, BAR[1] + 0.045, BAR[2]]} w={0.02} d={0.12} finish="frame" />
        <FloorBar from={[s * 0.285, -0.42]} to={[s * 0.285, 0.9]} />
        <Beam from={[s * 0.16, 0.05, COL + 0.1]} to={[s * 0.16, H, COL + 0.1]} w={0.06} d={0.07} />
        <Tube from={[s * 0.1, 0.06, COL]} to={[s * 0.1, H - 0.02, COL]} r={0.018} finish="steel" />
      </group>}</Both>
      <FloorBar from={[-0.285, COL + 0.1]} to={[0.285, COL + 0.1]} />
      <FloorBar from={[-0.285, -0.38]} to={[0.285, -0.38]} />
      <FloorBar from={[-0.285, COL]} to={[0.285, COL]} />
      <Block at={[0, H, COL + 0.06]} size={[0.4, 0.06, 0.2]} />
      <Block at={[0, H, COL + 0.2]} size={[0.1, 0.05, 0.2]} />
      <Shift by={(k) => [0, rise(k), 0]}>
        <Block at={[0, PAD_Y - 0.12, COL]} size={[0.27, 0.34, 0.075]} finish="accent" name="carriage" />
        <Both>{(s) => <group key={s}>
          <Cushion at={[s * 0.147, PAD_Y - 0.008, SHOULDER_Z + 0.01]} normal={[0, -1, -0.24]} long={[0, -0.24, 1]} size={[0.12, 0.23]} thick={0.08} name="shoulder pad" />
          <Bent points={[[s * 0.1, PAD_Y - 0.02, COL - 0.02], [s * 0.13, PAD_Y + 0.05, COL - 0.12], [s * 0.147, PAD_Y + 0.108, 0.2], [s * 0.147, PAD_Y + 0.108, SHOULDER_Z - 0.1]]} r={0.024} finish="accent" tension={0.4} />
          <Tube from={[s * 0.147, PAD_Y + 0.108, SHOULDER_Z - 0.085]} to={[s * 0.147, PAD_Y + 0.108, SHOULDER_Z - 0.11]} r={0.027} finish="dark" solid="ignore" />
          <Tube from={[s * 0.147, PAD_Y + 0.108, 0.05]} to={[s * 0.147, PAD_Y + 0.055, 0.04]} r={0.016} finish="accent" solid="ignore" />
          <Tube from={[s * 0.1, HAND[1], COL - 0.03]} to={[s * HAND[0], HAND[1], HAND[2] + 0.06]} r={0.014} finish="accent" />
          <Tube from={[s * HAND[0], HAND[1], HAND[2] + 0.065]} to={[s * HAND[0], HAND[1], HAND[2]]} r={0.014} finish="accent" />
          <Handle from={[s * (HAND[0] - 0.065), HAND[1], HAND[2]]} to={[s * (HAND[0] + 0.065), HAND[1], HAND[2]]} />
        </group>}</Both>
      </Shift>
      <WeightStack at={[0, STACK_Z + 0.06]} yaw={0} height={H} plates={18} chosen={9} lift={rise} />
      {/* the carriage pulls the stack up: down to the floor pulley, back under the column and over the top */}
      <Pulley at={[0, 0.2, COL + 0.045]} />
      <Pulley at={[0, stackTop(H) - 0.01, STACK_Z + 0.01]} r={0.05} />
      <Cable path={(k) => [[0, PAD_Y - 0.28 + rise(k), COL - 0.005], [0, 0.2, COL - 0.01]]} />
      <Cable path={() => [[0, 0.2, COL + 0.1], [0, stackTop(H), COL + 0.18]]} />
    </>
  )
}

export const demos = [defineDemo({
  id: 'standing_calf_raise',
  name: { en: 'Standing calf raise', de: 'Wadenheben stehend', fr: 'Extension des mollets debout', ar: 'رفع السمانة واقفًا' },
  phases: ['raise', 'lower'],
  tempo: { out: 1.2, hold: 0.7, back: 1.8, rest: 0.4 },
  view: 122,
  elevation: 8,
  bounds: [[-0.42, 0, -0.5], [0.42, 2.05, 0.98]],
  muscles: { calves: 1 },
  pose: (k): DemoPose => {
    const b = body(k)
    return {
      hips: b.hips,
      pelvis: { pitch: b.lean },
      head: { pitch: 2 },
      legs: { ...b.foot, knee: [0.05, 0, 1] },
      arms: { hand: add(HAND, [0, rise(k), 0]), axis: [1, 0, 0], palm: [0, -0.35, 1], elbow: [0.5, -1, 0] },
    }
  },
  expect: [
    { joint: 'ankle', start: [-35, -10], end: [20, 45] },
    { joint: 'knee', start: [0, 15], end: [0, 15] },
    { joint: 'hip', start: [-8, 15], end: [-8, 15] },
    { joint: 'trunk', start: [-6, 14], end: [-6, 14] },
  ],
  Machine,
})]
