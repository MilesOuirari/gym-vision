import { Beam, Block, Both, Cushion, FloorBar, FootPlate, Handle, Pivot, Plates, Roller, Swing, Tube } from '../kit'
import { add, addScaled, DEG } from '../../three/vec'
import { CONTACT, defineDemo, lerpN, type V3 } from '../demo'
import { seatPad } from '../shared/body'
import { footFrom } from '../shared/legs_a'

// Seated on a low seat with the heels on a small rest and the tops of the feet under a padded
// bar. Pulling the toes up toward the shins lifts the bar and the plates on its short lever.
const HIPS: V3 = [0, 0.575, -0.32]
const REST_Y = 0.15
/** The rounded heel turns on the spot; the lever hinges on the same line, just under the ankle. */
const HEEL: V3 = [0, REST_Y + 0.036, 0.2]
const TOES_DOWN = 20
const TOES_UP = -30
const point = (k: number): number => lerpN(TOES_DOWN, TOES_UP, k)
const dirs = (a: number): { up: V3; forward: V3 } => ({ up: [0, Math.cos(a * DEG), Math.sin(a * DEG)], forward: [0, -Math.sin(a * DEG), Math.cos(a * DEG)] })
/** Places on the foot: d metres toward the toes and h above the sole, seen from under the ankle. */
const onFoot = (a: number, x: number, d: number, h: number): V3 => {
  const { up, forward } = dirs(a)
  return add([x, 0, 0], addScaled(addScaled(HEEL, up, h - 0.036), forward, d + 0.024))
}
const at = (x: number, d: number, h: number): V3 => onFoot(TOES_DOWN, x, d, h)
const PAD_R = 0.036
const BAR_D = 0.112
const BAR_H = 0.058 + PAD_R
const X = 0.255

function Machine() {
  return (
    <>
      <Cushion {...seatPad(HIPS, 0.05)} size={[0.38, 0.36]} thick={0.08} />
      <Block at={[0, HIPS[1] - 0.17, -0.27]} size={[0.24, 0.03, 0.26]} />
      <Beam from={[0, 0.05, -0.32]} to={[0, HIPS[1] - 0.16, -0.29]} w={0.08} d={0.09} />
      <FloorBar from={[0, -0.52]} to={[0, 0.2]} w={0.08} />
      <FloorBar from={[-0.3, -0.48]} to={[0.3, -0.48]} />
      <FloorBar from={[-0.32, HEEL[2] - 0.03]} to={[0.32, HEEL[2] - 0.03]} w={0.1} />
      {/* heel rest */}
      <Beam from={[0, 0.05, HEEL[2] - 0.03]} to={[0, REST_Y - 0.03, HEEL[2] - 0.03]} w={0.2} d={0.07} />
      <FootPlate at={[0, REST_Y, HEEL[2] - 0.015]} normal={[0, 1, 0]} long={[0, 0, 1]} size={[0.44, 0.14]} />
      <Both>{(s) => <group key={s}>
        <Beam from={[s * (X + 0.03), 0.05, HEEL[2] - 0.03]} to={[s * (X + 0.03), HEEL[1], HEEL[2]]} w={0.03} d={0.08} />
        {/* seat handles */}
        <Tube from={[s * 0.08, HIPS[1] - 0.17, -0.3]} to={[s * 0.27, HIPS[1] - 0.17, -0.3]} r={0.015} />
        <Tube from={[s * 0.27, HIPS[1] - 0.17, -0.3]} to={[s * 0.27, HIPS[1] - CONTACT.hipToSeat, -0.3]} r={0.015} />
        <Handle from={[s * 0.27, HIPS[1] - CONTACT.hipToSeat, -0.32]} to={[s * 0.27, HIPS[1] - CONTACT.hipToSeat, -0.18]} />
      </group>}</Both>
      <Swing pivot={HEEL} angle={(k) => point(k) - TOES_DOWN}>
        <Both>{(s) => <group key={s}>
          <Pivot at={[s * X, HEEL[1], HEEL[2]]} r={0.036} width={0.045} />
          <Beam from={[s * X, HEEL[1], HEEL[2]]} to={at(s * X, BAR_D, BAR_H)} w={0.024} d={0.045} finish="accent" />
          <Beam from={at(s * X, BAR_D - 0.01, BAR_H)} to={at(s * X, 0.27, 0.13)} w={0.024} d={0.045} finish="accent" />
          <Roller from={at(s * 0.045, BAR_D, BAR_H)} to={at(s * 0.235, BAR_D, BAR_H)} r={PAD_R} name="foot pad" />
        </group>}</Both>
        <Tube from={at(-X, BAR_D, BAR_H)} to={at(X, BAR_D, BAR_H)} r={0.012} finish="steel" solid="ignore" />
        <Beam from={at(-X - 0.01, 0.27, 0.13)} to={at(X + 0.01, 0.27, 0.13)} w={0.045} d={0.035} finish="accent" />
        <Beam from={at(0, 0.27, 0.13)} to={at(0, 0.38, 0.2)} w={0.05} d={0.045} finish="accent" />
        <Both>{(s) => <Plates key={s} at={at(s * 0.035, 0.37, 0.193)} dir={[s, 0, 0]} count={1} r={0.12} thick={0.03} />}</Both>
      </Swing>
    </>
  )
}

export const demos = [defineDemo({
  id: 'tibialis_raise',
  name: { en: 'Seated tibialis raise', de: 'Fußheben sitzend (Tibialis)', fr: 'Relevé de pointes assis', ar: 'رفع مقدمة القدم جالسًا' },
  phases: ['raise', 'lower'],
  tempo: { out: 1, hold: 0.6, back: 1.7, rest: 0.4 },
  view: 58,
  elevation: 14,
  bounds: [[-0.36, 0, -0.6], [0.36, 1.42, 0.78]],
  muscles: { shins: 1 },
  pose: (k) => {
    const d = dirs(point(k))
    const ankle = onFoot(point(k), 0.125, 0, 0.0725)
    return {
      hips: HIPS,
      pelvis: { pitch: 0 },
      head: { pitch: 10 },
      legs: { ...footFrom(ankle, d.up, [0.06, d.forward[1], d.forward[2]]), knee: [0.06, 1, 0.6] },
      arms: { hand: [0.27, HIPS[1] - CONTACT.hipToSeat, -0.25], axis: [0, 0, 1], palm: [-0.35, -1, 0], elbow: [0.5, -0.3, -1] },
    }
  },
  expect: [
    { joint: 'ankle', start: [20, 45], end: [-30, -5] },
    { joint: 'knee', start: [70, 100], end: [70, 100] },
    { joint: 'hip', start: [75, 105], end: [75, 105] },
    { joint: 'trunk', start: [-8, 10], end: [-8, 10] },
  ],
  Machine,
})]
