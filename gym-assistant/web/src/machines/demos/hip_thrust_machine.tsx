import { Beam, Block, Both, Cushion, FloorBar, FootPlate, Handle, Pivot, Plates, Roller, Swing, Tube } from '../kit'
import { add, addScaled, DEG } from '../../three/vec'
import { type DemoPose, defineDemo, lerpN, turned, type V3 } from '../demo'
import { trunkOf } from '../shared/body'
import { hipCrease, table, thrustHips, tilted } from '../shared/legs_a'

// From a low seat, shoulder blades on a back pad that turns with the trunk and a padded roller
// in the crease of the hips. The roller sits on two long arms with the plates: driving the
// hips up lifts them until trunk and thighs are one line.
const HINGE: V3 = [0, 0.355, -0.045] // the back pad turns here
const OFF = 0.1
const UNDER = 0.35
const LOW = -47
const HIGH = -92.5
const pitch = (k: number): number => lerpN(LOW, HIGH, k)
const TILT = 8
const sole = tilted(TILT, 11)
const FEET = { foot: [0.15, 0.085, 0.8] as V3, up: sole.up, forward: sole.forward, knee: [0.18, 1, 0.4] as V3 }
const body = (k: number): DemoPose => ({
  hips: thrustHips(HINGE, OFF + 0.084, UNDER, pitch(k)),
  pelvis: { pitch: pitch(k) },
  spine: { pitch: lerpN(5, 2, k) },
  head: { pitch: lerpN(8, 28, k) },
  legs: FEET,
})
const PAD_R = 0.06
const crease = (k: number): V3 => hipCrease(body(k), PAD_R)
const R0 = crease(0)
const R1 = crease(1)
/** Behind the back pad, as far from the roller's lowest place as from its highest: so the roller stays in the crease. */
const PIVOT: V3 = ((): V3 => {
  const z = -0.58
  const m = [(R0[1] + R1[1]) / 2, (R0[2] + R1[2]) / 2]
  return [0, m[0] - ((z - m[1]) * (R1[2] - R0[2])) / (R1[1] - R0[1]), z]
})()
const dir = (p: V3): number => Math.atan2(p[1] - PIVOT[1], p[2] - PIVOT[2]) / DEG
const turn = table((k) => dir(R0) - dir(crease(k)))
const roller = (k: number): V3 => turned(R0, PIVOT, [1, 0, 0], turn(k))
const X = 0.385 // the arms, outside the elbows
const HAND_X = 0.3
const horn = 0.52 // how far along the arm the plates are
const HORN: V3 = addScaled([0, 0, 0], [0, PIVOT[1] + (R0[1] - PIVOT[1]) * horn, PIVOT[2] + (R0[2] - PIVOT[2]) * horn], 1)
const T = trunkOf(LOW)
const back = addScaled(HINGE, T.front, OFF)
const fwd = tilted(TILT).forward
const DECK: V3 = addScaled([0, 0.085, 0.8], fwd, 0.01)
const SEAT_Z = body(0).hips[2]
const SEAT_Y = body(0).hips[1] - 0.078

