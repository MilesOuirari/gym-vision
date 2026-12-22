import { Beam, Block, Bent, Plates } from '../kit'
import { defineDemo } from '../demo'
import { HeldBarbell } from '../shared/gear'
import { crossed, FRONT_BAR, JHook, Pair, Post, squat } from '../shared/racks'

// Front squat, standing in front of the two main posts and facing them. With the bar on the
// front of the shoulders the trunk stays much more upright than in a back squat.
const X = 0.57
const POSTS = 0.4
const REAR = 0.98
const H = 2.3
const LOW = 1.55
const lift = squat({ carry: FRONT_BAR, lean: [0, 18], deep: 0.45, stance: 0.18, out: 22, grip: 0.13, arms: crossed })
const SAFE = lift.bar(1)[1] - 0.07

function Machine() {
  return (
    <>
      <Pair>{(s) => <>
        <Post x={s * X} z={POSTS} height={H} />
        <Post x={s * X} z={REAR} height={LOW} holes={[0.4, 0.5]} />
        <Beam from={[s * X, 0.04, -0.42]} to={[s * X, 0.04, REAR]} w={0.07} d={0.07} face={[0, 1, 0]} />
        <Beam from={[s * X, LOW - 0.035, POSTS]} to={[s * X, LOW - 0.035, REAR]} w={0.07} d={0.07} face={[0, 1, 0]} />
        <Beam from={[s * X, H - 0.12, POSTS]} to={[s * X, LOW, REAR]} w={0.05} d={0.06} />
        <JHook x={s * X} y={lift.bar(0)[1] - 0.07} z={POSTS} />
        {/* spotter arms: held by the post, free at the lifter's end */}
        <Beam from={[s * X, SAFE, POSTS]} to={[s * X, SAFE, -0.42]} w={0.055} d={0.06} face={[0, 1, 0]} finish="accent" name="spotter arm" />
        <Block at={[s * X, SAFE + 0.055, -0.41]} size={[0.055, 0.07, 0.02]} finish="accent" name="spotter arm" />
        <Block at={[s * X, SAFE, POSTS]} size={[0.09, 0.2, 0.09]} finish="accent" name="spotter bracket" />
        <Beam from={[s * X, SAFE - 0.2, POSTS - 0.03]} to={[s * X, SAFE - 0.02, POSTS - 0.3]} w={0.04} d={0.03} finish="accent" name="spotter brace" />
        <Plates at={[s * (X + 0.055), 1.2, REAR]} dir={[s, 0, 0]} count={3} r={0.225} />
        <Plates at={[s * (X + 0.055), 0.72, REAR]} dir={[s, 0, 0]} count={2} r={0.19} />
        <Plates at={[s * (X + 0.055), 0.32, REAR]} dir={[s, 0, 0]} count={3} r={0.14} />
      </>}</Pair>
      <Beam from={[-X, H - 0.06, POSTS]} to={[X, H - 0.06, POSTS]} w={0.07} d={0.1} face={[0, 1, 0]} />
      <Beam from={[-X, 0.04, REAR]} to={[X, 0.04, REAR]} w={0.07} d={0.07} face={[0, 1, 0]} />
      <Beam from={[-X, LOW - 0.035, REAR]} to={[X, LOW - 0.035, REAR]} w={0.07} d={0.07} face={[0, 1, 0]} />
      <Bent points={[[-0.52, H - 0.06, POSTS], [-0.52, H - 0.02, POSTS - 0.22], [-0.3, H, POSTS - 0.24], [0.3, H, POSTS - 0.24], [0.52, H - 0.02, POSTS - 0.22], [0.52, H - 0.06, POSTS]]} r={0.017} finish="touch" name="pull-up bar" />
      <HeldBarbell at={lift.bar} length={2.2} plate={0.19} count={2} />
    </>
  )
}

export const demos = [defineDemo({
  id: 'front_squat',
  name: { en: 'Front squat', de: 'Frontkniebeuge', fr: 'Squat avant', ar: 'القرفصاء الأمامي' },
  phases: ['lower', 'press'],
  tempo: { out: 2, hold: 0.25, back: 1.4, rest: 0.5 },
  view: 84,
  bounds: [[-1.1, 0, -0.6], [1.1, 2.35, 1.15]],
  muscles: { quads: 1, glutes: 0.8, abs: 0.4, mid_back: 0.35, hamstrings: 0.25 },
  pose: lift.pose,
  expect: [
    { joint: 'knee', start: [0, 25], end: [110, 140] },
    { joint: 'hip', start: [0, 25], end: [90, 120] },
    { joint: 'trunk', start: [0, 12], end: [10, 28] },
    { joint: 'spine', start: [-5, 5], end: [-5, 5] },
    { joint: 'elbow', start: [95, 130], end: [95, 130] },
    { joint: 'shoulder', start: [65, 105], end: [65, 105] },
  ],
  Machine,
})]
