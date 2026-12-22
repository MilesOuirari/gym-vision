import { defineDemo, lerpN, type DemoPose, type V3 } from '../demo'
import { Carry, Mat, Tube } from '../kit'

// Kneeling rollout: hips open and travel forward with the wheel, arms long, trunk braced with the
// back slightly rounded; then the abs and lats pull it back.
const R = 0.095
const KNEE: V3 = [0, 0.065, -0.2]
const THIGH = 0.423
const wheel = (k: number): V3 => [0, R + 0.002, lerpN(0.27, 1.17, k)]

function pose(k: number): DemoPose {
  const a = lerpN(4, 50, k)
  const rad = a * (Math.PI / 180)
  const pitch = lerpN(50, 83, k)
  const w = wheel(k)
  return {
    hips: [0, KNEE[1] + THIGH * Math.cos(rad), KNEE[2] + THIGH * Math.sin(rad)],
    pelvis: { pitch },
    spine: { pitch: 10 },
    head: { pitch: -24 },
    legs: { flex: pitch - a, bend: 94 - a, ankle: 40 },
    arms: { hand: [0.135, w[1], w[2]], axis: [1, 0, 0], palm: [0, -1, 0], elbow: [0.6, 0.2, -0.8], curl: 'fist' },
  }
}

function Machine() {
  return (
    <>
      <Mat at={[0, -0.25]} size={[0.62, 0.95]} />
      <Carry at={(k) => wheel(k)} along={(k) => { const a = (wheel(k)[2] - wheel(0)[2]) / R; return [0, Math.cos(a), Math.sin(a)] }} front={(k) => { const a = (wheel(k)[2] - wheel(0)[2]) / R; return [0, -Math.sin(a), Math.cos(a)] }}>
        <Tube from={[-0.028, 0, 0]} to={[0.028, 0, 0]} r={R} finish="rubber" segments={44} />
        <Tube from={[-0.03, 0, 0]} to={[0.03, 0, 0]} r={R * 0.66} finish="accent" solid="ignore" segments={40} />
        {[0, 1, 2].map((i) => {
          const a = (i * Math.PI * 2) / 3
          return <Tube key={i} from={[0, 0, 0]} to={[0, Math.cos(a) * R * 0.6, Math.sin(a) * R * 0.6]} r={0.034} finish="dark" solid="ignore" />
        })}
        <Tube from={[-0.19, 0, 0]} to={[0.19, 0, 0]} r={0.012} finish="steel" solid="ignore" />
        {[1, -1].map((s) => <Tube key={s} from={[s * 0.07, 0, 0]} to={[s * 0.2, 0, 0]} r={0.019} finish="touch" solid="ignore" />)}
      </Carry>
    </>
  )
}

export const demos = [defineDemo({
  id: 'kneeling_rollout',
  name: { en: 'Kneeling rollout', de: 'Rollout auf den Knien', fr: 'Roulette à genoux', ar: 'دحرجة العجلة من الركبتين' },
  tempo: { out: 2, hold: 0.3, back: 1.8, rest: 0.4 },
  phases: ['roll', 'return'],
  path: false,
  view: 82,
  elevation: 12,
  bounds: [[-0.4, 0, -0.75], [0.4, 0.95, 1.45]],
  muscles: { abs: 1, lats: 0.7, triceps: 0.4, hip_flexors: 0.5, front_delts: 0.4 },
  pose,
  expect: [
    { joint: 'shoulder', start: [40, 80], end: [125, 170] },
    { joint: 'hip', start: [35, 75], end: [10, 45] },
    { joint: 'elbow', start: [0, 40], end: [0, 30] },
  ],
  Machine,
})]