function Machine() {
  return (
    <>
      {/* low seat between reps */}
      <Cushion at={[0, SEAT_Y, SEAT_Z + 0.04]} normal={[0, 1, 0]} long={[0, 0, 1]} size={[0.36, 0.26]} thick={0.045} name="seat" />
      {/* foot platform */}
      <FootPlate at={DECK} normal={sole.up} long={fwd} size={[0.66, 0.42]} />
      <Beam from={addScaled(add(DECK, [-0.32, 0, 0]), fwd, 0.18)} to={addScaled(add(DECK, [0.32, 0, 0]), fwd, 0.18)} w={0.05} d={0.05} finish="frame" solid="ignore" />
      <Both>{(s) => <group key={s}>
        <FloorBar from={[s * 0.27, -0.66]} to={[s * 0.27, 1.04]} />
        <Beam from={[s * 0.27, 0.04, PIVOT[2]]} to={[s * 0.27, PIVOT[1] + 0.03, PIVOT[2]]} w={0.06} d={0.08} />
        <Beam from={[s * 0.27, 0.05, PIVOT[2] + 0.3]} to={[s * 0.27, PIVOT[1] - 0.03, PIVOT[2] + 0.03]} w={0.045} d={0.045} />
        <Pivot at={[s * 0.33, PIVOT[1], PIVOT[2]]} r={0.05} width={0.09} />
        {/* the back pad's posts and hinge */}
        <Beam from={[s * 0.24, 0.05, HINGE[2] - 0.12]} to={[s * 0.24, HINGE[1], HINGE[2]]} w={0.045} d={0.06} />
        <Pivot at={[s * 0.24, HINGE[1], HINGE[2]]} r={0.032} width={0.06} />
      </group>}</Both>
      <FloorBar from={[-0.27, -0.62]} to={[0.27, -0.62]} />
      <FloorBar from={[-0.27, SEAT_Z + 0.04]} to={[0.27, SEAT_Z + 0.04]} />
      <FloorBar from={[-0.27, 0.99]} to={[0.27, 0.99]} />
      <Beam from={[-0.27, 0.2, PIVOT[2]]} to={[0.27, 0.2, PIVOT[2]]} w={0.05} d={0.05} />
      {/* back pad: turns with the trunk */}
      <Swing pivot={HINGE} angle={(k) => pitch(k) - LOW}>
        <Cushion at={back} normal={T.front} long={T.up} size={[0.44, 0.27]} thick={0.075} name="back pad" />
        <Tube from={add(HINGE, [-0.23, 0, 0])} to={add(HINGE, [0.23, 0, 0])} r={0.018} finish="steel" />
      </Swing>
      {/* the arms with roller and plates */}
      <Swing pivot={PIVOT} angle={turn}>
        <Tube from={[-X, PIVOT[1], PIVOT[2]]} to={[X, PIVOT[1], PIVOT[2]]} r={0.022} finish="steel" />
        <Both>{(s) => <group key={s}>
          <Beam from={[s * X, PIVOT[1], PIVOT[2]]} to={[s * X, R0[1], R0[2]]} w={0.035} d={0.06} face={[0, 1, 0]} finish="accent" />
          <Block at={[s * X, R0[1], R0[2]]} size={[0.038, 0.075, 0.075]} finish="accent" />
          <Handle from={[s * (X - 0.02), R0[1], R0[2]]} to={[s * 0.235, R0[1], R0[2]]} />
          <Plates at={[s * (X + 0.035), HORN[1], HORN[2]]} dir={[s, 0, 0]} count={2} r={0.18} />
        </group>}</Both>
        <Roller from={[-0.225, R0[1], R0[2]]} to={[0.225, R0[1], R0[2]]} r={PAD_R} name="hip pad" />
      </Swing>
    </>
  )
}

export const demos = [defineDemo({
  id: 'machine_hip_thrust',
  name: { en: 'Machine hip thrust', de: 'Hip Thrust an der Maschine', fr: 'Hip thrust à la machine', ar: 'دفع الورك على الجهاز' },
  phases: ['drive', 'lower'],
  tempo: { out: 1.2, hold: 0.7, back: 1.7, rest: 0.35 },
  view: 48,
  elevation: 14,
  bounds: [[-0.6, 0, -0.74], [0.6, 0.98, 1.1]],
  muscles: { glutes: 1, hamstrings: 0.5, quads: 0.3, abs: 0.25 },
  pose: (k) => ({
    ...body(k),
    arms: { hand: add(roller(k), [HAND_X, 0, 0]), axis: [1, 0, 0], palm: [0, -1, 0.3], elbow: [0.5, -0.7, -0.35] },
  }),
  expect: [
    { joint: 'hip', start: [60, 95], end: [-8, 14] },
    { joint: 'knee', start: [90, 125], end: [75, 100] },
    { joint: 'trunk', start: [-55, -30], end: [-98, -78] },
  ],
  Machine,
})]
