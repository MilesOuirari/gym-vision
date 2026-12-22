import { Beam, Bent, Both, Cable, FloorBar, Handle, Pivot, Pulley, stackTop, Swing, Tube, WeightStack } from '../kit'
import { defineDemo, lerpN, turned, turnedDir, type V3 } from '../demo'
import { feetOn } from '../shared/body'
import { ChestPadOnArm, SeatOnPost } from '../shared/back'

// Like a seated row, but the handles are wide and at shoulder height and the arms swing apart,
// so the elbows travel out and back, level with the shoulders: rear delts and upper back.
const HIPS: V3 = [0, 0.55, 0]
const LEAN = 2
const P: V3 = [0.5, 1.8, 0.45]
const SPREAD = 0.3 // how far the pivots are toed so that the handles part
const AXIS: V3 = [1, 0, SPREAD]
const GRIP: V3 = [0.36, 0.985, 0.668]
const TURN = 27
const angle = (k: number): number => TURN * k
const hand = (k: number): V3 => turned(GRIP, P, AXIS, angle(k))
const BAR: V3 = [1, 0.12, 0]
const TALL = 1.62
const STACK: readonly [number, number] = [-0.82, 0.74]

function Machine() {
  return (
    <>
      <SeatOnPost top={HIPS[1] - 0.072} z={0.02} size={[0.38, 0.4]} />
      <FloorBar from={[0, -0.32]} to={[0, 0.82]} w={0.08} />
      <FloorBar from={[-0.32, -0.32]} to={[0.32, -0.32]} />
      <FloorBar from={[-0.86, 0.74]} to={[0.42, 0.74]} />
      <Beam from={[0, 0.05, 0.74]} to={[0, P[1] + 0.02, 0.74]} w={0.09} d={0.08} />
      <ChestPadOnArm hips={HIPS} pitch={LEAN} along={0.36} size={[0.3, 0.4]} post={0.74} />
      <Beam from={[0, P[1] + 0.02, 0.78]} to={[0, P[1] + 0.02, P[2] - 0.03]} w={0.08} d={0.07} face={[0, 1, 0]} />
      <Beam from={[-0.46, P[1], P[2]]} to={[0.46, P[1], P[2]]} w={0.07} d={0.07} />
      <Both>{(s) => {
        const p: V3 = [s * P[0], P[1], P[2]]
        const x = s * 0.55
        const g = (d: number): V3 => [s * (GRIP[0] + BAR[0] * d), GRIP[1] + BAR[1] * d, GRIP[2]]
        return (
          <Swing key={s} pivot={p} axis={[1, 0, s * SPREAD]} angle={angle}>
            <Pivot at={p} axis={[1, 0, s * SPREAD]} r={0.055} width={0.1} />
            <Bent points={[[s * 0.53, P[1], P[2] + 0.01], [x, 1.5, 0.59], [x, 1.2, 0.65], [s * 0.535, GRIP[1] + 0.05, GRIP[2] + 0.005], g(0.11)]} r={0.027} finish="accent" tension={0.4} />
            <Handle from={g(0.115)} to={g(-0.085)} />
            <Tube from={g(-0.085)} to={g(-0.1)} r={0.02} finish="rubber" solid="ignore" />
          </Swing>
        )
      }}</Both>
      <WeightStack at={STACK} yaw={90} height={TALL} plates={13} chosen={4} lift={(k) => 0.3 * k} />
      <Pulley at={[STACK[0] + 0.03, stackTop(TALL) + 0.02, STACK[1]]} axis={[0, 0, 1]} r={0.045} />
      <Pulley at={[-0.06, stackTop(TALL) + 0.02, 0.74]} axis={[0, 0, 1]} r={0.045} />
      <Beam from={[STACK[0], TALL, 0.74]} to={[0, TALL, 0.74]} w={0.06} d={0.05} face={[0, 1, 0]} />
      <Pulley at={[-0.06, P[1], P[2] - 0.005]} r={0.05} />
      <Cable path={() => [[STACK[0] + 0.03, stackTop(TALL) + 0.065, 0.74 - 0.02], [-0.06, stackTop(TALL) + 0.065, 0.72], [-0.06, P[1] - 0.03, P[2] + 0.04]]} />
    </>
  )
}

export const demos = [defineDemo({
  id: 'upper_back_row_machine',
  name: { en: 'Upper back row', de: 'Oberer Rücken', fr: 'Rowing haut du dos', ar: 'تجديف أعلى الظهر' },
  phases: ['row', 'return'],
  tempo: { out: 1.2, hold: 0.5, back: 1.9 },
  view: 140,
  elevation: 13,
  bounds: [[-0.95, 0, -0.42], [0.62, 1.88, 0.92]],
  muscles: { rear_delts: 1, mid_back: 1, biceps: 0.35, lats: 0.3 },
  pose: (k) => ({
    hips: HIPS,
    pelvis: { pitch: LEAN },
    girdle: { back: lerpN(-0.025, 0.035, k) },
    head: { pitch: 0 },
    legs: feetOn(0.17, 0.42, 10),
    arms: { hand: hand(k), axis: turnedDir(BAR, AXIS, angle(k)), palm: [0, -1, 0], elbow: [1, -0.08, -0.25] },
  }),
  expect: [
    { joint: 'elbow', start: [5, 35], end: [90, 130] },
    { joint: 'shoulder', start: [75, 100], end: [70, 100] },
    { joint: 'shoulder_out', start: [5, 45], end: [55, 90] },
    { joint: 'blades_back', start: [-5, -1], end: [1, 5] },
    { joint: 'trunk', start: [-5, 15], end: [-5, 15] },
  ],
  Machine,
})]
