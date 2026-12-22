import { Beam, Bent, Block, Both, FloorBar, Handle, Pivot, Plates, Swing, Tube } from '../kit'
import { CONTACT, defineDemo, turned, type V3 } from '../demo'
import { feetOn } from '../shared/body'
import { SeatOnPost } from '../shared/back'

// Sitting tall on a small seat between two plate-loaded levers. The arms hang straight and only
// hook on to the handles; the shoulders go straight up toward the ears and all the way down.
const HIPS: V3 = [0, 0.62, 0]
const SEAT = HIPS[1] - CONTACT.hipToSeat
const P: V3 = [0.42, 0.36, -0.52]
const GRIP: V3 = [0.31, 0.4445, 0.025]
const REACH = Math.hypot(GRIP[1] - P[1], GRIP[2] - P[2])
const RISE = 0.06
const START = Math.asin((GRIP[1] - P[1]) / REACH)
const angle = (k: number): number => -((Math.asin((GRIP[1] - P[1] + RISE * k) / REACH) - START) * 180) / Math.PI
const hand = (k: number): V3 => turned(GRIP, P, [1, 0, 0], angle(k))
const HORN: V3 = [0.42, 0.45, 0.36]

function Machine() {
  return (
    <>
      <SeatOnPost top={SEAT} z={0.02} size={[0.27, 0.32]} post={0.0} />
      <FloorBar from={[0, -0.62]} to={[0, 0.3]} w={0.08} />
      <FloorBar from={[-0.5, -0.55]} to={[0.5, -0.55]} />
      <FloorBar from={[-0.5, 0.24]} to={[0.5, 0.24]} />
      <Both>{(s) => <group key={s}>
        <Beam from={[s * P[0], 0.05, -0.55]} to={[s * P[0], P[1] - 0.06, P[2]]} w={0.07} d={0.08} />
        <Beam from={[s * (P[0] - 0.045), P[1] - 0.1, P[2]]} to={[s * (P[0] - 0.045), P[1] + 0.05, P[2]]} w={0.014} d={0.08} finish="dark" />
        <Beam from={[s * (P[0] + 0.045), P[1] - 0.1, P[2]]} to={[s * (P[0] + 0.045), P[1] + 0.05, P[2]]} w={0.014} d={0.08} finish="dark" />
        {/* rests under the levers */}
        <Beam from={[s * P[0], 0.05, 0.24]} to={[s * P[0], 0.345, 0.2]} w={0.055} d={0.055} />
        <Block at={[s * P[0], 0.36, 0.2]} size={[0.075, 0.03, 0.08]} finish="rubber" />
        <Swing pivot={[s * P[0], P[1], P[2]]} angle={angle}>
          <Pivot at={[s * P[0], P[1], P[2]]} r={0.045} width={0.1} />
          <Beam from={[s * P[0], P[1], P[2]]} to={[s * P[0], HORN[1], HORN[2]]} w={0.055} d={0.065} finish="accent" />
          <Bent points={[[s * (P[0] - 0.02), 0.405, -0.1], [s * GRIP[0], GRIP[1], -0.085], [s * GRIP[0], GRIP[1], -0.05]]} r={0.014} finish="steel" />
          <Bent points={[[s * (P[0] - 0.02), 0.43, 0.155], [s * GRIP[0], GRIP[1], 0.145], [s * GRIP[0], GRIP[1], 0.11]]} r={0.014} finish="steel" />
          <Handle from={[s * GRIP[0], GRIP[1], -0.055]} to={[s * GRIP[0], GRIP[1], 0.115]} />
          <Plates at={[s * (P[0] + 0.05), HORN[1], HORN[2]]} dir={[s, 0, 0]} count={2} r={0.21} />
          <Tube from={[s * P[0], HORN[1], HORN[2]]} to={[s * P[0], HORN[1] + 0.006, HORN[2] + 0.05]} r={0.035} finish="rubber" />
        </Swing>
      </group>}</Both>
      <Beam from={[-P[0], 0.17, -0.55]} to={[P[0], 0.17, -0.55]} w={0.06} d={0.05} face={[0, 1, 0]} />
    </>
  )
}

export const demos = [defineDemo({
  id: 'shrug_machine',
  name: { en: 'Machine shrug', de: 'Schulterheben an der Maschine', fr: 'Haussement d’épaules à la machine', ar: 'رفع الكتفين على الجهاز' },
  phases: ['raise', 'lower'],
  tempo: { out: 1.1, hold: 0.8, back: 1.6 },
  view: 142,
  bounds: [[-0.66, 0, -0.7], [0.66, 1.5, 0.7]],
  muscles: { upper_traps: 1, mid_back: 0.35, forearms: 0.35 },
  pose: (k) => ({
    hips: HIPS,
    pelvis: { pitch: 0 },
    girdle: { up: RISE * k },
    head: { pitch: 2 },
    legs: feetOn(0.17, 0.43, 10),
    arms: { hand: hand(k), axis: [0, 0, 1], palm: [-1, 0, 0], elbow: [0.3, -1, -1] },
  }),
  expect: [
    { joint: 'elbow', start: [0, 20], end: [0, 20] },
    { joint: 'shoulder', start: [0, 25], end: [0, 25] },
    { joint: 'blades_up', start: [-3, 1], end: [4.5, 7.5] },
    { joint: 'trunk', start: [-8, 12], end: [-8, 12] },
  ],
  Machine,
})]
