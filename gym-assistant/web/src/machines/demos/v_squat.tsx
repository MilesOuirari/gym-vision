import { Beam, Block, Both, FloorBar, FootPlate, Pivot, Swing, Tube } from '../kit'
import { addScaled } from '../../three/vec'
import { defineDemo, turned, type V3 } from '../demo'
import { BackAndHead, footFrom, holdYoke, Horns, onTrunk, ShoulderYoke, tilted } from '../shared/legs_a'

// Back pad and shoulder pads are one piece with two long lever arms hinged low behind the
// user. As the lever comes down the trunk goes from slightly reclined to upright, and the
// feet stay flat on a big plate in front.
const PIVOT: V3 = [0, 0.46, -1.24]
const SWEEP = 19.5
const LEAN = -20
const TILT = 12
const HIPS0: V3 = [0, 1.02, -0.02]
const ANKLE: V3 = [0.16, 0.25, 0.35]
const sole = tilted(TILT, 12)
const FOOT_ON = footFrom(ANKLE, sole.up, sole.forward)
const angle = (k: number): number => SWEEP * k
const hips = (k: number): V3 => turned(HIPS0, PIVOT, [1, 0, 0], angle(k))
const lean = (k: number): number => LEAN + angle(k)
const T = onTrunk(HIPS0, LEAN)
const fwd = tilted(TILT).forward
const PLATE: V3 = addScaled([0, FOOT_ON.foot[1], FOOT_ON.foot[2]], fwd, 0.02)
const HORN = T.p(0, 0.3, -0.36)

function Machine() {
  const heel = addScaled(PLATE, fwd, -0.33)
  const toe = addScaled(PLATE, fwd, 0.33)
  const X = 0.33
  return (
    <>
      <FootPlate at={PLATE} normal={sole.up} long={fwd} size={[0.84, 0.66]} />
      <Both>{(s) => <group key={s}>
        <FloorBar from={[s * X, PIVOT[2] - 0.12]} to={[s * X, toe[2]]} />
        <Beam from={addScaled([s * X, heel[1], heel[2]], sole.up, -0.05)} to={addScaled([s * X, toe[1], toe[2]], sole.up, -0.05)} w={0.05} d={0.05} face={sole.up} />
        <Beam from={[s * X, 0.05, toe[2] - 0.05]} to={[s * X, toe[1] - 0.04, toe[2] - 0.05]} w={0.06} d={0.06} />
        <Beam from={[s * X, 0.05, heel[2] + 0.06]} to={[s * X, heel[1] - 0.02, heel[2] + 0.06]} w={0.06} d={0.06} />
        <Beam from={[s * X, 0.05, PIVOT[2] - 0.05]} to={[s * X, PIVOT[1], PIVOT[2]]} w={0.07} d={0.08} />
        <Beam from={[s * X, 0.05, PIVOT[2] + 0.42]} to={[s * X, PIVOT[1] - 0.02, PIVOT[2] + 0.02]} w={0.06} d={0.06} />
        <Pivot at={[s * X, PIVOT[1], PIVOT[2]]} r={0.06} width={0.13} />
        <Beam from={[s * 0.25, 0.05, -0.36]} to={[s * 0.25, 0.66, -0.5]} w={0.06} d={0.06} />
        <Block at={[s * 0.25, 0.68, -0.5]} size={[0.08, 0.05, 0.1]} finish="rubber" name="stop" />
      </group>}</Both>
      <FloorBar from={[-0.42, PIVOT[2] - 0.1]} to={[0.42, PIVOT[2] - 0.1]} />
      <FloorBar from={[-X, -0.36]} to={[X, -0.36]} />
      <Swing pivot={PIVOT} angle={angle}>
        <Both>{(s) => <group key={s}>
          <Beam from={[s * 0.25, PIVOT[1], PIVOT[2]]} to={T.p(s * 0.25, 0.3, -0.36)} w={0.06} d={0.09} finish="accent" />
          <Beam from={T.p(s * 0.25, 0.27, -0.375)} to={T.p(s * 0.17, 0.5, -0.2)} w={0.05} d={0.07} finish="accent" />
          <Beam from={T.p(s * 0.25, 0.28, -0.36)} to={T.p(s * 0.1, 0.02, -0.2)} w={0.045} d={0.06} finish="accent" />
        </group>}</Both>
        <Tube from={[-0.36, PIVOT[1], PIVOT[2]]} to={[0.36, PIVOT[1], PIVOT[2]]} r={0.025} finish="steel" />
        <Beam from={T.p(-0.38, 0.3, -0.36)} to={T.p(0.38, 0.3, -0.36)} w={0.07} d={0.07} face={T.front} finish="accent" />
        <Beam from={T.p(-0.18, 0.5, -0.2)} to={T.p(0.18, 0.5, -0.2)} w={0.06} d={0.05} face={T.front} finish="accent" />
        <Beam from={T.p(-0.12, 0.02, -0.2)} to={T.p(0.12, 0.02, -0.2)} w={0.06} d={0.05} face={T.front} finish="accent" />
        <BackAndHead frame={T} from={-0.08} to={0.5} />
        <ShoulderYoke frame={T} back={-0.19} />
        <Horns at={HORN} half={0.4} count={2} />
      </Swing>
    </>
  )
}

export const demos = [defineDemo({
  id: 'v_squat',
  name: { en: 'V-squat', de: 'V-Squat (Hebel-Kniebeuge)', fr: 'V-squat', ar: 'سكوات على جهاز في' },
  phases: ['lower', 'stand'],
  tempo: { out: 2, hold: 0.25, back: 1.5, rest: 0.4 },
  view: 68,
  elevation: 11,
  bounds: [[-0.62, 0, -1.42], [0.62, 1.95, 0.8]],
  muscles: { quads: 1, glutes: 0.8, hamstrings: 0.3, adductors: 0.3, abs: 0.2 },
  pose: (k) => ({
    hips: hips(k),
    pelvis: { pitch: lean(k) },
    head: { pitch: 3 },
    legs: { ...FOOT_ON, knee: [0.26, 0.3, 1] },
    arms: holdYoke(onTrunk(hips(k), lean(k))),
  }),
  expect: [
    { joint: 'knee', start: [5, 30], end: [95, 125] },
    { joint: 'hip', start: [0, 25], end: [75, 110] },
    { joint: 'trunk', start: [-28, -8], end: [-10, 18] },
  ],
  Machine,
})]
