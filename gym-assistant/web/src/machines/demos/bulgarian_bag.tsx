import { Ball, Bent, Block, Carry, Mat, Rope, Tube } from '../kit'
import { defineDemo, mixV, type V3 } from '../demo'
import { add, addScaled, sub, normalize } from '../../three/vec'
import { feetOn } from '../shared/body'

// Bag spin: holding the two end handles, the bag circles the head. It hangs low in front,
// goes out past one side, drops behind the back and comes round again; hips and trunk brace.
// Keyframes of the hands' midpoint, a quarter turn apart.
const KEYS: V3[] = [[0, 1.035, 0.475], [0.17, 1.56, 0.25], [0, 1.78, -0.1], [-0.17, 1.56, 0.25]]
function curve(t: number): V3 {
  const u = (t - Math.floor(t)) * 4
  const i = Math.floor(u)
  const f = u - i
  const p = (n: number): V3 => KEYS[(i + n + 4) % 4]
  return [0, 1, 2].map((c) => {
    const [a, b, cc, d] = [p(-1)[c], p(0)[c], p(1)[c], p(2)[c]]
    return 0.5 * (2 * b + (cc - a) * f + (2 * a - 5 * b + 4 * cc - d) * f * f + (3 * b - a - 3 * cc + d) * f * f * f)
  }) as unknown as V3
}
const turn = (t: number): number => 2 * Math.PI * t
const hand = (s: 1 | -1, t: number): V3 => add(curve(t), [s * 0.17, 0, -s * 0.07 * Math.sin(turn(t))])
/** The body of the bag: a crescent from hand to hand, swung out away from the head. */
function crescent(t: number): V3[] {
  const a = turn(t)
  const out: V3 = [Math.sin(a), 0, Math.cos(a)]
  const belly = add(addScaled(curve(t), out, 0.17), [0, -0.29 + 0.1 * Math.cos(a), 0])
  const l = hand(1, t)
  const r = hand(-1, t)
  const end = (h: V3): V3 => addScaled(h, normalize(sub(belly, h)), 0.07)
  const shoulder = (h: V3): V3 => add(mixV(h, belly, 0.55), [(h[0] - belly[0]) * 0.8, 0, (h[2] - belly[2]) * 0.8])
  return [end(l), shoulder(l), belly, shoulder(r), end(r)]
}

function Machine() {
  return (
    <>
      <Mat at={[0, 0]} size={[1.2, 1.0]} />
      {/* thick in the middle, tapering to the two ends */}
      <Rope points={(_, t) => crescent(t).slice(1, 4)} r={0.092} finish="pad" />
      {[1, 3].map((i) => <Carry key={i} at={(_, t) => crescent(t)[i]}><Ball r={0.092} finish="pad" solid="ignore" /></Carry>)}
      {([[0, 1], [4, 3]] as const).map(([end, mid]) => (
        <Rope key={end} points={(_, t) => [crescent(t)[end], crescent(t)[mid]]} r={0.056} finish="pad" count={12} />
      ))}
      {/* the thinner tapered ends and their handles */}
      {([1, -1] as const).map((s) => (
        <group key={s}>
          <Rope points={(_, t) => [add(hand(s, t), [s * 0.04, 0, 0]), crescent(t)[s > 0 ? 0 : 4]]} r={0.033} finish="rubber" count={10} />
          <Rope points={(_, t) => [add(hand(s, t), [-s * 0.06, 0, 0]), add(hand(s, t), [s * 0.06, 0, 0])]} r={0.016} finish="touch" count={6} />
        </group>
      ))}
      {/* the grab strap along the outside */}
      <Rope points={(_, t) => { const c = crescent(t); return [c[1], add(c[2], [0, -0.11, 0]), c[3]] }} r={0.014} finish="touch" />
      {/* a second bag resting */}
      <group position={[-0.95, 0.085, -0.1]}>
        <Bent points={[[0.02, 0, 0.36], [-0.14, 0, 0.19], [-0.19, 0, 0], [-0.14, 0, -0.19], [0.02, 0, -0.36]]} r={0.08} finish="pad" tension={0.5} />
        {[0.36, -0.36].map((z) => <Tube key={z} from={[-0.03, 0, z]} to={[0.11, 0, z * 1.08]} r={0.02} finish="touch" solid="ignore" />)}
        <Block at={[-0.19, 0.082, 0]} size={[0.03, 0.01, 0.2]} finish="touch" solid="ignore" />
      </group>
    </>
  )
}

export const demos = [defineDemo({
  id: 'bag_spin',
  name: { en: 'Bulgarian bag spin', de: 'Kreisen mit dem Bulgarian Bag', fr: 'Rotation du sac bulgare autour de la tête', ar: 'تدوير الحقيبة البلغارية حول الرأس' },
  phases: ['swing'],
  cycle: 2.6,
  path: false,
  view: 30,
  bounds: [[-1.25, 0, -0.65], [0.75, 2.05, 0.75]],
  muscles: { abs: 1, front_delts: 0.8, side_delts: 0.8, glutes: 0.5, forearms: 0.5 },
  pose: (_, t) => ({
    hips: [0.025 * -Math.sin(turn(t)), 0.915, -0.01],
    spine: { roll: 3 * Math.sin(turn(t)) },
    head: { pitch: 2 },
    legs: { ...feetOn(0.2, 0, 14), knee: [0.3, 0, 1] },
    arms: {
      left: { hand: hand(1, t), axis: [1, 0, 0], palm: [0, 0.2, -1], elbow: [1, -0.5, 0.5] },
      right: { hand: hand(-1, t), axis: [1, 0, 0], palm: [0, 0.2, -1], elbow: [-1, -0.5, 0.5] },
    },
  }),
  expect: [
    { joint: 'shoulder', start: [40, 80], end: [130, 175] },
    { joint: 'elbow', start: [20, 60], end: [90, 135] },
    { joint: 'knee', start: [10, 35], end: [10, 35] },
  ],
  Machine,
})]
