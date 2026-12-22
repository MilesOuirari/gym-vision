import { Beam, Bent, Block, Both, Cushion, FloorBar, Handle, Pivot, Roller, Swing, Tube } from '../kit'
import { add, addScaled, normalize, sub } from '../../three/vec'
import { type DemoPose, defineDemo, jointsOf, lerpN, turned, type V3 } from '../demo'
import { seatPad } from '../shared/body'
import { CalfBar, Horns, onCalfBar, solveFor, table } from '../shared/legs_a'

// Seated upright with the balls of the feet on a low bar and two pads on the thighs just
// above the knees. Raising the heels lifts knees, pads and the plate-loaded lever.
const HIPS: V3 = [0, 0.585, -0.22]
const BAR: V3 = [0, 0.118, 0.29]
const R = 0.032
const LOW = -15
const HIGH = 34
const raise = (k: number): number => lerpN(LOW, HIGH, k)
const legs = (k: number): DemoPose['legs'] => ({ ...onCalfBar([0.12, BAR[1], BAR[2]], R, raise(k), 5), knee: [0.06, 1, 1] })

const PAD_R = 0.05
const ON_THIGH = 0.325 // from the hip along the thigh, just above the knee
const TOP_OF_THIGH = 0.083
/** The axis of the pads: resting on the thighs. */
const padOn = (k: number): V3 => {
  const j = jointsOf({ hips: HIPS, legs: legs(k) })
  const h: V3 = [0, j.left_hip[1], j.left_hip[2]]
  const d = normalize(sub([0, j.left_knee[1], j.left_knee[2]], h))
  return addScaled(addScaled(h, d, ON_THIGH), [0, d[2], -d[1]], TOP_OF_THIGH + PAD_R)
}
const PAD = padOn(0)
const PIVOT: V3 = [0, 0.4, 0.86]
const turn = table((k) => {
  const j = jointsOf({ hips: HIPS, legs: legs(k) })
  const h: V3 = [0, j.left_hip[1], j.left_hip[2]]
  const d = normalize(sub([0, j.left_knee[1], j.left_knee[2]], h))
  const above = (a: number): number => {
    const q = sub(turned(PAD, PIVOT, [1, 0, 0], a), h)
    return q[1] * d[2] - q[2] * d[1] - TOP_OF_THIGH - PAD_R
  }
  return solveFor(above, -4, 30)
})
const GRIP: V3 = [0.15, PAD[1] + 0.2, PAD[2] + 0.02]
const ELBOW_OF_LEVER: V3 = [0, PAD[1] + 0.105, 0.5]
const HORN: V3 = [0, ELBOW_OF_LEVER[1] - 0.02, 0.52]

