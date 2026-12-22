import { Bent, Tube } from '../kit'
import { defineDemo, type DemoPose, type FootOn, type V3 } from '../demo'
import { smooth, Turned } from '../shared/functional'

// Two-footed sideways hops over a mini hurdle: take off from the balls of the feet, tuck the
// knees to clear the bar, land softly with hips dropped and stick it.
const SIDE = 0.34
function pose(k: number): DemoPose {
  // the flight is the middle of the movement; before and after are the dip and the soft landing
  const u = Math.min(1, Math.max(0, (k - 0.16) / 0.68))
  const air = Math.sin(Math.PI * u)
  const x = -SIDE + 2 * SIDE * (u * 0.6 + smooth(u) * 0.4)
  const lift = 0.38 * air
  // loaded at both ends, straight at take-off and before touch-down
  const straight = Math.sin(Math.PI * Math.min(1, Math.max(0, k)))
  const off = Math.pow(Math.sin(2 * Math.PI * k), 2)
  const hy = 0.82 + 0.1 * off + 0.24 * straight * straight * air
  const foot = (dx: number): FootOn => ({ foot: [x + dx, lift, 0.01], at: 'ball', forward: [0, -0.5 * air, 1], up: [0, 1, 0.5 * air], knee: [dx * 0.3, 0.2, 1] })
  return {
    hips: [x, hy, -0.04],
    pelvis: { pitch: 20 - 8 * air },
    spine: { pitch: 6 },
    head: { pitch: -14 },
    legs: { left: foot(0.11), right: foot(-0.11) },
    arms: { flex: 25 + 40 * air, abduct: 12, bend: 75 },
  }
}

function Hurdle({ x }: { x: number }) {
  return (
    <group>
      <Bent points={[[x, 0.015, -0.3], [x, 0.22, -0.29], [x, 0.24, -0.22], [x, 0.24, 0.22], [x, 0.22, 0.29], [x, 0.015, 0.3]]} r={0.018} finish="red" tension={0.2} />
      {[-0.3, 0.3].map((z) => <Tube key={z} from={[x - 0.09, 0.016, z]} to={[x + 0.09, 0.016, z]} r={0.016} finish="red" solid="ignore" />)}
    </group>
  )
}
function Cone({ at }: { at: V3 }) {
  return (
    <group>
      <Turned at={at} finish="red" profile={[[0, 0], [0.11, 0], [0.11, 0.018], [0.075, 0.03], [0.022, 0.23], [0, 0.235]]} />
      <Turned at={[at[0], 0.11, at[2]]} finish="touch" profile={[[0.0555, 0], [0.0435, 0.045]]} />
    </group>
  )
}

function Machine() {
  return (
    <>
      <Hurdle x={0} />
      <Hurdle x={0.72} />
      <Hurdle x={-0.72} />
      {[-0.9, -0.45, 0, 0.45, 0.9].map((x) => <Cone key={x} at={[x, 0, -0.62]} />)}
      {[-0.7, 0.7].map((x) => <Turned key={x} at={[x, 0, 0.6]} finish="touch" profile={[[0, 0.012], [0.035, 0.05], [0.1, 0.008], [0.11, 0]]} />)}
    </>
  )
}

export const demos = [defineDemo({
  id: 'lateral_hops',
  name: { en: 'Lateral hurdle hops', de: 'Seitliche Hürdensprünge', fr: 'Sauts latéraux de haies', ar: 'قفزات جانبية فوق الحواجز' },
  tempo: { out: 1.1, hold: 0.35, back: 1.1, rest: 0.35 },
  phases: ['jump', 'return'],
  view: 16,
  elevation: 16,
  bounds: [[-1.05, 0, -0.75], [1.05, 2.0, 0.75]],
  muscles: { quads: 1, calves: 0.9, glutes: 0.8, hip_flexors: 0.4, abs: 0.3 },
  pose,
  expect: [
    { joint: 'knee', start: [40, 80], end: [40, 80] },
    { joint: 'hip', start: [35, 75], end: [35, 75] },
  ],
  Machine,
})]
