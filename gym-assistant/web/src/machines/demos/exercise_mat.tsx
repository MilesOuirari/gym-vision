import { defineDemo, lerpN, type DemoPose } from '../demo'
import { Mat, Tube } from '../kit'
import { feetOn } from '../shared/body'

// Glute bridge: shoulders, arms and feet stay on the mat; drive through the heels until knees,
// hips and shoulders make one line.
const SHOULDER_Y = 0.125
const SHOULDER_Z = -0.46
const TRUNK = 0.458

function pose(k: number): DemoPose {
  const y = lerpN(0.115, 0.31, k)
  const a = Math.asin((y - SHOULDER_Y) / TRUNK)
  return {
    hips: [0, y, SHOULDER_Z + TRUNK * Math.cos(a)],
    pelvis: { pitch: -90 - a / (Math.PI / 180) },
    head: { pitch: lerpN(4, 34, k) },
    legs: { ...feetOn(0.14, 0.45, 6), knee: [0.08, 1, 0.3] },
    arms: { hand: [0.34, 0.045, 0.11], axis: [1, 0, 0], palm: [0, -1, 0], elbow: [1, 0, 0], curl: 'open' },
  }
}

function Machine() {
  return (
    <>
      <Mat at={[0, -0.1]} size={[0.82, 1.75]} />
      {/* the eyelets it hangs from, and a second mat rolled up beside it */}
      {[-0.25, 0.25].map((x) => <Tube key={x} from={[x, 0.011, -0.92]} to={[x, 0.016, -0.92]} r={0.022} finish="steel" solid="ignore" />)}
      <Tube from={[-0.92, 0.072, -0.5]} to={[-0.32 - 0.22, 0.072, -0.5]} r={0.07} finish="accent" segments={40} />
      {[-0.84, -0.62].map((x) => <Tube key={x} from={[x - 0.018, 0.072, -0.5]} to={[x + 0.018, 0.072, -0.5]} r={0.073} finish="dark" solid="ignore" segments={40} />)}
      {[-0.92, -0.54].map((x) => [0.052, 0.032, 0.012].map((r) => <Tube key={`${x}${r}`} from={[x - 0.001 - (0.06 - r) * 0.03, 0.072, -0.5]} to={[x + 0.001 + (0.06 - r) * 0.03, 0.072, -0.5]} r={r} finish={r === 0.032 ? 'accent' : 'dark'} solid="ignore" segments={32} />))}
    </>
  )
}

export const demos = [defineDemo({
  id: 'glute_bridge',
  name: { en: 'Glute bridge', de: 'Beckenheben', fr: 'Pont fessier', ar: 'جسر الأرداف' },
  tempo: { out: 1.3, hold: 0.8, back: 1.6, rest: 0.35 },
  phases: ['raise', 'lower'],
  view: 76,
  elevation: 16,
  bounds: [[-0.95, 0, -1], [0.45, 0.75, 0.8]],
  muscles: { glutes: 1, hamstrings: 0.6, lower_back: 0.5, abs: 0.3 },
  pose,
  expect: [
    { joint: 'hip', start: [30, 70], end: [0, 20] },
    { joint: 'knee', start: [90, 135], end: [70, 110] },
  ],
  Machine,
})]
