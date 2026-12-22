import { Ball, BarbellShape, Beam, Block, Both, Cable, Carry, KettlebellShape, Tube } from '../kit'
import { defineDemo, lerpN, type V3 } from '../demo'
import { addScaled, DEG } from '../../three/vec'
import { BoltPlate, hipsUnder, pullUp } from '../shared/cables'
import { feetOn } from '../shared/body'

// Three bays of a free-standing rig. The figure uses the middle one; the others show what a
// rig is for: monkey bars, a barbell on J-hooks, a ball target, storage and an anchor with rings.
const BAY = 1.14
const XS = [-1.5 * BAY, -0.5 * BAY, 0.5 * BAY, 1.5 * BAY]
const TOP = 2.75
const DEEP = 1.2
const BAR = 2.42
const INNER = BAY / 2

const Upright = ({ x, z, out }: { x: number; z: number; out: 1 | -1 }) => (
  <group>
    <Beam from={[x, 0, z]} to={[x, TOP, z]} w={0.075} d={0.075} />
    <BoltPlate at={[x, 0.008, z]} normal={[0, 1, 0]} size={[0.17, 0.17]} up={[0, 0, 1]} />
    {Array.from({ length: 16 }, (_, i) => <Tube key={i} from={[x, 0.4 + i * 0.13, z + out * 0.036]} to={[x, 0.4 + i * 0.13, z + out * 0.0385]} r={0.011} finish="rubber" solid="ignore" segments={12} />)}
  </group>
)
/** J-hooks on the two uprights around `x`, on the −z side of the plane `z`. */
const Hooks = ({ x, y, z }: { x: number; y: number; z: number }) => (
  <Both>{(s) => <group key={s}>
    <Block at={[x + s * INNER, y - 0.03, z - 0.05]} size={[0.08, 0.13, 0.03]} finish="accent" name="hook" />
    <Block at={[x + s * INNER, y - 0.03, z - 0.095]} size={[0.06, 0.025, 0.1]} finish="accent" name="hook" />
    <Block at={[x + s * INNER, y - 0.002, z - 0.14]} size={[0.06, 0.07, 0.018]} finish="accent" name="hook" />
  </group>}</Both>
)

/** `z` = plane of the uprights on the figure's side; the rig stands behind it (+z). */
function Rig({ z, rack = false }: { z: number; rack?: boolean }) {
  const f = z + DEEP
  const ring = (s: number): V3 => [BAY + s * 0.2, 1.35, f - 0.45]
  return (
    <>
      {XS.map((x) => <group key={x}>
        <Upright x={x} z={z} out={-1} />
        <Upright x={x} z={f} out={1} />
        <Beam from={[x, TOP - 0.04, z]} to={[x, TOP - 0.04, f]} w={0.07} d={0.07} face={[0, 1, 0]} />
        <Beam from={[x, 0.42, z]} to={[x, 0.42, f]} w={0.05} d={0.05} face={[0, 1, 0]} />
      </group>)}
      {/* pull-up bars at different heights, front and back */}
      <Tube from={[XS[1], BAR, z]} to={[XS[2], BAR, z]} r={0.017} finish="touch" name="bar" />
      <Tube from={[XS[0], 2.25, z]} to={[XS[1], 2.25, z]} r={0.017} finish="touch" name="bar" />
      <Tube from={[XS[2], 2.6, z]} to={[XS[3], 2.6, z]} r={0.017} finish="touch" name="bar" />
      <Tube from={[XS[1], 2.6, f]} to={[XS[2], 2.6, f]} r={0.022} finish="touch" name="bar" />
      <Beam from={[XS[0], TOP - 0.04, f]} to={[XS[3], TOP - 0.04, f]} w={0.06} d={0.06} face={[0, 1, 0]} />
      {/* monkey bars over the bay on the figure's right */}
      {[0.2, 0.42, 0.64, 0.86, 1.08].map((d) => <Tube key={d} from={[XS[0], TOP - 0.04, z + d]} to={[XS[1], TOP - 0.04, z + d]} r={0.016} finish="touch" />)}
      {/* a barbell racked in that bay */}
      {!rack && <>
        <Hooks x={-BAY} y={1.2} z={z} />
        <Carry at={() => [-BAY, 1.225, z - 0.105]} along={() => [1, 0, 0]}><BarbellShape length={1.96} plate={0} /></Carry>
      </>}
      {/* ball target above the bay on the figure's left, rings on an anchor inside it */}
      <Tube from={[XS[3], 2.48, z - 0.055]} to={[XS[3], 2.48, z - 0.035]} r={0.19} finish="accent" segments={40} />
      <Tube from={[XS[3], 2.48, z - 0.058]} to={[XS[3], 2.48, z - 0.036]} r={0.07} finish="red" segments={30} />
      <Beam from={[XS[2], TOP - 0.04, f - 0.45]} to={[XS[3], TOP - 0.04, f - 0.45]} w={0.05} d={0.05} face={[0, 1, 0]} />
      <Both>{(s) => <group key={s}>
        <Cable path={() => [[ring(s)[0], TOP - 0.06, f - 0.45], addScaled(ring(s), [0, 1, 0], 0.115)]} r={0.011} finish="belt" />
        <mesh position={ring(s) as [number, number, number]} castShadow userData={{ solid: 'ignore' }}><torusGeometry args={[0.1, 0.014, 12, 36]} /><meshStandardMaterial color="#a07f5d" roughness={0.7} /></mesh>
      </group>}</Both>
      {/* storage at the back of the same bay */}
      {[0.42, 0.86].map((y) => <Beam key={y} from={[XS[2], y, f - 0.16]} to={[XS[3], y, f - 0.16]} w={0.32} d={0.03} face={[0, 1, 0]} finish="dark" />)}
      <Beam from={[XS[2], 0.86, f]} to={[XS[3], 0.86, f]} w={0.05} d={0.05} face={[0, 1, 0]} />
      <Ball at={[BAY - 0.33, 1.0, f - 0.16]} r={0.12} finish="rubber" />
      <Ball at={[BAY - 0.02, 1.015, f - 0.16]} r={0.135} finish="dark" />
      <Ball at={[BAY + 0.32, 1.0, f - 0.16]} r={0.12} finish="red" />
      {[-0.32, -0.02, 0.3].map((x, i) => <group key={x} position={[BAY + x, 0.44 + 0.075 + 2 * (0.08 + i * 0.012), f - 0.16]}><KettlebellShape size={0.08 + i * 0.012} /></group>)}
      {rack && <Hooks x={0} y={RACK_Y - 0.05} z={z} />}
      {rack && <Both>{(s) => <group key={s}>
        <Beam from={[s * INNER, SAFE, z - 0.04]} to={[s * INNER, SAFE, z - 0.66]} w={0.06} d={0.06} face={[0, 1, 0]} finish="accent" name="spotter arm" />
        <Block at={[s * INNER, SAFE + 0.05, z - 0.645]} size={[0.06, 0.1, 0.025]} finish="accent" name="spotter arm" />
        <Block at={[s * INNER, SAFE - 0.02, z - 0.02]} size={[0.095, 0.2, 0.095]} finish="accent" name="spotter arm" />
      </group>}</Both>}
    </>
  )
}

