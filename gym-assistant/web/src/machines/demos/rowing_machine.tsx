import { Beam, Bent, Block, Both, Cable, Carry, Console, Cushion, FloorBar, Handle, Shift, Tube } from '../kit'
import { CONTACT, defineDemo, type FootOn, lerpN, type V3 } from '../demo'
import { addScaled } from '../../three/vec'
import { shouldersOf } from '../shared/body'
import { ahead, Fan, outOf, pulse } from '../shared/cardio'

// One stroke: t 0 at the catch. Drive: legs, then trunk, then arms. Return: arms, then trunk, then legs, and slower.
const legs = (t: number): number => pulse(t, 0.04, 0.32, 0.66, 1.04)
const trunk = (t: number): number => pulse(t, 0.17, 0.38, 0.55, 0.76)
const arms = (t: number): number => pulse(t, 0.27, 0.44, 0.47, 0.63)

const RAIL = 0.35
const SEAT = 0.41
const HIP_Y = SEAT + CONTACT.hipToSeat
const hips = (t: number): V3 => [0, HIP_Y, lerpN(-0.07, -0.49, legs(t))]
const pitch = (t: number): number => lerpN(19, -21, trunk(t))
/** Ball of the foot on the sloping footplate; at the catch the heel comes up a little. */
const PLATE = 46
const BALL: V3 = [0.1, 0.235, 0.47]
const foot = (t: number): FootOn => {
  return { foot: BALL, at: 'ball', forward: ahead(PLATE), up: outOf(PLATE), heel: 20 * (1 - legs(t)), knee: [0.16, 1, 0.3] }
}
/** The handle runs level: held on straight arms until the trunk has swung back, then drawn to the ribs. */
const HANDLE_Y = 0.7
const GRIP_X = 0.19
const handle = (t: number): V3 => {
  const s = shouldersOf(hips(t), pitch(t))
  const far = s[2] + Math.sqrt(0.638 ** 2 - (s[1] - HANDLE_Y) ** 2 - (0.218 - GRIP_X) ** 2)
  return [0, HANDLE_Y, lerpN(far, hips(t)[2] + 0.115, arms(t))]
}
const FAN: V3 = [0, 0.42, 1.36]
const EXIT: V3 = [0, 0.6, 1.02]

