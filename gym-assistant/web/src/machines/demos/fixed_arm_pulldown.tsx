import { Beam, Bent, Both, Cable, FloorBar, Handle, Pivot, Pulley, stackTop, Swing, Tube, WeightStack } from '../kit'
import { defineDemo, lerpN, turned, turnedDir, type V3 } from '../demo'
import { feetOn } from '../shared/body'
import { ChestPadOnArm, SeatOnPost, ThighRollers } from '../shared/back'

// Facing the machine, chest on a pad, thighs held down. Two rigid arms turn on pivots in front:
// the handles come from overhead down and slightly outward to the sides of the shoulders.
// Nothing hangs from a cable, which is what sets it apart from a lat pulldown.
const HIPS: V3 = [0, 0.53, 0]
const LEAN = 1
const P: V3 = [0.42, 1.4, 0.75]
const SPREAD = 0.17
const AXIS: V3 = [1, SPREAD, 0]
const GRIP: V3 = [0.3, 1.64, 0.12]
const TURN = -61.5
const angle = (k: number): number => TURN * k
const hand = (k: number): V3 => turned(GRIP, P, AXIS, angle(k))
const BAR: V3 = [1, 0, -0.12]
const CRANK: V3 = [0.32, P[1] - 0.13, P[2] + 0.15] // the far ends of the arms, where the cable pulls
const POST = 0.82
const TOWER = 1.12
const TALL = 1.72
const LOW: V3 = [0, 1.02, 0.92]

function Machine() {
  return (
    <>
      <SeatOnPost top={HIPS[1] - 0.072} z={0.02} size={[0.38, 0.38]} />
      <ThighRollers y={0.695} z={0.3} foot={[0, 0.05, 0.3]} />
      <ChestPadOnArm hips={HIPS} pitch={LEAN} along={0.35} post={POST} />
      <FloorBar from={[0, -0.32]} to={[0, TOWER]} w={0.08} />
      <FloorBar from={[-0.32, -0.32]} to={[0.32, -0.32]} />
      <FloorBar from={[-0.42, TOWER]} to={[0.42, TOWER]} />
      <Beam from={[0, 0.05, POST]} to={[0, TALL, POST]} w={0.09} d={0.08} />
      <Beam from={[0, TALL, POST - 0.03]} to={[0, TALL, TOWER]} w={0.07} d={0.06} face={[0, 1, 0]} />
      <Beam from={[-0.36, P[1], P[2]]} to={[0.36, P[1], P[2]]} w={0.08} d={0.07} />
      <Both>{(s) => {
        const p: V3 = [s * P[0], P[1], P[2]]
        const g = (d: number): V3 => [s * (GRIP[0] + BAR[0] * d), GRIP[1], GRIP[2] + BAR[2] * d]
        return (
          <group key={s}>
            <Swing pivot={p} axis={[1, s * SPREAD, 0]} angle={angle}>
              <Pivot at={p} axis={[1, s * SPREAD, 0]} r={0.06} width={0.11} />
              <Bent points={[[s * 0.45, P[1], P[2]], [s * 0.465, 1.68, 0.64], [s * 0.465, 1.79, 0.45], [s * 0.455, 1.78, 0.25], g(0.13)]} r={0.029} finish="accent" tension={0.45} />
              <Handle from={g(0.13)} to={g(-0.08)} />
              <Tube from={g(-0.08)} to={g(-0.095)} r={0.02} finish="rubber" solid="ignore" />
              <Beam from={[s * 0.39, P[1], P[2]]} to={[s * CRANK[0], CRANK[1], CRANK[2]]} w={0.04} d={0.05} finish="accent" />
            </Swing>
          </group>
        )
      }}</Both>
      <WeightStack at={[0, TOWER]} yaw={180} height={TALL} plates={15} chosen={6} lift={(k) => 0.36 * k} />
      <Pulley at={[0, stackTop(TALL) + 0.02, TOWER - 0.055]} r={0.05} />
      <Pulley at={LOW} r={0.045} />
      <Beam from={[0, LOW[1], POST]} to={[0, LOW[1], LOW[2] - 0.02]} w={0.06} d={0.04} face={[0, 1, 0]} finish="dark" />
      <Both>{(s) => <Cable key={s} path={(k) => { const c = turned(CRANK, P, AXIS, angle(k)); return [LOW, [s * c[0], c[1], c[2]]] }} />}</Both>
      <Cable path={() => [[0, stackTop(TALL) + 0.02, TOWER - 0.105], [0, LOW[1], LOW[2] + 0.045]]} />
    </>
  )
}

export const demos = [defineDemo({
  id: 'fixed_arm_pulldown',
  name: { en: 'Machine pulldown', de: 'Latzug mit festen Armen', fr: 'Tirage vertical à bras fixes', ar: 'سحب علوي بأذرع ثابتة' },
  phases: ['pull', 'return'],
  tempo: { out: 1.3, hold: 0.45, back: 2 },
  view: 134,
  bounds: [[-0.62, 0, -0.42], [0.62, 1.88, 1.24]],
  muscles: { lats: 1, mid_back: 0.6, biceps: 0.55, rear_delts: 0.4 },
  pose: (k) => ({
    hips: HIPS,
    pelvis: { pitch: LEAN },
    girdle: { up: lerpN(0.035, -0.02, k), back: lerpN(0, 0.02, k) },
    head: { pitch: 0 },
    legs: feetOn(0.17, 0.42, 10),
    arms: { hand: hand(k), axis: turnedDir(BAR, AXIS, angle(k)), palm: [0, -0.2, 1], elbow: [0.9, -1, -0.1] },
  }),
  expect: [
    { joint: 'elbow', start: [5, 35], end: [100, 138] },
    { joint: 'shoulder', start: [135, 172], end: [20, 60] },
    { joint: 'blades_up', start: [1, 6], end: [-4, 0] },
    { joint: 'blades_back', start: [-3, 1], end: [1, 4] },
    { joint: 'trunk', start: [-15, 5], end: [-15, 5] },
  ],
  Machine,
})]
