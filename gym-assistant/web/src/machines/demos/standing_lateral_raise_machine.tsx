import { add } from '../../three/vec'
import { Beam, Block, Both, Cushion, FloorBar, FootPlate, Handle, Pivot, Swing, Tube, WeightStack } from '../kit'
import { defineDemo, lerpN, STANDING_HIP, type V3 } from '../demo'
import { leftShoulder, raiseAt, RaiseCams } from '../shared/arms'
import { backPad } from '../shared/body'

// Standing upright on the height-adjustable plate, shoulders in line with the two shafts,
// lightly against the support pad. Almost straight arms are lifted sideways to shoulder height.
const FLOOR = 0.17 // top of the foot plate
const HIPS: V3 = [0, FLOOR + STANDING_HIP - 0.012, 0.02]
const S = leftShoulder(HIPS, 0)
const F: V3 = [0, 0, 1]
const LOW = 13
const HIGH = 86
const away = (k: number): number => lerpN(LOW, HIGH, k)
const REACH = 0.615 // shoulder to handle: a soft bend is left in the elbow
const AHEAD = 0.05
const A = raiseAt(S, F, LOW)
const REAR = -0.2
const P: V3 = [S[0], S[1], S[2] + REAR]
const COLUMN = P[2] - 0.09
const STACK_Z = -0.72
const HEIGHT = 1.86
const TOP = HEIGHT - 0.01
const BACK = backPad(HIPS, 0, 0.2)
const mirror = (s: number, p: V3): V3 => [s * p[0], p[1], p[2]]

const handAt = (a: number) => {
  const r = raiseAt(S, F, a)
  const palm: V3 = [-r.out[0], -r.out[1], -r.out[2]]
  return { hand: r.p(REACH, 0, AHEAD), axis: F, palm, elbow: add([r.out[0] * 0.25, r.out[1] * 0.25, 0], [0, 0, -1]), r: 0.018 }
}

function Machine() {
  return (
    <>
      <FloorBar from={[0, STACK_Z]} to={[0, 0.32]} />
      <FloorBar from={[-0.38, 0.32]} to={[0.38, 0.32]} />
      <FloorBar from={[-0.42, COLUMN]} to={[0.42, COLUMN]} />
      <Beam from={[0, 0.05, COLUMN]} to={[0, TOP - 0.02, COLUMN]} w={0.1} d={0.08} />
      <Beam from={[-S[0] - 0.05, S[1], COLUMN]} to={[S[0] + 0.05, S[1], COLUMN]} w={0.07} d={0.06} face={[0, 1, 0]} />
      {/* the foot plate rides on a sleeve on the column; the holes set its height */}
      {[0.32, 0.4, 0.48, 0.56, 0.64].map((y) => <Tube key={y} from={[0, y, COLUMN + 0.03]} to={[0, y, COLUMN + 0.043]} r={0.011} finish="dark" solid="ignore" segments={12} />)}
      <Block at={[0, FLOOR + 0.02, COLUMN]} size={[0.14, 0.16, 0.12]} finish="accent" name="sleeve" />
      <Tube from={[0.07, FLOOR + 0.03, COLUMN]} to={[0.13, FLOOR + 0.03, COLUMN]} r={0.013} finish="red" solid="ignore" />
      <Beam from={[0, FLOOR - 0.055, COLUMN]} to={[0, FLOOR - 0.055, 0.22]} w={0.09} d={0.05} face={[0, 1, 0]} finish="accent" />
      <FootPlate at={[0, FLOOR, 0.05]} normal={[0, 1, 0]} long={F} size={[0.56, 0.44]} />
      <Cushion {...BACK} size={[0.26, 0.36]} />
      <Beam from={add(BACK.at, [0, 0, -0.07])} to={[0, BACK.at[1], COLUMN]} w={0.07} d={0.05} face={[0, 1, 0]} />
      <Both>{(s) => <group key={s}>
        <Pivot at={[s * S[0], S[1], COLUMN + 0.02]} axis={F} r={0.052} width={0.09} />
        <Swing pivot={mirror(s, P)} axis={F} angle={(k) => s * (away(k) - LOW)}>
          <Tube from={mirror(s, add(P, [0, 0, -0.03]))} to={mirror(s, add(P, [0, 0, 0.02]))} r={0.052} finish="accent" name="hub" />
          <Beam from={mirror(s, P)} to={mirror(s, A.p(REACH + 0.02, 0.0, REAR))} w={0.05} d={0.028} face={F} finish="accent" />
          <Tube from={mirror(s, A.p(REACH, 0, REAR))} to={mirror(s, A.p(REACH, 0, AHEAD - 0.06))} r={0.014} finish="steel" solid="ignore" />
          <Handle from={mirror(s, A.p(REACH, 0, AHEAD - 0.07))} to={mirror(s, A.p(REACH, 0, AHEAD + 0.075))} r={0.018} />
          {/* the padded cuff on the outside of the forearm */}
          <Tube from={mirror(s, A.p(0.42, 0.1, REAR))} to={mirror(s, A.p(0.42, 0.1, 0.05))} r={0.013} finish="accent" solid="ignore" />
          <Tube from={mirror(s, A.p(0.42, 0, REAR))} to={mirror(s, A.p(0.42, 0.11, REAR))} r={0.013} finish="accent" solid="ignore" />
          <Cushion at={mirror(s, A.p(0.42, 0.05, -0.01))} normal={mirror(s, [-A.out[0], -A.out[1], 0])} long={mirror(s, A.along)} size={[0.12, 0.17]} thick={0.04} name="forearm pad" />
        </Swing>
      </group>}</Both>
      <RaiseCams shaft={[S[0], S[1], COLUMN - 0.065]} top={TOP} stackZ={STACK_Z} angle={(k) => away(k) - LOW} />
      <WeightStack at={[0, STACK_Z]} yaw={180} height={HEIGHT} lift={(k) => 0.13 * k} chosen={4} />
    </>
  )
}

export const demos = [defineDemo({
  id: 'standing_lateral_raise',
  name: { en: 'Standing lateral raise', de: 'Seitheben im Stehen', fr: 'Élévation latérale debout', ar: 'الرفع الجانبي وقوفًا' },
  phases: ['raise', 'lower'],
  tempo: { out: 1.3, hold: 0.4, back: 2 },
  view: 28,
  elevation: 8,
  bounds: [[-0.92, 0, -0.86], [0.92, 1.95, 0.45]],
  muscles: { side_delts: 1, front_delts: 0.3, upper_traps: 0.35 },
  pose: (k) => ({
    hips: HIPS,
    head: { pitch: 2 },
    legs: { foot: [0.13, FLOOR, 0.05], forward: [0.18, 0, 1] },
    arms: handAt(away(k)),
  }),
  expect: [
    { joint: 'shoulder_out', start: [0, 25], end: [70, 95] },
    { joint: 'elbow', start: [5, 35], end: [5, 35] },
    { joint: 'trunk', start: [-8, 8], end: [-8, 8] },
    { joint: 'knee', start: [0, 25], end: [0, 25] },
  ],
  Machine,
})]
