import { Beam, Block, Both, Cable, Cushion, FloorBar, FootPlate, Handle, Pivot, Pulley, stackTop, Swing, Tube, WeightStack } from '../kit'
import { add, addScaled, DEG } from '../../three/vec'
import { CONTACT, defineDemo, lerpN, type V3 } from '../demo'
import { backPad } from '../shared/body'
import { footFrom, legLength, onTrunk } from '../shared/legs_a'

// Seated with the legs almost straight and level. The balls of the feet are on a small pedal
// that turns about the line of the ankles: only the ankles move, the knees stay as they are.
const HIPS: V3 = [0, 0.54, -0.42]
const LEAN = -20
const REST = -20 // toes pulled back toward the shins
const POINTED = 36
const point = (k: number): number => lerpN(REST, POINTED, k)
const BEND = 9
const ANKLE: V3 = [0.13, 0.53, HIPS[2] + legLength(BEND)]
const soleOf = (a: number): { up: V3; forward: V3 } => ({
  up: [0, Math.sin(a * DEG), -Math.cos(a * DEG)],
  forward: [0.1, Math.cos(a * DEG), Math.sin(a * DEG)],
})
const S0 = soleOf(REST)
const toes: V3 = [0, S0.forward[1], S0.forward[2]]
/** The middle of the pedal, under the balls of the feet. */
const PEDAL: V3 = addScaled(addScaled([0, ANKLE[1], ANKLE[2]], S0.up, -0.0725), toes, 0.15)
const SEAT = HIPS[1] - CONTACT.hipToSeat
const T = onTrunk(HIPS, LEAN)
const STACK: readonly [number, number] = [-0.6, -0.1]
const H = 1.45
const X = 0.29