function Machine() {
  return (
    <>
      <Cushion {...seatPad(HIPS, 0.03)} size={[0.38, 0.32]} thick={0.08} />
      <Beam from={[0, 0.05, -0.24]} to={[0, HIPS[1] - 0.17, -0.22]} w={0.08} d={0.09} />
      <Block at={[0, HIPS[1] - 0.175, -0.2]} size={[0.24, 0.03, 0.24]} />
      <FloorBar from={[0, -0.42]} to={[0, 0.96]} w={0.08} />
      <FloorBar from={[-0.3, -0.38]} to={[0.3, -0.38]} />
      <FloorBar from={[-0.32, PIVOT[2]]} to={[0.32, PIVOT[2]]} />
      {/* foot bar */}
      <CalfBar at={BAR} r={R} half={0.25} />
      <Both>{(s) => <Beam key={s} from={[s * 0.262, 0.03, BAR[2]]} to={[s * 0.262, BAR[1] + 0.045, BAR[2]]} w={0.018} d={0.11} />}</Both>
      <Beam from={[-0.262, 0.035, BAR[2]]} to={[0.262, 0.035, BAR[2]]} w={0.06} d={0.05} />
      {/* the post the lever hinges on, with the safety catch */}
      <Beam from={[0, 0.05, PIVOT[2] + 0.02]} to={[0, PIVOT[1] - 0.06, PIVOT[2]]} w={0.08} d={0.09} />
      <Both>{(s) => <Beam key={s} from={[s * 0.05, PIVOT[1] - 0.12, PIVOT[2]]} to={[s * 0.05, PIVOT[1] + 0.04, PIVOT[2]]} w={0.015} d={0.08} />}</Both>
      <Bent points={[[0.05, 0.16, PIVOT[2] - 0.03], [0.09, 0.2, PIVOT[2] - 0.06], [0.1, 0.42, PIVOT[2] - 0.16]]} r={0.011} finish="steel" tension={0.3} />
      <Tube from={[0.1, 0.41, PIVOT[2] - 0.157]} to={[0.1, 0.49, PIVOT[2] - 0.18]} r={0.017} finish="red" solid="ignore" />
      <Swing pivot={PIVOT} angle={turn}>
        <Pivot at={PIVOT} r={0.045} width={0.08} />
        <Beam from={PIVOT} to={ELBOW_OF_LEVER} w={0.055} d={0.07} finish="accent" />
        <Beam from={add(ELBOW_OF_LEVER, [0, -0.01, 0.03])} to={[0, PAD[1] + 0.105, PAD[2] - 0.03]} w={0.055} d={0.06} face={[0, 1, 0]} finish="accent" />
        <Horns at={HORN} half={0.05} count={2} r={0.19} />
        {/* the thigh pads hang from a cross-bar */}
        <Tube from={[-0.24, PAD[1] + 0.105, PAD[2]]} to={[0.24, PAD[1] + 0.105, PAD[2]]} r={0.019} finish="accent" />
        <Both>{(s) => <group key={s}>
          <Roller from={[s * 0.035, PAD[1], PAD[2]]} to={[s * 0.225, PAD[1], PAD[2]]} r={PAD_R} name="thigh pad" />
          <Beam from={[s * 0.238, PAD[1] + 0.115, PAD[2]]} to={[s * 0.238, PAD[1] - 0.015, PAD[2]]} w={0.012} d={0.035} finish="accent" />
          <Tube from={[s * GRIP[0], PAD[1] + 0.105, PAD[2]]} to={[s * GRIP[0], GRIP[1] - 0.05, GRIP[2]]} r={0.014} finish="accent" />
          <Handle from={[s * GRIP[0], GRIP[1] - 0.06, GRIP[2]]} to={[s * GRIP[0], GRIP[1] + 0.065, GRIP[2]]} />
        </group>}</Both>
      </Swing>
    </>
  )
}

export const demos = [defineDemo({
  id: 'seated_calf_raise',
  name: { en: 'Seated calf raise', de: 'Wadenheben sitzend', fr: 'Extension des mollets assis', ar: 'رفع السمانة جالسًا' },
  phases: ['raise', 'lower'],
  tempo: { out: 1.1, hold: 0.7, back: 1.7, rest: 0.4 },
  view: 74,
  elevation: 10,
  bounds: [[-0.42, 0, -0.55], [0.42, 1.42, 1.02]],
  muscles: { calves: 1 },
  pose: (k) => {
    const g = turned(GRIP, PIVOT, [1, 0, 0], turn(k))
    const up = sub(turned(add(GRIP, [0, 1, 0]), PIVOT, [1, 0, 0], turn(k)), g)
    return {
      hips: HIPS,
      pelvis: { pitch: 2 },
      head: { pitch: 6 },
      legs: legs(k),
      arms: { hand: g, axis: up, palm: [-1, 0, 0.35], elbow: [0.45, -1, -0.35] },
    }
  },
  expect: [
    { joint: 'ankle', start: [-35, -10], end: [20, 45] },
    { joint: 'knee', start: [75, 105], end: [75, 110] },
    { joint: 'trunk', start: [-5, 12], end: [-5, 12] },
  ],
  Machine,
})]
