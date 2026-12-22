import { Beam, Bent, Block, Both, FloorBar, Handle, Pivot, Plates, Swing, Tube } from '../kit'
import { defineDemo, lerpN, turned, type V3 } from '../demo'
import { feetOn } from '../shared/body'
import { SeatOnPost, ThighRollers } from '../shared/back'

// Sitting upright facing the frame, thighs locked under the rollers. Two independent levers
// turn on an axle high in front; their long ends reach over the user with the handles, the
// short ends carry the plates and rise as the handles come down to the shoulders.
const HIPS: V3 = [0, 0.53, 0]
const LEAN = -7
const P: V3 = [0.47, 1.4, 0.75]
const GRIP: V3 = [0.37, 1.612, 0.075]
const TURN = -56
const angle = (k: number): number => TURN * k
const hand = (k: number): V3 => turned(GRIP, P, [1, 0, 0], angle(k))
const HORN: V3 = [0.47, 1.17, 1.1]

function Machine() {
  return (
    <>
      <SeatOnPost top={HIPS[1] - 0.072} z={0.05} />
      <ThighRollers y={0.695} z={0.3} foot={[0, 0.05, 0.3]} />
      <FloorBar from={[0, -0.34]} to={[0, 1.02]} w={0.08} />
      <FloorBar from={[-0.32, -0.34]} to={[0.32, -0.34]} />
      <FloorBar from={[-0.5, 1.02]} to={[0.5, 1.02]} />
      <Both>{(s) => <group key={s}>
        <Beam from={[s * 0.36, 0.04, 1.02]} to={[s * 0.2, P[1] - 0.02, P[2]]} w={0.07} d={0.07} />
        <Tube from={[s * 0.31, 0.45, 0.905]} to={[0, 0.45, 0.72]} r={0.02} />
      </group>}</Both>
      <Beam from={[0, 0.05, 0.62]} to={[0, P[1], P[2]]} w={0.07} d={0.07} />
      <Beam from={[-0.3, P[1], P[2]]} to={[0.3, P[1], P[2]]} w={0.08} d={0.08} />
      <Tube from={[-0.5, P[1], P[2]]} to={[0.5, P[1], P[2]]} r={0.024} finish="steel" />
      <Both>{(s) => {
        const x = s * P[0]
        return (
          <Swing key={s} pivot={[x, P[1], P[2]]} angle={angle}>
            <Pivot at={[x, P[1], P[2]]} r={0.06} width={0.1} />
            <Bent points={[[x, P[1], P[2]], [x, 1.68, 0.6], [x, 1.78, 0.4], [x, 1.76, 0.19], [x, GRIP[1], GRIP[2]]]} r={0.029} finish="accent" tension={0.45} />
            <Beam from={[x, P[1], P[2]]} to={HORN.map((v, i) => (i === 0 ? s * v : v)) as unknown as V3} w={0.05} d={0.065} finish="accent" />
            <Block at={[x, HORN[1], HORN[2]]} size={[0.06, 0.09, 0.09]} finish="accent" />
            <Plates at={[s * (P[0] + 0.05), HORN[1], HORN[2]]} dir={[s, 0, 0]} count={2} r={0.21} />
            <Tube from={[x, GRIP[1], GRIP[2]]} to={[s * 0.28, GRIP[1], GRIP[2]]} r={0.012} finish="steel" />
            <Handle from={[x - s * 0.03, GRIP[1], GRIP[2]]} to={[s * 0.285, GRIP[1], GRIP[2]]} />
          </Swing>
        )
      }}</Both>
    </>
  )
}

export const demos = [defineDemo({
  id: 'plate_loaded_lat_pulldown',
  name: { en: 'Plate-loaded lat pulldown', de: 'Latzug mit Scheiben', fr: 'Tirage vertical à disques', ar: 'سحب علوي بالأقراص' },
  phases: ['pull', 'return'],
  tempo: { out: 1.3, hold: 0.45, back: 2 },
  view: 126,
  bounds: [[-0.68, 0, -0.42], [0.68, 1.85, 1.35]],
  muscles: { lats: 1, mid_back: 0.6, biceps: 0.55, rear_delts: 0.4, forearms: 0.3 },
  pose: (k) => ({
    hips: HIPS,
    pelvis: { pitch: LEAN },
    girdle: { up: lerpN(0.035, -0.02, k), back: lerpN(0, 0.02, k) },
    head: { pitch: 2 },
    legs: feetOn(0.17, 0.4, 10),
    arms: { hand: hand(k), axis: [1, 0, 0], palm: [0, -0.25, 1], elbow: [0.6, -1, -0.15] },
  }),
  expect: [
    { joint: 'elbow', start: [5, 35], end: [100, 138] },
    { joint: 'shoulder', start: [135, 170], end: [20, 55] },
    { joint: 'blades_up', start: [1, 6], end: [-4, 0] },
    { joint: 'blades_back', start: [-3, 1], end: [1, 4] },
    { joint: 'trunk', start: [-15, 5], end: [-15, 5] },
  ],
  Machine,
})]