function Machine() {
  const under = addScaled(PEDAL, S0.up, -0.05)
  return (
    <>
      <Cushion at={add(HIPS, [0, -CONTACT.hipToSeat, 0.11])} normal={[0, 1, -0.05]} long={[0, 0.05, 1]} size={[0.42, 0.44]} thick={0.08} />
      <Cushion {...backPad(HIPS, LEAN, 0.3)} size={[0.38, 0.6]} thick={0.08} />
      <Beam from={T.p(0, 0.02, -0.2)} to={T.p(0, 0.56, -0.2)} w={0.08} d={0.06} face={T.front} />
      <Beam from={[0, SEAT - 0.115, -0.56]} to={[0, SEAT - 0.115, -0.08]} w={0.09} d={0.05} face={[0, 1, 0]} />
      {/* the seat slides on this rail to set the distance to the pedal */}
      <Beam from={[0, 0.05, -0.66]} to={[0, 0.3, -0.52]} w={0.07} d={0.07} />
      <Beam from={[0, 0.3, -0.56]} to={[0, 0.3, 0.02]} w={0.08} d={0.07} face={[0, 1, 0]} finish="steel" />
      <Beam from={[0, 0.05, -0.02]} to={[0, 0.32, -0.02]} w={0.08} d={0.08} />
      <Block at={[0, 0.32, -0.28]} size={[0.13, 0.13, 0.2]} finish="dark" />
      <Tube from={[0.06, 0.32, -0.28]} to={[0.12, 0.32, -0.28]} r={0.018} finish="red" solid="ignore" />
      <FloorBar from={[0, -0.7]} to={[0, ANKLE[2] + 0.2]} w={0.08} />
      <FloorBar from={[-0.32, -0.66]} to={[0.32, -0.66]} />
      <FloorBar from={[-0.36, ANKLE[2] + 0.16]} to={[0.36, ANKLE[2] + 0.16]} />
      <FloorBar from={[-0.6, -0.02]} to={[0.1, -0.02]} />
      <Both>{(s) => <group key={s}>
        <Tube from={[s * 0.04, SEAT - 0.115, -0.3]} to={[s * 0.29, SEAT - 0.115, -0.3]} r={0.016} />
        <Tube from={[s * 0.29, SEAT - 0.115, -0.3]} to={[s * 0.29, SEAT + 0.03, -0.3]} r={0.016} />
        <Handle from={[s * 0.29, SEAT + 0.03, -0.32]} to={[s * 0.29, SEAT + 0.03, -0.17]} />
        <Beam from={[s * X, 0.05, ANKLE[2] + 0.16]} to={[s * X, ANKLE[1], ANKLE[2]]} w={0.05} d={0.07} />
      </group>}</Both>
      <Swing pivot={[0, ANKLE[1], ANKLE[2]]} angle={(k) => point(k) - REST}>
        <Both>{(s) => <group key={s}>
          <Pivot at={[s * X, ANKLE[1], ANKLE[2]]} r={0.045} width={0.075} />
          <Beam from={[s * (X - 0.04), ANKLE[1], ANKLE[2]]} to={[s * (X - 0.04), under[1], under[2]]} w={0.025} d={0.05} finish="accent" />
        </group>}</Both>
        <Beam from={[-X + 0.03, under[1], under[2]]} to={[X - 0.03, under[1], under[2]]} w={0.05} d={0.04} face={S0.up} finish="accent" />
        <FootPlate at={PEDAL} normal={S0.up} long={toes} size={[0.46, 0.17]} />
        {/* the cam the cable runs over */}
        <Tube from={[-X - 0.045, ANKLE[1], ANKLE[2]]} to={[-X - 0.075, ANKLE[1], ANKLE[2]]} r={0.11} finish="accent" segments={36} name="cam" />
      </Swing>
      <WeightStack at={STACK} yaw={90} height={H} lift={(k) => 0.13 * k} />
      <Pulley at={[STACK[0] + 0.02, stackTop(H) + 0.02, STACK[1] + 0.05]} />
      <Pulley at={[-X - 0.06, 0.17, ANKLE[2] + 0.02]} />
      <Beam from={[-X - 0.06, 0.05, ANKLE[2] + 0.02]} to={[-X - 0.06, 0.17, ANKLE[2] + 0.02]} w={0.03} d={0.05} />
      <FloorBar from={[-X - 0.06, -0.02]} to={[-X - 0.06, ANKLE[2] + 0.16]} w={0.05} />
      <Cable path={() => [[-X - 0.06, ANKLE[1], ANKLE[2] - 0.108], [-X - 0.06, 0.17, ANKLE[2] - 0.036], [STACK[0] + 0.02, 0.2, STACK[1] + 0.1], [STACK[0] + 0.02, stackTop(H) + 0.02, STACK[1] + 0.1]]} />
      <Pulley at={[STACK[0] + 0.02, 0.2, STACK[1] + 0.05]} />
    </>
  )
}

export const demos = [defineDemo({
  id: 'seated_calf_press',
  name: { en: 'Seated calf press', de: 'Wadenpresse sitzend', fr: 'Presse à mollets assise', ar: 'ضغط السمانة جالسًا' },
  phases: ['push', 'return'],
  tempo: { out: 1.1, hold: 0.6, back: 1.7, rest: 0.4 },
  view: 60,
  elevation: 12,
  bounds: [[-0.75, 0, -0.95], [0.42, 1.5, 0.78]],
  muscles: { calves: 1 },
  pose: (k) => {
    const s = soleOf(point(k))
    return {
      hips: HIPS,
      pelvis: { pitch: LEAN },
      head: { pitch: 10 },
      legs: { ...footFrom(ANKLE, s.up, s.forward), knee: [0.12, 1, 0] },
      arms: { hand: [0.29, SEAT + 0.03, -0.25], axis: [0, 0, 1], palm: [-0.35, -1, 0], elbow: [0.6, -0.3, -1] },
    }
  },
  expect: [
    { joint: 'ankle', start: [-30, -5], end: [20, 45] },
    { joint: 'knee', start: [0, 20], end: [0, 20] },
    { joint: 'hip', start: [55, 90], end: [55, 90] },
  ],
  Machine,
})]
