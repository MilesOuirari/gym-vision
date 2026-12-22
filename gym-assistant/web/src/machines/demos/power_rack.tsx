import { Beam, Block, Tube } from '../kit'
import { defineDemo } from '../demo'
import { HeldBarbell } from '../shared/gear'
import { BACK_SQUAT, behindBar, HIGH_BAR, JHook, Pair, Post, squat, Storage } from '../shared/racks'

// Back squat between the four posts: the hooks are in front, the lifter has taken one step
// back. The bar goes straight up and down over the middle of the foot.
const X = 0.57
const FRONT = 0.42
const BACK = -0.72
const H = 2.25
const lift = squat({ carry: HIGH_BAR, lean: [5, 34], arms: behindBar })
const SAFE = lift.bar(1)[1] - 0.075

function Machine() {
  return (
    <>
      <Pair>{(s) => <>
        <Post x={s * X} z={FRONT} height={H} />
        <Post x={s * X} z={BACK} height={H} />
        <Beam from={[s * X, 0.04, BACK]} to={[s * X, 0.04, FRONT]} w={0.07} d={0.07} face={[0, 1, 0]} />
        <Beam from={[s * X, H - 0.035, BACK]} to={[s * X, H - 0.035, FRONT]} w={0.07} d={0.07} face={[0, 1, 0]} />
        <JHook x={s * X} y={lift.bar(0)[1] - 0.07} z={FRONT} />
        <Beam from={[s * X, SAFE, BACK - 0.06]} to={[s * X, SAFE, FRONT + 0.06]} w={0.05} d={0.05} face={[0, 1, 0]} finish="accent" name="safety" />
        <Block at={[s * X, SAFE + 0.028, (FRONT + BACK) / 2]} size={[0.05, 0.008, 0.95]} radius={0.003} finish="rubber" solid="ignore" />
      </>}</Pair>
      <Beam from={[-X, H - 0.035, BACK]} to={[X, H - 0.035, BACK]} w={0.07} d={0.07} face={[0, 1, 0]} />
      <Beam from={[-X, 0.04, BACK]} to={[X, 0.04, BACK]} w={0.07} d={0.07} face={[0, 1, 0]} />
      <Tube from={[-X, H - 0.035, FRONT]} to={[X, H - 0.035, FRONT]} r={0.017} finish="touch" name="pull-up bar" />
      <Storage x={X} z={BACK} heights={[0.42]} />
      <HeldBarbell at={lift.bar} length={2.2} plate={0.225} count={2} />
    </>
  )
}

export const demos = [defineDemo({
  ...BACK_SQUAT,
  view: 76,
  bounds: [[-1.1, 0, -0.95], [1.1, 2.3, 0.6]],
  pose: lift.pose,
  Machine,
})]
