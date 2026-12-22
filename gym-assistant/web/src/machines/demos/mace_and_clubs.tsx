import { Beam, Block, Carry, FloorBar, Mat, Tube } from '../kit'
import { defineDemo, type V3 } from '../demo'
import { addScaled, normalize } from '../../three/vec'
import { feetOn } from '../shared/body'

// Mace 360: from upright in front of the chest the head travels over one shoulder, swings close
// behind the back like a pendulum and comes over the other. Trunk and hips stay quiet.
// Keyframes: hands' middle, handle direction (toward the head), elbow poles' forward part.
interface Key { at: number; m: V3; d: V3; e: V3 }
const KEYS: Key[] = [
  { at: 0, m: [0, 1.17, 0.31], d: [0, 1, 0.05], e: [0.5, -1, -0.2] },
  { at: 0.22, m: [-0.06, 1.6, 0.2], d: [-0.95, 0.25, -0.1], e: [0.9, -0.4, 0.5] },
  { at: 0.5, m: [0, 1.66, -0.13], d: [0, -1, -0.16], e: [0.6, 0.2, 1] },
  { at: 0.78, m: [0.06, 1.6, 0.2], d: [0.95, 0.25, -0.1], e: [0.9, -0.4, 0.5] },
]
function path(t: number, pick: (k: Key) => V3): V3 {
  const u = t - Math.floor(t)
  let i = KEYS.length - 1
  while (KEYS[i].at > u) i--
  const n = KEYS.length
  const next = i + 1 < n ? KEYS[i + 1].at : 1
  const f = (u - KEYS[i].at) / (next - KEYS[i].at)
  const p = (j: number): V3 => pick(KEYS[(i + j + n) % n])
  return [0, 1, 2].map((c) => {
    const [a, b, cc, d] = [p(-1)[c], p(0)[c], p(1)[c], p(2)[c]]
    return 0.5 * (2 * b + (cc - a) * f + (2 * a - 5 * b + 4 * cc - d) * f * f + (3 * b - a - 3 * cc + d) * f * f * f)
  }) as unknown as V3
}
const middle = (t: number): V3 => path(t, (k) => k.m)
const along = (t: number): V3 => normalize(path(t, (k) => k.d))
/** Stacked hands near the end of the handle, the left one above. */
const hand = (s: number, t: number): V3 => addScaled(middle(t), along(t), s * 0.055)

/** A long steel handle, the hands at its foot, a heavy ball at the far end. Drawn from the hands' middle along +Y. */
function Mace() {
  return (
    <group>
      <Tube from={[0, -0.15, 0]} to={[0, 0.82, 0]} r={0.017} finish="steel" solid="ignore" />
      <Tube from={[0, -0.14, 0]} to={[0, 0.16, 0]} r={0.019} finish="touch" solid="ignore" />
      <Tube from={[0, -0.175, 0]} to={[0, -0.15, 0]} r={0.028} finish="iron" solid="ignore" />
      <Tube from={[0, 0.79, 0]} to={[0, 0.83, 0]} r={0.035} finish="iron" solid="ignore" />
      <mesh position={[0, 0.91, 0]} castShadow userData={{ solid: 'ignore' }}>
        <sphereGeometry args={[0.1, 32, 24]} />
        <meshStandardMaterial color="#b04a54" roughness={0.45} metalness={0.3} />
      </mesh>
    </group>
  )
}

/** A wooden club: slim neck, swelling belly, knob at the grip. */
function Club({ x, z }: { x: number; z: number }) {
  const parts: [number, number, number, 'wood' | 'iron' | 'touch'][] = [
    [0.19, 0.21, 0.02, 'wood'], [0.21, 0.36, 0.028, 'wood'], [0.36, 0.44, 0.04, 'wood'], [0.44, 0.58, 0.056, 'wood'], [0.58, 0.63, 0.047, 'wood'],
  ]
  return (
    <group position={[x, 0, z]}>
      {/* standing on its wide end, grip up */}
      <group position={[0, 0.82, 0]} rotation={[Math.PI, 0, 0]}>
        {parts.map(([a, b, r, f]) => <Tube key={a} from={[0, a, 0]} to={[0, b, 0]} r={r} finish={f} solid="ignore" />)}
        <Tube from={[0, 0.63, 0]} to={[0, 0.66, 0]} r={0.05} finish="iron" solid="ignore" />
        <Tube from={[0, 0.16, 0]} to={[0, 0.19, 0]} r={0.03} finish="iron" solid="ignore" />
      </group>
    </group>
  )
}

function Machine() {
  return (
    <>
      <Mat at={[0, 0]} size={[1.1, 0.9]} />
      <Carry at={(_, t) => middle(t)} along={(_, t) => along(t)}><Mace /></Carry>
      <Club x={-0.82} z={-0.05} />
      <Club x={-1.0} z={0.13} />
      {/* a second mace in its stand */}
      <Beam from={[0.95, 0.03, -0.35]} to={[0.95, 0.5, -0.35]} w={0.05} d={0.05} />
      <FloorBar from={[0.95, -0.6]} to={[0.95, -0.1]} />
      <Block at={[0.95, 0.51, -0.35]} size={[0.14, 0.03, 0.1]} finish="accent" />
      <group position={[0.95, 1.01, -0.3]} rotation={[0, 0, Math.PI]}><Mace /></group>
    </>
  )
}

export const demos = [defineDemo({
  id: 'mace_360',
  name: { en: 'Mace 360 swing', de: 'Mace-360-Schwung', fr: 'Swing 360 à la masse', ar: 'أرجحة الصولجان 360 درجة' },
  phases: ['swing'],
  cycle: 3,
  view: 32,
  path: false,
  bounds: [[-1.15, 0, -0.95], [1.1, 2.25, 0.8]],
  muscles: { front_delts: 0.8, side_delts: 0.8, forearms: 1, abs: 0.8, lats: 0.5, triceps: 0.5 },
  pose: (_, t) => {
    const d = along(t)
    const e = path(t, (k) => k.e)
    return {
      hips: [0, 0.918, -0.005],
      head: { pitch: 2 },
      legs: { ...feetOn(0.19, 0, 12), knee: [0.25, 0, 1] },
      arms: {
        left: { hand: hand(1, t), axis: d, palm: [-1, 0, 0], elbow: e },
        right: { hand: hand(-1, t), axis: d, palm: [1, 0, 0], elbow: [-e[0], e[1], e[2]] },
      },
    }
  },
  expect: [
    { joint: 'shoulder', start: [15, 55], end: [135, 180] },
    { joint: 'elbow', start: [65, 110], end: [95, 140] },
    { joint: 'knee', start: [5, 35], end: [5, 35] },
    { joint: 'trunk', start: [-5, 5], end: [-5, 5] },
  ],
  Machine,
})]
