import { Beam, Block, Both, FloorBar, FootPlate, Pivot, Shift, Tube } from '../kit'
import { addScaled } from '../../three/vec'
import { defineDemo, lerpN, type V3 } from '../demo'
import { BackAndHead, footFrom, holdYoke, Horns, onTrunk, ShoulderYoke, tilted } from '../shared/legs_a'

// Back and hips on a sled that slides on straight rails, 55° steep. The feet stay on the
// tilted plate; the sled goes down until the thighs are parallel to that plate.
const LEAN = -35
const TILT = 28
const ANKLE: V3 = [0.14, 0.33, 0.42]
const AHEAD = 0.24 // ankles in front of the line of the trunk
const sole = tilted(TILT, 9)
const FOOT_ON = footFrom(ANKLE, sole.up, sole.forward)
const flat = onTrunk([0, ANKLE[1], ANKLE[2]], LEAN)
const HIGH = 0.82
const LOW = 0.365
const hips = (k: number): V3 => flat.p(0, lerpN(HIGH, LOW, k), -AHEAD)
const T = onTrunk(hips(0), LEAN)
const RAIL_F = -0.29 // rails behind the back pad
const railLow = flat.p(0, 0.02, -AHEAD + RAIL_F)
const railHigh = flat.p(0, HIGH + 0.82, -AHEAD + RAIL_F)
const PLATE: V3 = addScaled(addScaled([0, FOOT_ON.foot[1], FOOT_ON.foot[2]], sole.up, 0), tilted(TILT).forward, 0.03)

function Machine() {
  const fwd = tilted(TILT).forward
  const heel = addScaled(PLATE, fwd, -0.27)
  const toe = addScaled(PLATE, fwd, 0.27)
  return (
    <>
      <FootPlate at={PLATE} normal={sole.up} long={fwd} size={[0.66, 0.54]} />
      <Both>{(s) => <group key={s}>
        <Tube from={[s * 0.3, railLow[1], railLow[2]]} to={[s * 0.3, railHigh[1], railHigh[2]]} r={0.024} finish="steel" />
        <Beam from={[s * 0.3, 0.03, railHigh[2]]} to={[s * 0.3, railHigh[1] + 0.02, railHigh[2]]} w={0.07} d={0.07} />
        <Beam from={[s * 0.3, 0.03, railLow[2] + 0.02]} to={[s * 0.3, railLow[1] + 0.03, railLow[2] + 0.02]} w={0.07} d={0.08} />
        <FloorBar from={[s * 0.3, railHigh[2] - 0.05]} to={[s * 0.3, toe[2] + 0.04]} />
        <Beam from={[s * 0.3, 0.05, toe[2] - 0.04]} to={[s * 0.3, toe[1] - 0.03, toe[2] - 0.04]} w={0.06} d={0.06} />
        <Beam from={addScaled([s * 0.3, heel[1], heel[2]], sole.up, -0.05)} to={addScaled([s * 0.3, toe[1], toe[2]], sole.up, -0.05)} w={0.05} d={0.05} face={sole.up} />
        <Beam from={[s * 0.3, 0.05, heel[2] + 0.05]} to={[s * 0.3, heel[1] - 0.02, heel[2] + 0.05]} w={0.06} d={0.05} />
        <Pivot at={[s * 0.36, railLow[1] + 0.3, railLow[2] - 0.2]} r={0.03} width={0.06} />
      </group>}</Both>
      <Beam from={[-0.3, railHigh[1], railHigh[2]]} to={[0.3, railHigh[1], railHigh[2]]} w={0.07} d={0.07} />
      <Beam from={[-0.3, 0.45, railHigh[2]]} to={[0.3, 0.45, railHigh[2]]} w={0.06} d={0.05} />
      <Shift by={(k) => { const a = hips(k), b = hips(0); return [0, a[1] - b[1], a[2] - b[2]] }}>
        <BackAndHead frame={T} from={-0.12} to={0.5} />
        <ShoulderYoke frame={T} back={-0.18} />
        {[0.06, 0.58].map((u) => (
          <group key={u}>
            <Beam from={T.p(-0.3, u, -0.235)} to={T.p(0.3, u, -0.235)} w={0.06} d={0.05} face={T.front} finish="accent" />
            <Both>{(s) => <Block key={s} at={T.p(s * 0.3, u, RAIL_F)} size={[0.075, 0.15, 0.075]} rot={[LEAN, 0, 0]} finish="dark" name="slide" />}</Both>
          </group>
        ))}
        <Beam from={T.p(-0.4, 0.42, RAIL_F - 0.05)} to={T.p(0.4, 0.42, RAIL_F - 0.05)} w={0.06} d={0.05} face={T.front} finish="accent" />
        <Beam from={T.p(0, 0.42, RAIL_F - 0.05)} to={T.p(0, 0.42, -0.2)} w={0.07} d={0.06} face={T.up} finish="accent" />
        <Horns at={T.p(0, 0.42, RAIL_F - 0.05)} half={0.41} count={2} />
      </Shift>
    </>
  )
}

export const demos = [defineDemo({
  id: 'hack_squat',
  name: { en: 'Hack squat', de: 'Hackenschmidt-Kniebeuge', fr: 'Hack squat', ar: 'هاك سكوات' },
  phases: ['lower', 'push'],
  tempo: { out: 2.1, hold: 0.25, back: 1.5, rest: 0.4 },
  view: 74,
  elevation: 11,
  bounds: [[-0.62, 0, -1.05], [0.62, 1.8, 0.75]],
  muscles: { quads: 1, glutes: 0.6, hamstrings: 0.25, adductors: 0.3 },
  pose: (k) => ({
    hips: hips(k),
    pelvis: { pitch: LEAN },
    head: { pitch: 4 },
    legs: { ...FOOT_ON, knee: [0.2, 0.3, 1] },
    arms: holdYoke(onTrunk(hips(k), LEAN)),
  }),
  expect: [
    { joint: 'knee', start: [5, 30], end: [105, 130] },
    { joint: 'hip', start: [5, 40], end: [80, 115] },
    { joint: 'trunk', start: [-45, -28], end: [-45, -28] },
  ],
  Machine,
})]
