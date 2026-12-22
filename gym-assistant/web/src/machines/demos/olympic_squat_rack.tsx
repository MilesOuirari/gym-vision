import { Beam, FloorBar, Plates, Tube } from '../kit'
import { defineDemo } from '../demo'
import { HeldBarbell } from '../shared/gear'
import { BACK_SQUAT, behindBar, Catch, HIGH_BAR, Pair, squat } from '../shared/racks'

// Everything is welded: two posts leaning away from the lifter with a ladder of fixed catches,
// and long low catches that the lifter stays over.
const X = 0.57
const FOOT = 0.3
const LEAN = 0.32
const H = 1.8
const post = (y: number): number => FOOT + (LEAN * y) / H
const lift = squat({ carry: HIGH_BAR, lean: [5, 34], arms: behindBar })
const SAFE = lift.bar(1)[1] - 0.07
const CATCHES = [1.02, 1.17, 1.32, 1.47, 1.62]

function Machine() {
  return (
    <>
      <Pair>{(s) => <>
        <Beam from={[s * X, 0.03, FOOT]} to={[s * X, H, post(H)]} w={0.09} d={0.09} />
        {CATCHES.map((y) => <Catch key={y} x={s * X} y={y} z={post(y) - 0.13} />)}
        {/* long lower safety catch on its own short post */}
        <Beam from={[s * X, SAFE, post(SAFE)]} to={[s * X, SAFE, -0.5]} w={0.06} d={0.05} face={[0, 1, 0]} finish="steel" name="safety" />
        <Beam from={[s * X, SAFE - 0.02, -0.49]} to={[s * X, SAFE + 0.09, -0.52]} w={0.06} d={0.022} finish="steel" name="safety" />
        <Beam from={[s * X, 0.03, -0.42]} to={[s * X, SAFE - 0.02, -0.42]} w={0.07} d={0.07} />
        <FloorBar from={[s * X, -0.56]} to={[s * X, 1.05]} w={0.09} h={0.06} />
        <Beam from={[s * X, 0.05, 0.96]} to={[s * X, 1.3, post(1.3) + 0.02]} w={0.07} d={0.07} />
        <Plates at={[s * (X + 0.06), 0.56, 0.78]} dir={[s, 0, 0]} count={3} r={0.225} />
        <Plates at={[s * (X + 0.06), 1.1, 0.64]} dir={[s, 0, 0]} count={2} r={0.17} />
      </>}</Pair>
      <Beam from={[-X, H - 0.05, post(H)]} to={[X, H - 0.05, post(H)]} w={0.09} d={0.07} face={[0, 1, 0]} />
      <Beam from={[-X, 0.62, 0.74]} to={[X, 0.62, 0.74]} w={0.07} d={0.07} face={[0, 1, 0]} />
      <Tube from={[-X, 0.05, 0.9]} to={[X, 0.05, 0.9]} r={0.03} />
      <HeldBarbell at={lift.bar} length={2.2} plate={0.225} count={2} />
    </>
  )
}

export const demos = [defineDemo({
  ...BACK_SQUAT,
  view: 100,
  bounds: [[-1.1, 0, -0.65], [1.1, 1.85, 1.15]],
  pose: lift.pose,
  Machine,
})]
