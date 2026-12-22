import { add, addScaled, distance, normalize, sub } from '../../three/vec'
import { Beam, Both, Cushion, FloorBar, Handle, Pivot, Plates, Swing, Tube } from '../kit'
import { CONTACT, defineDemo, lerpN, type V3 } from '../demo'
import { at, elev, handleOf, leftShoulder, upperArmAt } from '../shared/arms'

// Sitting low with the arms at rest in front. In each hand a pair of bars: the fixed one lies
// in the palm, the fingers reach around the moving one and squeeze it against the fixed one.
const HIPS: V3 = [0, 0.48, -0.3]
const LEAN = 12
const S = leftShoulder(HIPS, LEAN)
const ARM = upperArmAt(S, -52)
const FORE = -16
const R = 0.012
const PALM = elev(FORE - 90)
const FIXED = handleOf(ARM.elbow, elev(FORE), [1, 0, 0], PALM, R)
// where the fingers hold the moving bar, open and closed, measured on the hand
const hold = (fingers: number, out: number): V3 => addScaled(addScaled(FIXED, elev(FORE), fingers), PALM, out)
const OPEN = hold(0.047, 0.042)
const SHUT = hold(0.018, 0.0165)
// the lever's shaft lies behind and a little below, at right angles to the squeeze
const d = normalize(sub(SHUT, OPEN))
const ARM_LENGTH = 0.36
const middle: V3 = [0, (OPEN[1] + SHUT[1]) / 2, (OPEN[2] + SHUT[2]) / 2]
const P: V3 = addScaled(middle, [0, d[2], -d[1]], ARM_LENGTH)
const TURN = (-2 * Math.asin(distance(OPEN, SHUT) / 2 / ARM_LENGTH) * 180) / Math.PI
const beyond = normalize(sub(at(0, OPEN), P))
const NECK = addScaled(P, beyond, ARM_LENGTH + 0.07)
const HORN = addScaled(NECK, elev(-42), 0.24) // the plates hang low, clear of the hands
const XF = 0.345

function Machine() {
  const seat = HIPS[1] - CONTACT.hipToSeat
  const x = FIXED[0]
  return (
    <>
      <FloorBar from={[0, -0.42]} to={[0, FIXED[2] + 0.06]} />
      <FloorBar from={[-0.24, -0.42]} to={[0.24, -0.42]} />
      <FloorBar from={[-XF - 0.05, FIXED[2] + 0.06]} to={[XF + 0.05, FIXED[2] + 0.06]} />
      <Cushion at={[0, seat, HIPS[2] + 0.02]} normal={[0, 1, 0.12]} long={[0, -0.12, 1]} size={[0.36, 0.3]} name="seat" />
      <Beam from={[0, 0.05, -0.3]} to={[0, seat - 0.08, -0.3]} w={0.09} d={0.09} />
      <Beam from={[0, seat - 0.13, -0.28]} to={P} w={0.06} d={0.05} face={[0, 1, 0]} />
      <Beam from={[0, 0.05, P[2]]} to={P} w={0.07} d={0.07} />
      <Pivot at={P} r={0.045} width={0.15} />
      <Both>{(s) => <group key={s}>
        {/* the fixed bar, on its upright from the base */}
        <Beam from={[s * XF, 0.05, FIXED[2] + 0.06]} to={at(s * XF, add(FIXED, [0, -0.01, 0]))} w={0.035} d={0.05} />
        <Tube from={at(s * (XF + 0.012), FIXED)} to={at(s * (x - 0.07), FIXED)} r={0.0105} finish="steel" solid="ignore" />
        <Handle from={at(s * (x + 0.07), FIXED)} to={at(s * (x - 0.07), FIXED)} r={R} />
      </group>}</Both>
      <Swing pivot={P} angle={(k) => TURN * k}>
        <Beam from={addScaled(P, [1, 0, 0], 0.052)} to={add(at(0.052, OPEN), [0, 0, 0.02])} w={0.02} d={0.05} finish="accent" face={[0, 1, 0]} />
        <Beam from={addScaled(P, [1, 0, 0], -0.052)} to={add(at(-0.052, OPEN), [0, 0, 0.02])} w={0.02} d={0.05} finish="accent" face={[0, 1, 0]} />
        <Beam from={at(0, OPEN)} to={NECK} w={0.05} d={0.05} finish="accent" face={[0, 1, 0]} />
        <Beam from={addScaled(NECK, elev(-42), -0.015)} to={HORN} w={0.05} d={0.05} finish="accent" face={[0, 1, 0]} />
        <Tube from={at(-(x + 0.075), OPEN)} to={at(x + 0.075, OPEN)} r={0.0105} finish="steel" solid="ignore" />
        <Both>{(s) => <group key={s}>
          <Handle from={at(s * (x + 0.07), OPEN)} to={at(s * (x - 0.07), OPEN)} r={R} />
          <Plates at={at(s * 0.045, HORN)} dir={[s, 0, 0]} count={2} r={0.145} thick={0.032} />
        </group>}</Both>
      </Swing>
    </>
  )
}

export const demos = [defineDemo({
  id: 'grip_squeeze',
  name: { en: 'Grip squeeze', de: 'Griffkraft: Zudrücken', fr: 'Serrage des poignées', ar: 'ضغط قبضة اليد' },
  phases: ['squeeze', 'release'],
  tempo: { out: 0.9, hold: 0.7, back: 1.4, rest: 0.4 },
  view: 60,
  elevation: 18,
  bounds: [[-0.45, 0, -0.5], [0.45, 1.25, 0.75]],
  muscles: { forearms: 1 },
  pose: (k) => ({
    hips: HIPS,
    pelvis: { pitch: LEAN },
    head: { pitch: 14 },
    legs: { foot: [0.29, 0, 0.12], forward: [0.3, 0, 1], knee: [0.5, 0.4, 1] },
    arms: { hand: FIXED, axis: [1, 0, 0], palm: PALM, elbow: ARM.dir, r: R, close: lerpN(0.3, 0.75, k) },
  }),
  expect: [
    { joint: 'fingers', start: [10, 40], end: [65, 100] },
    { joint: 'elbow', start: [20, 50], end: [20, 50] },
    { joint: 'shoulder', start: [30, 65], end: [30, 65] },
    { joint: 'trunk', start: [0, 25], end: [0, 25] },
  ],
  Machine,
})]
