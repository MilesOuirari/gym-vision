import { Block, Both, Tube } from '../kit'
import { defineDemo, type DemoPose, type V3 } from '../demo'
import { track } from '../shared/functional'

// The step-up: the whole left foot goes on the platform, the body is driven up over it and the
// right foot joins; back down the same way, softly and close to the platform.
const H = 0.25
const Z = 0.42
// hips x, y, z, lean, left y, z, right y, z, arms
const KEYS: [number, number[]][] = [
  [0, [0, 0.9, 0.1, 14, H, Z, 0, 0.0, 0]],
  [0.3, [0.07, 0.93, 0.2, 20, H, Z, 0.02, 0.02, 15]],
  [0.62, [0.08, H + 0.9, Z - 0.03, 8, H, Z, H + 0.11, 0.2, 8]],
  [0.85, [0.03, H + 0.93, Z - 0.01, 3, H, Z, H + 0.07, 0.36, 3]],
  [1, [0, H + 0.93, Z - 0.01, 3, H, Z, H, Z, 3]],
]
function pose(k: number): DemoPose {
  const [hx, hy, hz, lean, ly, lz, ry, rz, arm] = track(KEYS, k)
  const foot = (x: number, y: number, z: number) => ({ foot: [x, y, z] as V3, forward: [x * 0.5, 0, 1] as V3 })
  return {
    hips: [hx, hy, hz],
    pelvis: { pitch: lean },
    head: { pitch: -lean * 0.5 },
    legs: { left: foot(0.13, ly, lz), right: foot(-0.13, ry, rz) },
    arms: { left: { flex: -arm, abduct: 8, bend: 25 + arm }, right: { flex: arm * 2, abduct: 8, bend: 25 + arm } },
  }
}

function Machine() {
  return (
    <>
      {/* two stacks of risers under each end, the ribbed deck on top */}
      <Both>{(s) => (
        <group key={s}>
          {[0, 1, 2].map((i) => <Block key={i} at={[s * 0.36, 0.032 + i * 0.062, Z + 0.02]} size={[0.17, 0.058, 0.34 - i * 0.012]} radius={0.016} finish={i % 2 ? 'frame' : 'dark'} name="riser" />)}
        </group>
      )}</Both>
      <Block at={[0, H - 0.032, Z + 0.02]} size={[1.0, 0.064, 0.36]} radius={0.028} finish="accent" name="deck" />
      <Block at={[0, H - 0.003, Z + 0.02]} size={[0.82, 0.008, 0.27]} radius={0.003} finish="rubber" solid="ignore" />
      {Array.from({ length: 15 }, (_, i) => <Tube key={i} from={[-0.39 + i * 0.056, H, Z - 0.1]} to={[-0.39 + i * 0.056, H, Z + 0.14]} r={0.004} finish="dark" solid="ignore" segments={8} />)}
    </>
  )
}

export const demos = [defineDemo({
  id: 'step_up',
  name: { en: 'Step-up', de: 'Step-up (Aufsteigen)', fr: 'Montée sur step', ar: 'الصعود على المنصة' },
  tempo: { out: 1.6, hold: 0.4, back: 1.6, rest: 0.3 },
  phases: ['step', 'return'],
  view: 72,
  bounds: [[-0.6, 0, -0.3], [0.6, 2.05, 0.8]],
  muscles: { quads: 1, glutes: 0.9, calves: 0.6, hamstrings: 0.4 },
  pose,
  expect: [
    { joint: 'knee', side: 'left', start: [55, 95], end: [0, 25] },
    { joint: 'hip', side: 'left', start: [55, 95], end: [0, 20] },
  ],
  Machine,
})]
