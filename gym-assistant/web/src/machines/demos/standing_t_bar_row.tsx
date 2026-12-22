import { Beam, Bent, Block, Both, FloorBar, Handle, Pivot, Plates, Swing, Tube } from '../kit'
import { addScaled, normalize } from '../../three/vec'
import { defineDemo, lerpN, turned, type V3 } from '../demo'

// Standing astride the bar on two raised foot plates, hips pushed back, flat back, soft knees.
// The bar is hinged on the floor behind; only the arms and shoulder blades move it.
const STEP = 0.14
const HIPS: V3 = [0, STEP + 0.862, -0.31]
const LEAN = 49
const P: V3 = [0, 0.12, -1.25]
const GRIP: V3 = [0.17, 0.652, 0.18]
const TURN = -15.3
const angle = (k: number): number => TURN * k
const hand = (k: number): V3 => turned(GRIP, P, [1, 0, 0], angle(k))
// the bar runs lower than the handles, which stand up from it on a bracket
const DIR = normalize([0, 0.285, 1])
const on = (r: number): V3 => addScaled(P, DIR, r)
const NEAR = 1.47

function Machine() {
  return (
    <>
      <Block at={[0, 0.02, -0.02]} size={[0.86, 0.04, 0.62]} finish="frame" name="platform" />
      <Both>{(s) => <group key={s}>
        <Block at={[s * 0.26, STEP / 2 + 0.01, -0.03]} size={[0.2, STEP - 0.025, 0.42]} finish="dark" name="step" />
        <Block at={[s * 0.26, STEP - 0.006, -0.03]} size={[0.22, 0.012, 0.44]} finish="touch" name="foot plate" />
        {[-0.18, -0.1, -0.02, 0.06, 0.14].map((z) => <Tube key={z} from={[s * 0.17, STEP, z]} to={[s * 0.35, STEP, z]} r={0.003} finish="dark" solid="ignore" segments={6} />)}
        <Block at={[s * 0.06, P[1], P[2]]} size={[0.025, 0.17, 0.12]} finish="frame" />
      </group>}</Both>
      <FloorBar from={[0, -1.3]} to={[0, 0.62]} w={0.09} />
      <FloorBar from={[-0.3, -1.25]} to={[0.3, -1.25]} />
      <FloorBar from={[-0.3, 0.62]} to={[0.3, 0.62]} />
      <Beam from={[0, 0.05, 0.6]} to={[0, 0.42, 0.6]} w={0.06} d={0.06} />
      <Bent points={[[-0.06, 0.52, 0.6], [-0.045, 0.44, 0.6], [0.045, 0.44, 0.6], [0.06, 0.52, 0.6]]} r={0.014} finish="dark" />
      <Swing pivot={P} angle={angle}>
        <Pivot at={P} r={0.045} width={0.1} />
        <Beam from={P} to={on(NEAR + 0.22)} w={0.055} d={0.055} finish="accent" />
        <Tube from={on(NEAR + 0.2)} to={on(NEAR + 0.27)} r={0.045} finish="dark" />
        <Plates at={on(NEAR + 0.28)} dir={DIR} count={3} r={0.165} />
        <Both>{(s) => <group key={s}>
          <Beam from={addScaled(on(NEAR - 0.07), [s, 0, 0], 0.03)} to={[s * 0.075, GRIP[1], GRIP[2]]} w={0.02} d={0.05} finish="accent" />
          <Handle from={[s * 0.085, GRIP[1], GRIP[2]]} to={[s * 0.265, GRIP[1], GRIP[2]]} />
        </group>}</Both>
        <Tube from={[-0.09, GRIP[1], GRIP[2]]} to={[0.09, GRIP[1], GRIP[2]]} r={0.013} finish="steel" />
      </Swing>
    </>
  )
}

export const demos = [defineDemo({
  id: 'standing_t_bar_row',
  name: { en: 'T-bar row', de: 'T-Bar-Rudern', fr: 'Rowing T-bar', ar: 'تجديف T-bar' },
  phases: ['row', 'return'],
  tempo: { out: 1.2, hold: 0.4, back: 1.8 },
  view: 110,
  bounds: [[-0.5, 0, -1.36], [0.5, 1.62, 0.78]],
  muscles: { mid_back: 1, lats: 1, rear_delts: 0.55, lower_back: 0.5, biceps: 0.5, forearms: 0.35, glutes: 0.25, hamstrings: 0.25 },
  pose: (k) => ({
    hips: HIPS,
    pelvis: { pitch: LEAN },
    spine: { pitch: -3 },
    girdle: { up: lerpN(0, -0.01, k), back: lerpN(-0.025, 0.03, k) },
    head: { pitch: -18 },
    legs: { foot: [0.25, STEP, -0.03], forward: [0.2, 0, 1], knee: [0.3, 0.2, 1] },
    arms: { hand: hand(k), axis: [1, 0, 0], palm: [0, -0.2, -1], elbow: [0.45, 0.5, -1] },
  }),
  expect: [
    { joint: 'elbow', start: [5, 35], end: [90, 135] },
    { joint: 'shoulder', start: [35, 65], end: [10, 50] },
    { joint: 'blades_back', start: [-5, -1], end: [1, 5] },
    { joint: 'trunk', start: [38, 60], end: [38, 60] },
    { joint: 'knee', start: [15, 45], end: [15, 45] },
    { joint: 'spine', start: [-10, 5], end: [-10, 5] },
  ],
  Machine,
})]
