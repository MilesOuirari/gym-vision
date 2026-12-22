import { Beam, Both, Cushion, FootPlate, Pivot, Swing } from '../kit'
import { add, addScaled, scale } from '../../three/vec'
import { CONTACT, defineDemo, turnedDir, type V3 } from '../demo'
import { backPad, trunkOf } from '../shared/body'
import { Base, BentArm, Grip, Horn, onLever, shoulderOf, Storage } from '../shared/push'

// Lying back on a narrow pad. Each fly arm turns about a shaft that points through the shoulder
// joint, parallel to the trunk, so the elbow never has to bend: the arms sweep up and together.
// Because the shaft slopes, closing the arms lifts the plates.
const HIPS: V3 = [0, 0.5, 0.18]
const LEAN = -50
const T = trunkOf(LEAN)
const SHOULDER = shoulderOf(HIPS, LEAN)
const REACH = 0.622
const OPEN = 6 // degrees in front of the line of the shoulders
const CLOSED = 104
const AXIS: V3 = scale(T.up, -1)
const HUB = addScaled(SHOULDER, T.up, 0.4)
const out = turnedDir([1, 0, 0], AXIS, OPEN)
const GRIP = addScaled(addScaled(SHOULDER, out, REACH), T.up, -0.03)
const at = (r: number, up: number, deg = 0): V3 => addScaled(addScaled(HUB, turnedDir(out, AXIS, deg), r), T.up, up)
const FEET: V3 = [0.15, 0.17, 0.77]
const UP: V3 = [0, 0.9, -0.44]

function Machine() {
  const seat = HIPS[1] - CONTACT.hipToSeat
  const rear = HUB[2] - 0.12
  return (
    <>
      <Cushion at={[0, seat, HIPS[2] + 0.09]} normal={[0, 1, -0.06]} long={[0, 0.06, 1]} size={[0.32, 0.34]} name="seat" />
      <Cushion {...backPad(HIPS, LEAN, 0.4)} size={[0.23, 0.78]} name="back pad" />
      <Beam from={addScaled(backPad(HIPS, LEAN, 0.1).at, T.front, -0.1)} to={addScaled(backPad(HIPS, LEAN, 0.72).at, T.front, -0.1)} w={0.07} d={0.05} face={T.front} />
      <Beam from={[0, 0.05, HIPS[2] + 0.06]} to={[0, seat - 0.08, HIPS[2] + 0.06]} w={0.085} d={0.085} />
      <Base front={0.98} back={rear} half={0.26} halfBack={0.44} />
      {/* footrest */}
      <Beam from={[0, 0.05, 0.98]} to={[0, FEET[1] - 0.03, FEET[2] + 0.06]} w={0.07} d={0.06} />
      <FootPlate at={[0, FEET[1], FEET[2]]} normal={UP} long={[0, 0.44, 0.9]} size={[0.5, 0.3]} />
      {/* rear frame carrying the two shafts */}
      <Beam from={[0, 0.05, rear + 0.06]} to={addScaled([0, HUB[1], HUB[2]], T.front, -0.13)} w={0.08} d={0.08} />
      <Beam from={add(addScaled(HUB, T.up, 0.02), [-2 * HUB[0], 0, 0])} to={addScaled(HUB, T.up, 0.02)} w={0.07} d={0.06} face={T.up} />
      <Beam from={addScaled([0, HUB[1], HUB[2]], T.front, -0.14)} to={addScaled([0, HUB[1], HUB[2]], T.up, 0.02)} w={0.07} d={0.06} face={T.up} />
      <Both>{(s) => {
        const m = (p: V3): V3 => [s * p[0], p[1], p[2]]
        const axis: V3 = [0, s * AXIS[1], s * AXIS[2]]
        return (
          <group key={s}>
            <BentArm finish="frame" r={0.032} points={[[s * 0.4, 0.05, rear], [s * 0.36, 0.5, rear], [s * 0.25, HUB[1] - 0.06, HUB[2] - 0.03]]} />
            <Storage at={[s * 0.4, 0.34, rear]} dir={[s, 0, 0.0]} r={0.15} />
            <Swing pivot={m(HUB)} axis={axis} angle={(k) => (CLOSED - OPEN) * k}>
              <Pivot at={m(HUB)} axis={T.up} r={0.052} width={0.17} />
              <BentArm r={0.027} points={[m(at(0.03, -0.05)), m(at(0.36, -0.05)), m(at(0.58, -0.07)), m(at(REACH, -0.17)), m(at(REACH, -0.36))]} />
              {/* the horn trails the arm so the plates stay clear of each other when it closes */}
              <BentArm r={0.027} points={[m(at(0.03, 0.03, -20)), m(at(0.36, 0.05, -38))]} />
              <Horn at={m(at(0.36, 0.05, -38))} dir={m(T.up)} count={2} r={0.18} />
              <Grip at={GRIP} bar={T.up} side={s} half={0.075} />
            </Swing>
          </group>
        )
      }}</Both>
    </>
  )
}

export const demos = [defineDemo({
  id: 'chest_fly',
  name: { en: 'Plate-loaded chest fly', de: 'Butterfly mit Scheiben', fr: 'Écarté à charge libre', ar: 'تفتيح الصدر بالأقراص' },
  phases: ['close', 'open'],
  tempo: { out: 1.6, hold: 0.5, back: 2.1 },
  view: 34,
  elevation: 14,
  bounds: [[-0.92, 0, -0.85], [0.92, 1.45, 1.05]],
  muscles: { chest: 1, front_delts: 0.45 },
  pose: (k) => {
    const a = (CLOSED - OPEN) * k
    return {
      hips: HIPS,
      pelvis: { pitch: LEAN },
      head: { pitch: 4 },
      legs: { foot: FEET, up: UP, forward: [0.12, 0.44, 0.9], knee: [0.15, 1, 0.6] },
      arms: { ...onLever(GRIP, T.up, HUB, AXIS, a), palm: turnedDir([0, T.front[1], T.front[2]], AXIS, a), elbow: turnedDir(addScaled([0.25, 0, 0], T.front, -1), AXIS, a) },
    }
  },
  expect: [
    { joint: 'shoulder_out', start: [65, 90], end: [-20, 15] },
    { joint: 'elbow', start: [15, 45], end: [15, 45] },
    { joint: 'shoulder', start: [70, 100], end: [70, 100] },
  ],
  Machine,
})]
