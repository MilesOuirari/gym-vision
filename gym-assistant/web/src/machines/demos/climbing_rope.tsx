import { defineDemo, lerpN, type DemoPose, type V3 } from '../demo'
import { Beam, Both, Mat, Tube } from '../kit'

// The leg drive of a rope climb: hands fixed one above the other, the rope clamped between the
// feet; stand up on that lock and the elbows bend as the body rises.
const Z = 0.2
const TOP = 2.75
const LEFT: V3 = [0.0, 1.97, Z]
const RIGHT: V3 = [0.0, 1.85, Z]

function pose(k: number): DemoPose {
  const arm = (s: 1 | -1, at: V3) => ({ hand: at, axis: [0, 1, 0] as V3, palm: [-s, 0, 0.2] as V3, elbow: [s * 0.45, -1, -0.15] as V3, r: 0.024, curl: 'fist' as const })
  return {
    hips: [0, lerpN(0.99, 1.27, k), lerpN(-0.06, -0.04, k)],
    pelvis: { pitch: lerpN(-4, 0, k) },
    head: { pitch: -10, yaw: 14 },
    legs: {
      left: { foot: [0.055, 0.43, 0.17], forward: [-0.45, -0.15, 1], knee: [0.45, 0.35, 1] },
      right: { foot: [-0.055, 0.37, 0.23], forward: [0.45, 0, 1], knee: [-0.45, 0.35, 1] },
    },
    arms: { left: arm(1, LEFT), right: arm(-1, RIGHT) },
  }
}

function Machine() {
  return (
    <>
      <Mat at={[0, 0.1]} size={[1.1, 1.1]} />
      <Tube from={[0, 0.02, Z]} to={[0, TOP, Z]} r={0.024} finish="wood" solid="ignore" />
      {/* the lay of the rope and its taped end */}
      {Array.from({ length: 60 }, (_, i) => <Tube key={i} from={[-0.021, 0.12 + i * 0.043, Z]} to={[0.021, 0.14 + i * 0.043, Z]} r={0.012} finish="wood" solid="ignore" segments={8} />)}
      <Tube from={[0, 0.02, Z]} to={[0, 0.13, Z]} r={0.029} finish="dark" solid="ignore" />
      <Tube from={[0, TOP - 0.1, Z]} to={[0, TOP, Z]} r={0.033} finish="steel" solid="ignore" />
      <Beam from={[-0.85, TOP + 0.04, Z]} to={[0.85, TOP + 0.04, Z]} w={0.09} d={0.09} face={[0, 1, 0]} />
      <Both>{(s) => (
        <group key={s}>
          <Beam from={[s * 0.85, 0, Z]} to={[s * 0.85, TOP + 0.06, Z]} w={0.08} d={0.08} />
          <Beam from={[s * 0.85, 0.035, Z - 0.5]} to={[s * 0.85, 0.035, Z + 0.5]} w={0.08} d={0.06} face={[0, 1, 0]} />
        </group>
      )}</Both>
    </>
  )
}

export const demos = [defineDemo({
  id: 'foot_lock_climb',
  name: { en: 'Rope climb with foot lock', de: 'Seilklettern mit Fußklemme', fr: 'Grimper à la corde avec clé de pieds', ar: 'تسلق الحبل بقفل القدمين' },
  tempo: { out: 1.6, hold: 0.4, back: 1.8, rest: 0.4 },
  phases: ['climb', 'lower'],
  view: 66,
  bounds: [[-0.95, 0, -0.55], [0.95, 2.85, 0.75]],
  muscles: { lats: 1, biceps: 0.8, forearms: 0.8, quads: 0.6, glutes: 0.5, abs: 0.5 },
  pose,
  expect: [
    { joint: 'knee', start: [90, 135], end: [25, 65] },
    { joint: 'elbow', start: [0, 45], end: [75, 120] },
  ],
  Machine,
})]
