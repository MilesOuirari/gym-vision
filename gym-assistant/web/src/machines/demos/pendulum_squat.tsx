import { Beam, Block, Both, FloorBar, FootPlate, Pivot, Swing, Tube } from '../kit'
import { addScaled } from '../../three/vec'
import { defineDemo, turned, type V3 } from '../demo'
import { BackAndHead, footFrom, holdYoke, Horns, onTrunk, ShoulderYoke, tilted } from '../shared/legs_a'

// The pad carriage hangs from a long arm that pivots high on a tall frame behind the user, so
// the hips travel down AND back on an arc while the knees come forward over the flat feet.
const PIVOT: V3 = [0, 1.44, -1.2]
const SWEEP = 25
const LEAN = -17
const TILT = 9
const HIPS0: V3 = [0, 1.11, 0.21]
const ANKLE: V3 = [0.15, 0.255, 0.325]
const sole = tilted(TILT, 10)
const FOOT_ON = footFrom(ANKLE, sole.up, sole.forward)
const angle = (k: number): number => SWEEP * k
const hips = (k: number): V3 => turned(HIPS0, PIVOT, [1, 0, 0], angle(k))
const T = onTrunk(HIPS0, LEAN)
const fwd = tilted(TILT).forward
const PLATE: V3 = addScaled([0, FOOT_ON.foot[1], FOOT_ON.foot[2]], fwd, 0.03)
const TOP = PIVOT[1] - 0.05

function Machine() {
  const heel = addScaled(PLATE, fwd, -0.27)
  const toe = addScaled(PLATE, fwd, 0.27)
  const X = 0.38
  const back = T.p(0, 0.34, -0.3)
  return (
    <>
      <FootPlate at={PLATE} normal={sole.up} long={fwd} size={[0.66, 0.54]} />
      <Both>{(s) => <group key={s}>
        <FloorBar from={[s * X, PIVOT[2] - 0.42]} to={[s * X, toe[2] + 0.02]} />
        {/* the tall frame */}
        <Beam from={[s * X, 0.05, PIVOT[2] - 0.36]} to={[s * X, TOP, PIVOT[2] - 0.03]} w={0.07} d={0.08} />
        <Beam from={[s * X, 0.05, PIVOT[2] + 0.42]} to={[s * X, TOP, PIVOT[2] + 0.03]} w={0.07} d={0.08} />
        <Beam from={[s * X, 0.55, PIVOT[2] - 0.24]} to={[s * X, 0.55, PIVOT[2] + 0.28]} w={0.05} d={0.05} face={[0, 1, 0]} />
        <Pivot at={[s * X, PIVOT[1], PIVOT[2]]} r={0.075} width={0.12} />
        <Beam from={[s * 0.3, 0.05, toe[2] - 0.05]} to={[s * 0.3, toe[1] - 0.04, toe[2] - 0.05]} w={0.06} d={0.06} />
        <Beam from={[s * 0.3, 0.05, heel[2] + 0.05]} to={[s * 0.3, heel[1] - 0.02, heel[2] + 0.05]} w={0.06} d={0.06} />
        <Beam from={addScaled([s * 0.3, heel[1], heel[2]], sole.up, -0.05)} to={addScaled([s * 0.3, toe[1], toe[2]], sole.up, -0.05)} w={0.05} d={0.05} face={sole.up} />
      </group>}</Both>
      <FloorBar from={[-X, toe[2] - 0.05]} to={[X, toe[2] - 0.05]} />
      <FloorBar from={[-X, heel[2] + 0.05]} to={[X, heel[2] + 0.05]} />
      <FloorBar from={[-X, PIVOT[2] - 0.38]} to={[X, PIVOT[2] - 0.38]} />
      <Beam from={[-X, 0.55, PIVOT[2] - 0.24]} to={[X, 0.55, PIVOT[2] - 0.24]} w={0.05} d={0.05} />
      <Swing pivot={PIVOT} angle={angle}>
        <Tube from={[-0.4, PIVOT[1], PIVOT[2]]} to={[0.4, PIVOT[1], PIVOT[2]]} r={0.03} finish="steel" />
        {/* the long arm, bent down to the back pad */}
        <Both>{(s) => <group key={s}>
          <Beam from={[s * 0.13, PIVOT[1], PIVOT[2]]} to={[s * 0.13, back[1] + 0.18, back[2] - 0.02]} w={0.06} d={0.09} finish="accent" />
          <Beam from={[s * 0.13, back[1] + 0.21, back[2] - 0.03]} to={T.p(s * 0.13, 0.02, -0.22)} w={0.06} d={0.07} finish="accent" />
        </group>}</Both>
        <Beam from={T.p(-0.18, 0.5, -0.215)} to={T.p(0.18, 0.5, -0.215)} w={0.07} d={0.05} face={T.front} finish="accent" />
        <Beam from={T.p(-0.16, 0.04, -0.215)} to={T.p(0.16, 0.04, -0.215)} w={0.07} d={0.05} face={T.front} finish="accent" />
        <BackAndHead frame={T} from={-0.1} to={0.5} />
        <ShoulderYoke frame={T} back={-0.19} />
        <Beam from={[-0.36, back[1], back[2] - 0.02]} to={[0.36, back[1], back[2] - 0.02]} w={0.07} d={0.07} finish="accent" />
        <Horns at={[0, back[1], back[2] - 0.02]} half={0.38} count={2} />
        {/* the counter-arm on the far side of the pivot */}
        <Beam from={[0, PIVOT[1], PIVOT[2]]} to={[0, PIVOT[1] + 0.13, PIVOT[2] - 0.4]} w={0.07} d={0.08} finish="accent" />
        <Horns at={[0, PIVOT[1] + 0.12, PIVOT[2] - 0.36]} half={0.05} count={2} r={0.13} />
        <Block at={[0, PIVOT[1], PIVOT[2]]} size={[0.32, 0.1, 0.1]} finish="accent" />
      </Swing>
    </>
  )
}

export const demos = [defineDemo({
  id: 'pendulum_squat',
  name: { en: 'Pendulum squat', de: 'Pendel-Kniebeuge', fr: 'Squat pendulaire', ar: 'سكوات البندول' },
  phases: ['lower', 'push'],
  tempo: { out: 2.2, hold: 0.25, back: 1.6, rest: 0.4 },
  view: 72,
  elevation: 10,
  bounds: [[-0.6, 0, -1.68], [0.6, 2.05, 0.75]],
  muscles: { quads: 1, glutes: 0.8, hamstrings: 0.25, adductors: 0.3 },
  pose: (k) => ({
    hips: hips(k),
    pelvis: { pitch: LEAN + angle(k) },
    head: { pitch: 3 },
    legs: { ...FOOT_ON, knee: [0.22, 0.3, 1] },
    arms: holdYoke(onTrunk(hips(k), LEAN + angle(k))),
  }),
  expect: [
    { joint: 'knee', start: [5, 30], end: [110, 140] },
    { joint: 'hip', start: [-5, 30], end: [85, 120] },
    { joint: 'trunk', start: [-30, -8], end: [-10, 20] },
  ],
  Machine,
})]
