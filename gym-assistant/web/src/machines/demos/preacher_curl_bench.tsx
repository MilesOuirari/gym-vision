import { Beam, Bent, Block, Both, Carry, Handle, Plates, Tube } from '../kit'
import { defineDemo, turned, type V3 } from '../demo'
import { ArmPad, elbowRep, elev, leftShoulder, LongBase, SeatOnPost } from '../shared/arms'

// Seated at the sloping pad with a loose EZ bar: armpits at its top edge, upper arms flat on
// it. The bar is lowered until the arms are almost straight, just above its cradle.
const HIPS: V3 = [0, 0.55, -0.1]
const LEAN = 11
const SLOPE = -46
const TILT = 17 // the bends of the bar turn the palms slightly inward
const S = leftShoulder(HIPS, LEAN)
const START = 14
const REP = elbowRep({ shoulder: S, slope: SLOPE, start: START, end: 121, hold: 'under', tilt: TILT })
const E = REP.elbow
const G = REP.grip
const POST: V3 = [0, E[1] - 0.12, E[2] - 0.05]
const bar = (k: number): V3 => turned([0, G[1], G[2]], E, [1, 0, 0], REP.turn(k))
const HOOK = 0.335

/** Around the origin along local Y; its bends lie in the plane of local X, out of the palms along −X … see `front`. */
function EzBar() {
  const w = Math.tan((TILT * Math.PI) / 180)
  const g = G[0]
  const half: V3[] = [[0, 0, 0], [0, 0.09, 0], [0, g - 0.07, -0.07 * w], [0, g + 0.07, 0.07 * w], [0, g + 0.115, 0], [0, 0.4, 0]]
  const all: V3[] = [...half.slice(1).reverse().map((p): V3 => [p[0], -p[1], p[2]]), ...half]
  return (
    <group>
      <Bent points={all} r={0.0135} finish="steel" tension={0.1} segments={160} />
      <Both>{(s) => <group key={s}>
        <Handle from={[0, s * (g - 0.055), -0.055 * w]} to={[0, s * (g + 0.055), 0.055 * w]} r={0.0145} />
        <Tube from={[0, s * 0.38, 0]} to={[0, s * 0.56, 0]} r={0.022} finish="steel" />
        <Tube from={[0, s * 0.38, 0]} to={[0, s * 0.395, 0]} r={0.034} finish="steel" />
        <Plates at={[0, s * 0.4, 0]} dir={[0, s, 0]} count={2} r={0.13} thick={0.03} peg={false} />
        <Tube from={[0, s * 0.474, 0]} to={[0, s * 0.5, 0]} r={0.032} finish="accent" />
      </group>}</Both>
    </group>
  )
}

function Machine() {
  // the cradle, just under the bar at the bottom of the rep
  const c: V3 = [HOOK, G[1] - 0.045, G[2] + 0.012]
  return (
    <>
      <LongBase back={-0.32} front={0.58} />
      <SeatOnPost hips={HIPS} z={-0.08} />
      <Beam from={[0, 0.05, 0.4]} to={POST} w={0.08} d={0.08} />
      <Beam from={[-0.2, POST[1] + 0.01, POST[2]]} to={[0.2, POST[1] + 0.01, POST[2]]} w={0.06} d={0.04} face={elev(SLOPE + 90)} />
      <ArmPad shoulder={S} elevation={SLOPE} from={0.13} to={0.335} width={0.6} />
      <Beam from={[0, 0.05, 0.58]} to={[0, c[1] - 0.09, c[2]]} w={0.06} d={0.06} />
      <Beam from={[-HOOK, c[1] - 0.09, c[2]]} to={[HOOK, c[1] - 0.09, c[2]]} w={0.05} d={0.05} face={[0, 1, 0]} />
      <Both>{(s) => <group key={s}>
        <Beam from={[s * HOOK, c[1] - 0.1, c[2]]} to={[s * HOOK, c[1] - 0.02, c[2]]} w={0.04} d={0.05} />
        <Block at={[s * HOOK, c[1], c[2]]} size={[0.03, 0.035, 0.09]} finish="accent" name="cradle" />
        <Block at={[s * HOOK, c[1] + 0.035, c[2] + 0.04]} size={[0.03, 0.07, 0.014]} finish="accent" name="cradle" />
        <Block at={[s * HOOK, c[1] + 0.02, c[2] - 0.04]} size={[0.03, 0.04, 0.014]} finish="accent" name="cradle" />
      </group>}</Both>
      <Carry at={bar} along={() => [1, 0, 0]} front={(k) => elev(SLOPE + START - REP.turn(k) + 90)}><EzBar /></Carry>
    </>
  )
}

export const demos = [defineDemo({
  id: 'preacher_curl',
  name: { en: 'Preacher curl', de: 'Scottcurl', fr: 'Curl au pupitre', ar: 'ثني الذراعين على المسند المائل' },
  phases: ['curl', 'lower'],
  tempo: { out: 1.4, hold: 0.4, back: 2.3 },
  view: 40,
  elevation: 15,
  bounds: [[-0.6, 0, -0.45], [0.6, 1.45, 0.78]],
  muscles: { biceps: 1, forearms: 0.4 },
  pose: (k) => ({
    hips: HIPS,
    pelvis: { pitch: LEAN },
    head: { pitch: -5 },
    legs: { foot: [0.2, 0, 0.32], forward: [0.2, 0, 1] },
    arms: { ...REP.arms(k), r: 0.0145 },
  }),
  expect: [
    { joint: 'elbow', start: [8, 30], end: [105, 135] },
    { joint: 'shoulder', start: [40, 70], end: [40, 70] },
    { joint: 'trunk', start: [0, 25], end: [0, 25] },
  ],
  Machine,
})]