// Back squat: the bar rests on the upper back and travels straight down over the middle of the foot.
const RIG_Z = 0.44
const SAFE = 0.72
const squat = (k: number): { pitch: number; shoulders: V3; bar: V3 } => {
  const pitch = lerpN(5, 38, 1 - (1 - k) ** 1.6)
  const hipY = lerpN(0.925, 0.475, k)
  const a = pitch * DEG
  const h = 0.4584, w = 0.025
  const up: V3 = [0, Math.cos(a), Math.sin(a)], front: V3 = [0, -Math.sin(a), Math.cos(a)]
  // bar on the trapezius, behind the shoulder line
  const y = hipY + h * up[1] + w * front[1]
  const off = addScaled(addScaled([0, 0, 0], up, 0.055), front, -0.105)
  return { pitch, shoulders: [0, y, -off[2]], bar: [0, y + off[1], 0] }
}
const RACK_Y = squat(0).bar[1]

export const demos = [
  defineDemo({
    id: 'pull_up',
    name: { en: 'Pull-up on the rig', de: 'Klimmzug am Rig', fr: 'Traction à la cage', ar: 'العقلة على منصة التدريب' },
    phases: ['pull', 'lower'],
    tempo: { out: 1.4, hold: 0.35, back: 2.1, rest: 0.45 },
    view: 148,
    elevation: 10,
    bounds: [[-1.8, 0, -0.35], [1.92, 2.86, DEEP + 0.1]],
    muscles: { lats: 1, biceps: 0.75, mid_back: 0.6, rear_delts: 0.35, forearms: 0.5, abs: 0.3 },
    pose: (k) => pullUp([BAR, 0], 0.31, k),
    expect: [
      { joint: 'elbow', start: [0, 30], end: [115, 148] },
      { joint: 'shoulder', start: [150, 180], end: [10, 50] },
      { joint: 'blades_up', start: [2, 5], end: [-3, 0] },
      { joint: 'trunk', start: [-12, 6], end: [-25, -2] },
    ],
    Machine: () => <Rig z={0} />,
  }),
  defineDemo({
    id: 'back_squat',
    name: { en: 'Back squat in the rig', de: 'Kniebeuge am Rig', fr: 'Squat à la cage', ar: 'القرفصاء بالبار على المنصة' },
    phases: ['lower', 'stand'],
    tempo: { out: 2, hold: 0.25, back: 1.4, rest: 0.4 },
    view: 122,
    elevation: 10,
    bounds: [[-1.8, 0, -0.5], [1.92, 2.78, RIG_Z + DEEP + 0.1]],
    muscles: { quads: 1, glutes: 0.9, hamstrings: 0.4, adductors: 0.4, lower_back: 0.4, abs: 0.3 },
    pose: (k) => {
      const { pitch, shoulders, bar } = squat(k)
      return {
        hips: hipsUnder(shoulders, pitch),
        pelvis: { pitch },
        head: { pitch: lerpN(-3, -26, k) },
        arms: { hand: [0.4, bar[1], bar[2]], axis: [1, 0, 0], palm: [0, 0.1, 1], elbow: [0.35, -1, lerpN(-0.25, -0.75, k)] },
        legs: { ...feetOn(0.18, 0, 18), knee: [0.42, 0.35, 1] },
      }
    },
    expect: [
      { joint: 'knee', start: [0, 25], end: [100, 130] },
      { joint: 'hip', start: [0, 25], end: [95, 130] },
      { joint: 'trunk', start: [0, 15], end: [28, 48] },
    ],
    Machine: () => <>
      <Rig z={RIG_Z} rack />
      <Carry at={(k) => squat(k).bar} along={() => [1, 0, 0]}><BarbellShape length={2.1} plate={0.225} count={1} /></Carry>
    </>,
  }),
]
