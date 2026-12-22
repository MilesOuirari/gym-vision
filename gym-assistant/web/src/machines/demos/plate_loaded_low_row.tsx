import { Beam, Bent, Block, Both, FloorBar, Handle, Pivot, Plates, Swing, Tube } from '../kit'
import { defineDemo, lerpN, turned, type V3 } from '../demo'
import { feetOn } from '../shared/body'
import { ChestPadOnArm, SeatOnPost } from '../shared/back'

// Leaning onto a sloping chest pad, reaching down and forward. The levers hang from an axle
// high in front with the plates on their lower ends, so the handles travel up and back to the
// lower ribs and the elbows stay close to the body.
const HIPS: V3 = [0, 0.53, -0.14]
const LEAN = 17
const P: V3 = [0.42, 1.3, 0.62]
const GRIP: V3 = [0.31, 0.553, 0.532]
const TURN = 33.5
const angle = (k: number): number => TURN * k
const hand = (k: number): V3 => turned(GRIP, P, [1, 0, 0], angle(k))
const HORN: V3 = [0.42, 0.72, 0.62]

function Machine() {
  return (
    <>
      <SeatOnPost top={HIPS[1] - 0.072} z={HIPS[2] + 0.03} size={[0.36, 0.38]} />
      <FloorBar from={[0, -0.42]} to={[0, 1.02]} w={0.08} />
      <FloorBar from={[-0.32, -0.42]} to={[0.32, -0.42]} />
      <FloorBar from={[-0.42, 1.02]} to={[0.42, 1.02]} />
      <Beam from={[0, 0.04, 1.0]} to={[0, P[1], P[2] + 0.02]} w={0.09} d={0.08} />
      <Beam from={[0, 0.05, 0.42]} to={[0, 0.62, 0.8]} w={0.06} d={0.05} />
      <ChestPadOnArm hips={HIPS} pitch={LEAN} along={0.35} size={[0.27, 0.38]} post={0.79} armY={0.72} />
      <Beam from={[-0.35, P[1], P[2]]} to={[0.35, P[1], P[2]]} w={0.08} d={0.08} />
      <Tube from={[-0.45, P[1], P[2]]} to={[0.45, P[1], P[2]]} r={0.024} finish="steel" />
      <Both>{(s) => {
        const x = s * P[0]
        return (
          <Swing key={s} pivot={[x, P[1], P[2]]} angle={angle}>
            <Pivot at={[x, P[1], P[2]]} r={0.06} width={0.1} />
            <Bent points={[[x, P[1], P[2]], [x, 1.0, 0.655], [x, 0.72, 0.625], [x, GRIP[1] + 0.01, GRIP[2] + 0.02], [x - s * 0.02, GRIP[1], GRIP[2]]]} r={0.029} finish="accent" tension={0.45} />
            <Block at={[x, HORN[1], HORN[2]]} size={[0.07, 0.1, 0.09]} finish="accent" />
            <Plates at={[s * (P[0] + 0.05), HORN[1], HORN[2]]} dir={[s, 0, 0]} count={2} r={0.2} />
            <Handle from={[x, GRIP[1], GRIP[2]]} to={[s * 0.245, GRIP[1], GRIP[2]]} />
          </Swing>
        )
      }}</Both>
    </>
  )
}

export const demos = [defineDemo({
  id: 'plate_loaded_low_row',
  name: { en: 'Low row', de: 'Tiefes Rudern', fr: 'Tirage bas', ar: 'تجديف من الأسفل' },
  phases: ['row', 'return'],
  tempo: { out: 1.2, hold: 0.5, back: 1.9 },
  view: 114,
  bounds: [[-0.65, 0, -0.5], [0.65, 1.4, 1.12]],
  muscles: { lats: 1, mid_back: 0.9, biceps: 0.5, rear_delts: 0.4, forearms: 0.3 },
  pose: (k) => ({
    hips: HIPS,
    pelvis: { pitch: LEAN },
    girdle: { up: lerpN(0, -0.01, k), back: lerpN(-0.025, 0.03, k) },
    head: { pitch: -10 },
    legs: feetOn(0.17, 0.3, 10),
    arms: { hand: hand(k), axis: [1, 0, 0], palm: [0, -1, -0.4], elbow: [0.3, -0.7, -1] },
  }),
  expect: [
    { joint: 'elbow', start: [5, 35], end: [95, 135] },
    { joint: 'shoulder', start: [45, 80], end: [15, 50] },
    { joint: 'blades_back', start: [-5, -1], end: [1, 5] },
    { joint: 'trunk', start: [10, 28], end: [10, 28] },
  ],
  Machine,
})]
