import { Block, Tube } from '../kit'
import { defineDemo, type DemoPose, type V3 } from '../demo'
import { track } from '../shared/functional'

// The box jump: dip and swing the arms back, drive up, land softly on the whole foot with bent
// knees, stand tall, then step down one foot at a time.
const H = 0.45
const NEAR = 0.3
const BOX_Z = 0.58
const ON = 0.55
// hips y, hips z, lean, left foot y, z, right foot y, z, arm flex, elbow
const CROUCH = [0.66, -0.1, 36, 0, 0, 0, 0, -30, 20]
const STAND_ON = [H + 0.93, ON - 0.01, 3, H, ON, H, ON, 4, 12]
const STAND = [0.93, -0.01, 3, 0, 0, 0, 0, 4, 12]
const KEYS: [number, number[]][] = [
  [0, CROUCH],
  [0.08, [0.93, 0.06, 14, 0.07, 0.02, 0.07, 0.02, 85, 25]],
  [0.16, [1.22, 0.24, 24, 0.66, 0.34, 0.66, 0.34, 110, 35]],
  [0.25, [H + 0.66, ON - 0.11, 36, H, ON, H, ON, 70, 30]],
  [0.44, STAND_ON],
  [0.56, STAND_ON],
  // step down: the left foot reaches back over the edge to the floor, then the right follows
  [0.63, [H + 0.82, 0.42, 14, H + 0.1, 0.17, H, ON, 10, 20]],
  [0.71, [0.82, 0.16, 16, 0, 0, H, ON, 15, 20]],
  [0.79, [0.9, 0.06, 8, 0, 0, H + 0.1, 0.22, 10, 15]],
  [0.86, STAND],
  [1, CROUCH],
]
const SECONDS = 5.4

function pose(_: number, t: number): DemoPose {
  const [hy, hz, lean, ly, lz, ry, rz, flex, bend] = track(KEYS, t)
  const foot = (x: number, y: number, z: number) => ({ foot: [x, y, z] as V3, forward: [x, 0, 1] as V3, heel: 'free' as const })
  return {
    hips: [0, hy, hz],
    pelvis: { pitch: lean },
    head: { pitch: -lean * 0.6 },
    legs: { left: foot(0.14, ly, lz), right: foot(-0.14, ry, rz) },
    arms: { flex, abduct: 6, bend },
  }
}

function Machine() {
  const w = 0.6
  const d = BOX_Z - NEAR + 0.22
  const mid = NEAR + d / 2
  return (
    <>
      <Block at={[0, H / 2, mid]} size={[w, H - 0.004, d]} radius={0.02} finish="wood" name="box" />
      {/* the hand holes and the screwed edges of a plywood box */}
      {[1, -1].map((s) => (
        <group key={s}>
          <Block at={[s * (w / 2 + 0.001), H * 0.62, mid]} size={[0.006, 0.055, 0.16]} radius={0.02} finish="dark" solid="ignore" />
          {[0.04, H - 0.04].map((y) => [NEAR + 0.04, mid, NEAR + d - 0.04].map((z) => <Tube key={`${y}${z}`} from={[s * (w / 2 - 0.002), y, z]} to={[s * (w / 2 + 0.004), y, z]} r={0.008} finish="steel" solid="ignore" />))}
        </group>
      ))}
      {/* the height stencilled on the faces */}
      {[-0.05, 0.05].map((x) => <Block key={x} at={[x, H * 0.55, NEAR - 0.002]} size={[0.06, 0.11, 0.004]} radius={0.002} finish="dark" solid="ignore" />)}
      <Block at={[-0.05, H * 0.55, NEAR - 0.005]} size={[0.024, 0.066, 0.002]} radius={0.001} finish="wood" solid="ignore" />
    </>
  )
}

export const demos = [defineDemo({
  id: 'box_jump',
  name: { en: 'Box jump', de: 'Box Jump (Kastensprung)', fr: 'Saut sur box', ar: 'القفز على الصندوق' },
  cycle: SECONDS,
  phases: ['jump'],
  path: false,
  view: 78,
  bounds: [[-0.55, 0, -0.85], [0.55, 2.35, 1.3]],
  muscles: { quads: 1, glutes: 0.9, calves: 0.8, hamstrings: 0.5, abs: 0.3 },
  pose,
  expect: [
    { joint: 'knee', start: [60, 100], end: [0, 30] },
    { joint: 'hip', start: [70, 110], end: [0, 20] },
  ],
  Machine,
})]
