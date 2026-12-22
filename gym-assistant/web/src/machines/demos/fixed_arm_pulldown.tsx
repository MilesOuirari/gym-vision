import { Beam, Bent, Both, Cable, Cushion, FloorBar, Handle, Pivot, Pulley, stackTop, Swing, Tube, WeightStack } from '../kit'
import { defineDemo, turned, turnedDir, type V3 } from '../demo'
import { backPad, feetOn } from '../shared/body'
import { SeatOnPost, ThighRollers } from '../shared/back'

// Back against the pad, thighs held down. Two rigid arms turn on pivots behind the shoulders:
// the handles come from overhead in front of the head down and slightly outward to the sides
// of the shoulders. Nothing hangs from a cable, which is what sets it apart from a lat pulldown.
const HIPS: V3 = [0, 0.53, 0]
const LEAN = -7
const P: V3 = [0.4, 1.225, -0.485]
const SPREAD = 0.17
const AXIS: V3 = [1, SPREAD, 0]
const GRIP: V3 = [0.3, 1.6, 0.045]
const TURN = 60
const angle = (k: number): number => TURN * k
const hand = (k: number): V3 => turned(GRIP, P, AXIS, angle(k))
const BAR: V3 = [1, 0, 0.18]
const CRANK: V3 = [0.3, P[1] - 0.16, P[2] - 0.13] // the far ends of the arms, where the cable pulls
const TOWER = -0.84
const TALL = 1.72

function Machine() {
  return (
    <>
      <SeatOnPost top={HIPS[1] - 0.072} z={0.08} size={[0.38, 0.42]} />
      <ThighRollers y={0.695} z={0.3} foot={[0, 0.05, 0.3]} />
      <Cushion {...backPad(HIPS, LEAN, 0.3)} size={[0.3, 0.5]} name="back pad" />
      <FloorBar from={[0, TOWER]} to={[0, 0.32]} w={0.08} />
      <FloorBar from={[-0.32, 0.22]} to={[0.32, 0.22]} />
      <FloorBar from={[-0.4, TOWER]} to={[0.4, TOWER]} />
      <Beam from={[0, 0.05, -0.5]} to={[0, TALL, -0.62]} w={0.09} d={0.08} />
      <Both>{(s) => <Tube key={s} from={[s * 0.08, 0.72, -0.53]} to={[s * 0.08, 0.76, -0.2]} r={0.018} />}</Both>
      <Beam from={[-0.35, P[1], P[2] - 0.055]} to={[0.35, P[1], P[2] - 0.055]} w={0.08} d={0.07} />
      <Beam from={[0, TALL, -0.6]} to={[0, TALL, TOWER]} w={0.07} d={0.06} face={[0, 1, 0]} />
      <Both>{(s) => {
        const p: V3 = [s * P[0], P[1], P[2]]
        const g = (d: number): V3 => [s * (GRIP[0] + BAR[0] * d), GRIP[1], GRIP[2] + BAR[2] * d]
        return (
          <group key={s}>
            <Beam from={[s * 0.35, P[1], P[2] - 0.055]} to={[s * 0.36, P[1], P[2] + 0.02]} w={0.08} d={0.05} />
            <Swing pivot={p} axis={[1, s * SPREAD, 0]} angle={angle}>
              <Pivot at={p} axis={[1, s * SPREAD, 0]} r={0.06} width={0.11} />
              <Bent points={[[s * 0.43, P[1], P[2]], [s * 0.455, 1.5, -0.47], [s * 0.46, 1.7, -0.34], [s * 0.45, 1.75, -0.16], g(0.13)]} r={0.029} finish="accent" tension={0.45} />
              <Handle from={g(0.13)} to={g(-0.08)} />
              <Tube from={g(-0.08)} to={g(-0.095)} r={0.02} finish="rubber" solid="ignore" />
              <Beam from={[s * 0.38, P[1], P[2]]} to={[s * CRANK[0], CRANK[1], CRANK[2]]} w={0.04} d={0.05} finish="accent" />
            </Swing>
          </group>
        )
      }}</Both>
      <WeightStack at={[0, TOWER]} yaw={180} height={TALL} plates={15} chosen={6} lift={(k) => 0.36 * k} />
      <Pulley at={[0, stackTop(TALL) + 0.02, TOWER + 0.055]} r={0.05} />
      <Pulley at={[0, 0.98, P[2] - 0.17]} r={0.045} />
      <Both>{(s) => <Cable key={s} path={(k) => { const c = turned(CRANK, P, AXIS, angle(k)); return [[0, 0.98, P[2] - 0.17], [s * c[0], c[1], c[2]]] }} />}</Both>
      <Cable path={() => [[0, stackTop(TALL) + 0.07, TOWER + 0.055], [0, 0.98, P[2] - 0.125 - 0.09]]} />
    </>
  )
}

export const demos = [defineDemo({
  id: 'fixed_arm_pulldown',
  name: { en: 'Machine pulldown', de: 'Latzug mit festen Armen', fr: 'Tirage vertical à bras fixes', ar: 'سحب علوي بأذرع ثابتة' },
  phases: ['pull', 'return'],
  tempo: { out: 1.3, hold: 0.45, back: 2 },
  view: 48,
  bounds: [[-0.6, 0, -1], [0.6, 1.85, 0.6]],
  muscles: { lats: 1, mid_back: 0.6, biceps: 0.55, rear_delts: 0.4 },
  pose: (k) => ({
    hips: HIPS,
    pelvis: { pitch: LEAN },
    head: { pitch: 4 },
    legs: feetOn(0.17, 0.42, 10),
    arms: { hand: hand(k), axis: turnedDir(BAR, AXIS, angle(k)), palm: [0, -0.2, 1], elbow: [0.9, -1, -0.1] },
  }),
  expect: [
    { joint: 'elbow', start: [5, 35], end: [100, 138] },
    { joint: 'shoulder', start: [135, 172], end: [20, 60] },
    { joint: 'trunk', start: [-15, 5], end: [-15, 5] },
  ],
  Machine,
})]
