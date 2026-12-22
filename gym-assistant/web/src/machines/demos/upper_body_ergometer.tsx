import { Beam, Bent, Block, Both, Carry, Console, Cushion, FloorBar, Handle, Pivot, Swing, Tube } from '../kit'
import { defineDemo, type HandOn, opposite, type V3 } from '../demo'
import { backPad, feetOn, seatPad } from '../shared/body'
import { armsApart, Ring } from '../shared/cardio'

const HIPS: V3 = [0, 0.56, -0.3]
const PITCH = 1
/** The crank axle, level with the shoulders. */
const AXLE: V3 = [0, 1.0, 0.232]
const R = 0.15
const X = 0.21
/** t = 0: the left hand nearest the chest; it goes over the top and forward. */
const grip = (t: number): V3 => {
  const a = t * 2 * Math.PI - Math.PI / 2
  return [X, AXLE[1] + Math.cos(a) * R, AXLE[2] + Math.sin(a) * R]
}
const hand = (t: number): HandOn => ({ hand: grip(t), axis: [1, 0, 0], palm: [0, -1, 0.25], elbow: [0.55, -1, -0.15], r: 0.018 })

function Machine() {
  return (
    <>
      <FloorBar from={[-0.32, 0.8]} to={[0.32, 0.8]} />
      <FloorBar from={[-0.3, -0.62]} to={[0.3, -0.62]} />
      <Beam from={[0, 0.06, -0.62]} to={[0, 0.06, 0.8]} w={0.12} d={0.08} face={[0, 1, 0]} />
      {/* pedestal, telescoping post and the head with the cranks */}
      <Block at={[0, 0.3, 0.62]} size={[0.24, 0.46, 0.24]} radius={0.06} finish="dark" name="pedestal" />
      <Beam from={[0, 0.5, 0.62]} to={[0, 0.86, 0.6]} w={0.1} d={0.1} finish="steel" />
      <Tube from={[0.05, 0.6, 0.62]} to={[0.1, 0.6, 0.62]} r={0.022} finish="red" />
      <Block at={[0, 1.0, 0.4]} size={[0.17, 0.34, 0.6]} radius={0.08} finish="dark" name="head" />
      <Both>{(s) => <group key={s}>
        <Tube from={[s * 0.08, 1.0, 0.44]} to={[s * 0.092, 1.0, 0.44]} r={0.13} finish="frame" solid="ignore" segments={44} />
        <Ring at={[s * 0.092, 1.0, 0.44]} r={0.13} tube={0.006} finish="accent" />
        <Pivot at={[s * 0.1, AXLE[1], AXLE[2]]} r={0.042} width={0.05} />
        <Swing pivot={AXLE} angle={(_, t) => t * 360}>
          <Beam from={[s * 0.13, AXLE[1], AXLE[2]]} to={[s * 0.13, AXLE[1], AXLE[2] - s * R]} w={0.022} d={0.04} finish="accent" solid="ignore" />
          <Tube from={[s * 0.08, AXLE[1], AXLE[2]]} to={[s * 0.142, AXLE[1], AXLE[2]]} r={0.018} finish="steel" solid="ignore" />
        </Swing>
        <Carry at={(_, t) => { const p = grip(s === 1 ? t : opposite(t)); return [s * p[0], p[1], p[2]] }} along={() => [1, 0, 0]}>
          <Tube from={[0, s * -0.085, 0]} to={[0, s * 0.06, 0]} r={0.01} finish="steel" solid="ignore" />
          <Handle from={[0, -0.062, 0]} to={[0, 0.062, 0]} r={0.018} />
        </Carry>
      </group>}</Both>
      <Beam from={[0, 1.12, 0.6]} to={[0, 1.3, 0.62]} w={0.07} d={0.05} />
      <Console at={[0, 1.38, 0.6]} normal={[0, 0.35, -1]} size={[0.3, 0.2]} />
      {/* the seat that can be taken away */}
      <Beam from={[0, 0.08, -0.32]} to={[0, 0.4, -0.32]} w={0.09} d={0.09} finish="steel" />
      <Block at={[0, 0.13, -0.32]} size={[0.16, 0.12, 0.2]} radius={0.02} finish="accent" name="seat slide" />
      <Cushion {...seatPad(HIPS, 0.04)} size={[0.44, 0.4]} thick={0.08} name="seat" />
      <Cushion {...backPad(HIPS, PITCH, 0.24)} size={[0.4, 0.34]} thick={0.06} name="backrest" />
      <Bent points={[[0, 0.4, -0.36], [0, 0.42, -0.5], [0, 0.55, -0.49], [0, 0.86, -0.475]]} r={0.024} tension={0.3} />
    </>
  )
}

export const demos = [defineDemo({
  id: 'arm_cranking',
  name: { en: 'Arm cranking', de: 'Armkurbeln', fr: 'Pédalage des bras', ar: 'تدوير الذراعين' },
  cycle: 1.1,
  phases: ['pedal'],
  view: 58,
  bounds: [[-0.4, 0, -0.68], [0.4, 1.52, 0.88]],
  muscles: { front_delts: 1, side_delts: 0.6, chest: 0.7, mid_back: 0.8, biceps: 0.75, triceps: 0.75, lats: 0.5, forearms: 0.4, abs: 0.35 },
  pose: (_, t) => {
    const s = Math.cos(t * 2 * Math.PI) // left hand near: left shoulder a touch back
    return {
      hips: HIPS,
      pelvis: { pitch: PITCH },
      spine: { yaw: 3 * s },
      head: { yaw: -2 * s },
      legs: feetOn(0.17, 0.2, 8),
      arms: armsApart(hand, t),
    }
  },
  expect: [
    { joint: 'elbow', side: 'left', start: [90, 130], end: [8, 40] },
    { joint: 'elbow', side: 'right', start: [8, 40], end: [90, 130] },
    { joint: 'trunk', start: [-6, 8], end: [-6, 8] },
    { joint: 'knee', start: [75, 105], end: [75, 105] },
  ],
  Machine,
})]
