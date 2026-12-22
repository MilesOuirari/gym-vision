import { Beam, Bent, Block, Both, FloorBar, Handle, Pivot, Plates, Swing, Tube } from '../kit'
import { defineDemo, lerpN, turned, type V3 } from '../demo'
import { feetOn } from '../shared/body'
import { ChestPadOnArm, SeatOnPost, ThighRollers } from '../shared/back'

// Chest on the pad, thighs under the roller. The levers rise from an axle in front at chest
// height, so the handles start high in front and come diagonally down and back to the chest,
// while the plates on the far ends go up.
const HIPS: V3 = [0, 0.53, 0]
const LEAN = 3
const P: V3 = [0.46, 0.86, 0.89]
const GRIP: V3 = [0.355, 1.42, 0.53]
const TURN = -54.5
const angle = (k: number): number => TURN * k
const hand = (k: number): V3 => turned(GRIP, P, [1, 0, 0], angle(k))
const HORN: V3 = [0.46, 0.53, 1.17]

function Machine() {
  return (
    <>
      <SeatOnPost top={HIPS[1] - 0.072} z={0.02} size={[0.36, 0.36]} />
      <ThighRollers y={0.695} z={0.3} foot={[0, 0.05, 0.3]} />
      <FloorBar from={[0, -0.32]} to={[0, 1.15]} w={0.08} />
      <FloorBar from={[-0.32, -0.32]} to={[0.32, -0.32]} />
      <FloorBar from={[-0.4, 1.15]} to={[0.4, 1.15]} />
      <Beam from={[0, 0.04, 1.13]} to={[0, 0.88, 0.87]} w={0.08} d={0.08} />
      <Beam from={[0, 0.84, 0.882]} to={[0, 1.0, 0.82]} w={0.07} d={0.07} />
      <ChestPadOnArm hips={HIPS} pitch={LEAN} along={0.37} post={0.835} armY={0.94} />
      <Beam from={[-0.37, P[1], P[2]]} to={[0.37, P[1], P[2]]} w={0.08} d={0.08} />
      <Tube from={[-0.49, P[1], P[2]]} to={[0.49, P[1], P[2]]} r={0.024} finish="steel" />
      <Both>{(s) => {
        const x = s * P[0]
        return (
          <Swing key={s} pivot={[x, P[1], P[2]]} angle={angle}>
            <Pivot at={[x, P[1], P[2]]} r={0.06} width={0.1} />
            <Bent points={[[x, P[1], P[2]], [x, 1.2, 0.86], [x, 1.38, 0.7], [x, GRIP[1] + 0.005, GRIP[2]]]} r={0.029} finish="accent" tension={0.45} />
            <Beam from={[x, P[1], P[2]]} to={[x, HORN[1], HORN[2]]} w={0.05} d={0.065} finish="accent" />
            <Block at={[x, HORN[1], HORN[2]]} size={[0.06, 0.09, 0.09]} finish="accent" />
            <Plates at={[s * (P[0] + 0.05), HORN[1], HORN[2]]} dir={[s, 0, 0]} count={2} r={0.21} />
            <Handle from={[x, GRIP[1], GRIP[2]]} to={[s * 0.275, GRIP[1], GRIP[2]]} />
          </Swing>
        )
      }}</Both>
    </>
  )
}

export const demos = [defineDemo({
  id: 'plate_loaded_high_row',
  name: { en: 'High row', de: 'Hohes Rudern', fr: 'Tirage haut', ar: 'تجديف من الأعلى' },
  phases: ['pull', 'return'],
  tempo: { out: 1.3, hold: 0.45, back: 2 },
  view: 122,
  bounds: [[-0.65, 0, -0.4], [0.65, 1.62, 1.45]],
  muscles: { lats: 1, mid_back: 0.9, upper_traps: 0.5, rear_delts: 0.5, biceps: 0.5, forearms: 0.3 },
  pose: (k) => ({
    hips: HIPS,
    pelvis: { pitch: LEAN },
    girdle: { up: lerpN(0.03, -0.015, k), back: lerpN(-0.025, 0.03, k) },
    head: { pitch: -4 },
    legs: feetOn(0.17, 0.4, 10),
    arms: { hand: hand(k), axis: [1, 0, 0], palm: [0, -1, 0.6], elbow: [0.55, -1, -0.5] },
  }),
  expect: [
    { joint: 'elbow', start: [5, 35], end: [100, 140] },
    { joint: 'shoulder', start: [110, 145], end: [15, 50] },
    { joint: 'blades_up', start: [1, 6], end: [-4, 0] },
    { joint: 'blades_back', start: [-5, -1], end: [1, 5] },
    { joint: 'trunk', start: [-5, 15], end: [-5, 15] },
  ],
  Machine,
})]
