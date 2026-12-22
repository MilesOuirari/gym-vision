import { Beam, Bent, Block, Both, FloorBar, Handle, Pivot, Plates, Swing, Tube } from '../kit'
import { defineDemo, lerpN, turned, turnedDir, type V3 } from '../demo'
import { feetOn } from '../shared/body'
import { ChestPadOnArm, SeatOnPost } from '../shared/back'

// Chest on an upright pad. The two levers stand on an axle near the floor and swing back, so
// the handles travel almost level to the lower ribs; plates on the front cranks are lifted.
const HIPS: V3 = [0, 0.53, 0]
const LEAN = 2
const P: V3 = [0.42, 0.13, 0.49]
const GRIP: V3 = [0.31, 0.835, 0.66]
const TURN = -40
const angle = (k: number): number => TURN * k
const hand = (k: number): V3 => turned(GRIP, P, [1, 0, 0], angle(k))
// neutral grips, tipped a little so that the wrist stays straight over the whole arc
const AXIS: V3 = [0, 1, 0.25]
const HORN: V3 = [0.42, 0.34, 0.89]

function Machine() {
  return (
    <>
      <SeatOnPost top={HIPS[1] - 0.072} z={0.02} size={[0.36, 0.38]} />
      <FloorBar from={[0, -0.32]} to={[0, 0.98]} w={0.08} />
      <FloorBar from={[-0.32, -0.32]} to={[0.32, -0.32]} />
      <FloorBar from={[-0.4, 0.98]} to={[0.4, 0.98]} />
      <Beam from={[0, 0.05, 0.62]} to={[0, 0.94, 0.62]} w={0.08} d={0.07} />
      <Beam from={[0, 0.05, 0.94]} to={[0, 0.6, 0.65]} w={0.06} d={0.05} />
      <ChestPadOnArm hips={HIPS} pitch={LEAN} along={0.35} post={0.62} />
      <Beam from={[-0.36, P[1], P[2]]} to={[0.36, P[1], P[2]]} w={0.08} d={0.08} />
      <Tube from={[-0.45, P[1], P[2]]} to={[0.45, P[1], P[2]]} r={0.024} finish="steel" />
      <Both>{(s) => {
        const x = s * P[0]
        const g = (d: number): V3 => [s * GRIP[0], GRIP[1] + AXIS[1] * d, GRIP[2] + AXIS[2] * d]
        return (
          <Swing key={s} pivot={[x, P[1], P[2]]} angle={angle}>
            <Pivot at={[x, P[1], P[2]]} r={0.06} width={0.1} />
            <Bent points={[[x, P[1], P[2]], [x, 0.45, 0.575], [x, GRIP[1] - 0.09, GRIP[2] - 0.022], [x, GRIP[1] + 0.09, GRIP[2] + 0.022], [s * (GRIP[0] + 0.04), GRIP[1] + 0.115, GRIP[2] + 0.029], g(0.105)]} r={0.027} finish="accent" tension={0.35} />
            <Tube from={g(-0.085)} to={[x, GRIP[1] - 0.085, GRIP[2] - 0.021]} r={0.014} finish="steel" />
            <Handle from={g(-0.095)} to={g(0.1)} />
            <Beam from={[x, P[1], P[2]]} to={[x, HORN[1], HORN[2]]} w={0.05} d={0.065} finish="accent" />
            <Block at={[x, HORN[1], HORN[2]]} size={[0.06, 0.09, 0.09]} finish="accent" />
            <Plates at={[s * (P[0] + 0.05), HORN[1], HORN[2]]} dir={[s, 0, 0]} count={2} r={0.21} />
          </Swing>
        )
      }}</Both>
    </>
  )
}

export const demos = [defineDemo({
  id: 'plate_loaded_seated_row',
  name: { en: 'Plate-loaded seated row', de: 'Rudern sitzend mit Scheiben', fr: 'Rowing assis à disques', ar: 'تجديف جالس بالأقراص' },
  phases: ['row', 'return'],
  tempo: { out: 1.2, hold: 0.5, back: 1.9 },
  view: 118,
  bounds: [[-0.65, 0, -0.42], [0.65, 1.35, 1.1]],
  muscles: { mid_back: 1, lats: 1, rear_delts: 0.55, biceps: 0.5, forearms: 0.3 },
  pose: (k) => ({
    hips: HIPS,
    pelvis: { pitch: LEAN },
    girdle: { up: lerpN(0, -0.01, k), back: lerpN(-0.025, 0.03, k) },
    head: { pitch: 0 },
    legs: feetOn(0.17, 0.42, 10),
    arms: { hand: hand(k), axis: turnedDir(AXIS, [1, 0, 0], angle(k)), palm: [-1, 0, 0], elbow: [0.35, -0.75, -1] },
  }),
  expect: [
    { joint: 'elbow', start: [5, 35], end: [100, 140] },
    { joint: 'shoulder', start: [55, 90], end: [15, 50] },
    { joint: 'blades_back', start: [-5, -1], end: [1, 5] },
    { joint: 'trunk', start: [-5, 15], end: [-5, 15] },
  ],
  Machine,
})]