function Machine() {
  return (
    <>
      <FloorBar from={[-0.27, 1.5]} to={[0.27, 1.5]} />
      <FloorBar from={[-0.24, -0.98]} to={[0.24, -0.98]} />
      <Beam from={[0, RAIL, -1.02]} to={[0, RAIL + 0.01, 0.62]} w={0.05} d={0.075} face={[0, 1, 0]} finish="steel" />
      <Beam from={[0, RAIL - 0.052, -1.02]} to={[0, RAIL - 0.042, 0.62]} w={0.07} d={0.03} face={[0, 1, 0]} />
      <Beam from={[0, 0.05, -0.98]} to={[0, RAIL - 0.05, -0.92]} w={0.06} d={0.05} />
      <Block at={[0, RAIL, -1.03]} size={[0.075, 0.1, 0.03]} radius={0.01} finish="rubber" name="stop" />
      <Beam from={[0, RAIL - 0.02, 0.56]} to={[0, 0.46, 1.06]} w={0.075} d={0.1} />
      <Beam from={[0, 0.44, 1.02]} to={[0, 0.06, 1.48]} w={0.065} d={0.07} />
      {/* seat on its rollers */}
      <Shift by={(_, t) => [0, 0, hips(t)[2] - hips(0)[2]]}>
        <Cushion at={[0, SEAT, hips(0)[2] + 0.015]} normal={[0, 1, 0]} long={[1, 0, 0]} size={[0.25, 0.32]} thick={0.035} name="seat" />
        <Block at={[0, RAIL + 0.012, hips(0)[2] + 0.015]} size={[0.1, 0.05, 0.17]} radius={0.01} finish="accent" name="carriage" />
        <Both>{(s) => <group key={s}>{[-0.06, 0.09].map((z) => <Tube key={z} from={[s * 0.03, RAIL + 0.035, hips(0)[2] + z]} to={[s * 0.07, RAIL + 0.035, hips(0)[2] + z]} r={0.018} finish="dark" solid="ignore" />)}</group>}</Both>
      </Shift>
      {/* footplates with heel cups and straps */}
      <Beam from={[0, RAIL - 0.05, 0.5]} to={[0, 0.17, 0.46]} w={0.06} d={0.05} />
      <Tube from={[-0.17, 0.17, 0.46]} to={[0.17, 0.17, 0.46]} r={0.016} finish="steel" />
      <Both>{(s) => {
        const at = (along: number, out: number, x = 0): V3 => { const p = addScaled(addScaled(BALL, ahead(PLATE), along), outOf(PLATE), out); return [s * (BALL[0] + x), p[1], p[2]] }
        return (
          <group key={s}>
            <Beam from={at(-0.21, -0.013)} to={at(0.09, -0.013)} w={0.115} d={0.02} face={outOf(PLATE)} finish="touch" name="footplate" />
            {[-0.13, -0.07, -0.01, 0.05].map((a) => <Beam key={a} from={at(a, -0.001, -0.045)} to={at(a, -0.001, 0.045)} w={0.004} d={0.014} finish="dark" solid="ignore" />)}
            <Beam from={at(-0.208, -0.01)} to={at(-0.208, 0.03)} w={0.11} d={0.012} face={ahead(PLATE)} finish="touch" solid="ignore" />
            <Bent points={[at(-0.03, -0.01, 0.062), at(-0.03, 0.05, 0.056), at(-0.03, 0.078, 0.02), at(-0.03, 0.078, -0.02), at(-0.03, 0.05, -0.056), at(-0.03, -0.01, -0.062)]} r={0.009} finish="belt" tension={0.5} />
          </group>
        )
      }}</Both>
      {/* the fan in its cage, damper lever, chain guide, monitor on its arm */}
      <Fan at={FAN} r={0.29} width={0.16} turns={4} blades={10} />
      <Both>{(s) => <Beam key={s} from={[s * 0.1, FAN[1], FAN[2]]} to={[s * 0.055, 0.45, 1.0]} w={0.02} d={0.05} finish="dark" />}</Both>
      <Block at={[0, 0.54, 1.06]} size={[0.13, 0.2, 0.14]} radius={0.04} finish="dark" name="chain housing" />
      <Tube from={[-0.115, 0.43, 1.36]} to={[-0.13, 0.55, 1.29]} r={0.009} finish="red" />
      <Bent points={[[0, 0.62, 1.08], [0, 0.86, 1.16], [0, 1.0, 1.1]]} r={0.016} />
      <Console at={[0, 1.05, 1.07]} normal={[0, 0.15, -1]} size={[0.2, 0.17]} />
      <Cable path={(_, t) => [EXIT, handle(t)]} r={0.007} finish="steel" />
      <Carry at={(_, t) => handle(t)}>
        <Bent points={[[-0.26, -0.004, -0.02], [-0.12, 0, 0], [0, 0, 0.012], [0.12, 0, 0], [0.26, -0.004, -0.02]]} r={0.0135} finish="dark" tension={0.4} />
        <Both>{(s) => <Handle key={s} from={[s * 0.12, 0, 0]} to={[s * 0.26, -0.004, -0.02]} r={0.0165} />}</Both>
        <Block at={[0, 0, 0.022]} size={[0.05, 0.03, 0.035]} radius={0.008} finish="dark" solid="ignore" />
      </Carry>
    </>
  )
}

export const demos = [defineDemo({
  id: 'row',
  name: { en: 'Rowing', de: 'Rudern', fr: 'Rameur', ar: 'التجديف' },
  cycle: 2.6,
  phases: ['row'],
  view: 74,
  bounds: [[-0.4, 0, -1.08], [0.4, 1.36, 1.68]],
  muscles: { quads: 1, glutes: 0.9, hamstrings: 0.7, mid_back: 0.9, lats: 0.9, biceps: 0.5, lower_back: 0.5, rear_delts: 0.5, forearms: 0.4, abs: 0.4, calves: 0.35 },
  pose: (_, t) => {
    const h = handle(t)
    const a = arms(t)
    return {
      hips: hips(t),
      pelvis: { pitch: pitch(t) },
      head: { pitch: -pitch(t) * 0.55 },
      legs: foot(t),
      arms: { hand: [GRIP_X, h[1] - 0.002, h[2] - 0.009], axis: [1, -0.02, -0.12], palm: [0, -1, -0.15], elbow: [0.35 + 0.2 * a, -0.8, -0.3 - 0.9 * a], r: 0.0165 },
    }
  },
  expect: [
    { joint: 'knee', start: [100, 130], end: [5, 30] },
    { joint: 'trunk', start: [18, 35], end: [-30, -12] },
    { joint: 'elbow', start: [3, 30], end: [85, 125] },
    { joint: 'spine', start: [-6, 12], end: [-6, 12] },
  ],
  Machine,
})]
