import { Block, Carry, Mat, Tube } from '../kit'
import { defineDemo, lerpN, type V3 } from '../demo'
import { addScaled, normalize, perpendicular, sub } from '../../three/vec'
import type { DemoSolve } from '../demo'

// Kneeling glute kickback on hands and knees, cuffs on ankles and wrists: the left thigh lifts
// back to the line of the trunk with the knee kept at a right angle; the trunk stays still.
const HIPS: V3 = [0, 0.495, -0.2]
const PITCH = 68.5

/** A sand-filled cuff with its hook-and-loop strap, drawn round a limb running along local Y. */
function Cuff({ r }: { r: number }) {
  return (
    <group>
      {[-0.03, 0, 0.03].map((y) => (
        <mesh key={y} position={[0, y, 0]} rotation={[Math.PI / 2, 0, 0]} castShadow userData={{ solid: 'ignore' }}>
          <torusGeometry args={[r, 0.017, 10, 32]} />
          <meshStandardMaterial color="#35607f" roughness={0.85} />
        </mesh>
      ))}
      <Tube from={[0, -0.014, 0]} to={[0, 0.014, 0]} r={r + 0.019} finish="rubber" solid="ignore" segments={32} />
      <Block at={[0, 0, r + 0.022]} size={[0.05, 0.026, 0.01]} radius={0.003} finish="touch" solid="ignore" />
    </group>
  )
}

type Limb = 'left' | 'right'
const rest: V3 = [0, 0.3, 0]
/** A cuff `back` metres up the limb from the end joint. */
function Worn({ side, end, start, r, back }: { side: Limb; end: 'ankle' | 'wrist'; start: 'knee' | 'elbow'; r: number; back: number }) {
  const along = (s: DemoSolve): V3 => normalize(sub(s.joints[`${side}_${start}`] as V3, s.joints[`${side}_${end}`] as V3))
  return (
    <Carry at={(_, __, s) => (s ? addScaled(s.joints[`${side}_${end}`] as V3, along(s), back) : rest)}
      along={(_, __, s) => (s ? along(s) : [0, 1, 0])}
      front={(_, __, s) => (s ? perpendicular([1, 0, 0], along(s), [0, 0, 1]) : [0, 0, 1])}>
      <Cuff r={r} />
    </Carry>
  )
}

function Machine() {
  return (
    <>
      <Mat at={[0, -0.05]} size={[0.75, 1.45]} />
      {(['left', 'right'] as const).map((side) => (
        <group key={side}>
          <Worn side={side} end="ankle" start="knee" r={0.045} back={0.075} />
          <Worn side={side} end="wrist" start="elbow" r={0.032} back={0.045} />
        </group>
      ))}
      {/* a second pair rolled up beside the mat */}
      {[0.05, 0.27].map((z) => <group key={z} position={[-0.62, 0.062, z]} rotation={[0, 0.3, 0]}><Cuff r={0.042} /></group>)}
    </>
  )
}

export const demos = [defineDemo({
  id: 'glute_kickback',
  name: { en: 'Glute kickback with ankle weights', de: 'Kickbacks mit Gewichtsmanschetten', fr: 'Kickback fessiers avec poids aux chevilles', ar: 'ركلة الألوية الخلفية بأوزان الكاحل' },
  phases: ['raise', 'lower'],
  works: 'left',
  view: 84,
  elevation: 12,
  bounds: [[-0.75, 0, -0.95], [0.45, 1.05, 0.65]],
  muscles: { glutes: 1, hamstrings: 0.5, abs: 0.3, hip_flexors: 0.1 },
  pose: (k) => ({
    hips: HIPS,
    pelvis: { pitch: PITCH },
    head: { pitch: -22 },
    legs: {
      left: { flex: lerpN(68, 1, k), abduct: 2, bend: 90, ankle: 30 },
      right: { flex: 70, abduct: 3, bend: 93, ankle: 55 },
    },
    arms: { hand: [0.23, 0.03, 0.27], axis: [1, 0, 0], palm: [0, -1, 0], elbow: [0.6, 0, -1], close: 0.12 },
  }),
  expect: [
    { joint: 'hip', start: [60, 90], end: [0, 25] },
    { joint: 'knee', start: [75, 105], end: [75, 105] },
    { joint: 'trunk', start: [65, 85], end: [65, 85] },
    { joint: 'elbow', start: [0, 40], end: [0, 40] },
  ],
  Machine,
})]
