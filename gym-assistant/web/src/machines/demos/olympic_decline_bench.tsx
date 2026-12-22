import { Beam, Cushion, FloorBar, Pivot, Plates, Roller, Tube } from '../kit'
import { CONTACT, defineDemo, jointsOf, type V3 } from '../demo'
import { HeldBarbell } from '../shared/gear'
import { backPad, trunkOf } from '../shared/body'
import { benchPress, Catch, Pair } from '../shared/racks'
import { addScaled } from '../../three/vec'

// Head down 15°, knees over the high end and shins locked behind the rollers. The bar comes
// down to the bottom of the breastbone and goes straight up; the posts stand at the head end.
const PITCH = -105
const HIPS: V3 = [0, 0.66, 0.1]
const press = benchPress({ hips: HIPS, pitch: PITCH, touch: [-0.17, 0.13], grip: 0.45, reachUp: 0.57, head: 8, elbow: [0.75, -0.55, -0.6], legs: { flex: 12, abduct: 5, bend: 88, ankle: 8 } })
const J = jointsOf(press.pose(0))
const KNEE = J.left_knee as V3
const ANKLE = J.left_ankle as V3
const { up } = trunkOf(PITCH)
const X = 0.57
const POST = -0.72
const RACK = press.bar(0)[1] - 0.09
// Rollers: one under the knees at the end of the bench, one in front of the shins.
const UNDER: V3 = [0, KNEE[1] - 0.16, KNEE[2] - 0.09]
const SHIN: V3 = [0, ANKLE[1] + 0.075, ANKLE[2] + CONTACT.shinFront + 0.058]

function Machine() {
  const pad = backPad(HIPS, PITCH, 0.32)
  const head = addScaled(pad.at, up, 0.5)
  const foot = addScaled(pad.at, up, -0.52)
  return (
    <>
      <Cushion {...pad} size={[0.3, 1.02]} name="bench" />
      {/* sloping beam under the pad, carried by a low post at the head and a high one at the knees */}
      <Beam from={[0, head[1] - 0.11, head[2]]} to={[0, foot[1] - 0.11, foot[2]]} w={0.08} d={0.06} face={[0, 1, 0]} />
      <Beam from={[0, 0.04, head[2] + 0.08]} to={[0, head[1] - 0.1, head[2] + 0.08]} w={0.08} d={0.08} />
      <Beam from={[0, 0.04, foot[2] - 0.05]} to={[0, UNDER[1] - 0.03, foot[2] - 0.0]} w={0.08} d={0.08} />
      <Beam from={[0, foot[1] - 0.11, foot[2] - 0.04]} to={[0, UNDER[1], UNDER[2]]} w={0.05} d={0.05} face={[0, 1, 0]} />
      <FloorBar from={[0, POST]} to={[0, 0.62]} w={0.08} />
      <FloorBar from={[-0.32, 0.58]} to={[0.32, 0.58]} />
      <Roller from={[-0.27, UNDER[1], UNDER[2]]} to={[0.27, UNDER[1], UNDER[2]]} r={0.055} name="knee roller" />
      {/* leg-hold arm between the shins */}
      <Pivot at={[0, UNDER[1], UNDER[2]]} r={0.032} width={0.07} />
      <Beam from={[0, UNDER[1], UNDER[2]]} to={[0, SHIN[1], SHIN[2]]} w={0.04} d={0.05} finish="accent" name="leg hold" />
      <Roller from={[-0.3, SHIN[1], SHIN[2]]} to={[0.3, SHIN[1], SHIN[2]]} r={0.055} name="shin roller" />
      <Tube from={[-0.02, UNDER[1], UNDER[2]]} to={[0.02, UNDER[1], UNDER[2]]} r={0.04} finish="dark" solid="ignore" />
      <Pair>{(s) => <>
        <Beam from={[s * X, 0, POST]} to={[s * X, RACK + 0.16, POST]} w={0.075} d={0.075} />
        {[RACK - 0.13, RACK].map((y) => <Catch key={y} x={s * X} y={y} z={POST + 0.09} side={1} deep={0.06} />)}
        <FloorBar from={[s * X, -1.02]} to={[s * X, -0.3]} w={0.08} />
        <Beam from={[s * X, 0.05, -0.98]} to={[s * X, 0.62, POST - 0.02]} w={0.05} d={0.05} />
        <Plates at={[s * (X + 0.05), 0.42, POST]} dir={[s, 0, 0]} count={2} r={0.2} />
      </>}</Pair>
      <Beam from={[-X, 0.2, POST]} to={[X, 0.2, POST]} w={0.08} d={0.06} face={[0, 1, 0]} />
      <HeldBarbell at={press.bar} length={2.2} plate={0.2} count={2} />
    </>
  )
}

export const demos = [defineDemo({
  id: 'decline_bench_press',
  name: { en: 'Decline bench press', de: 'Negativ-Bankdrücken', fr: 'Développé décliné', ar: 'ضغط الصدر المائل لأسفل' },
  phases: ['lower', 'press'],
  tempo: { out: 1.8, hold: 0.25, back: 1.2, rest: 0.4 },
  view: 62,
  elevation: 12,
  bounds: [[-1.1, 0, -1.1], [1.1, 1.3, 0.9]],
  muscles: { chest: 1, triceps: 0.7, front_delts: 0.4 },
  pose: press.pose,
  expect: [
    { joint: 'blades_back', start: [0.5, 2.5], end: [0.5, 2.5] },
    { joint: 'elbow', start: [0, 30], end: [85, 125] },
    { joint: 'shoulder', start: [60, 90], end: [25, 65] },
    { joint: 'knee', start: [75, 105], end: [75, 105] },
    { joint: 'hip', start: [0, 30], end: [0, 30] },
  ],
  Machine,
})]
