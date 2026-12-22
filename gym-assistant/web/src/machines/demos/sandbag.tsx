import { Bent, Block, Carry, Mat, Tube } from '../kit'
import { defineDemo, lerpN, type V3 } from '../demo'
import { onTrunk, trunkDirs } from '../shared/weights'
import { feetOn } from '../shared/body'

// Bear-hug squat: the bag is crushed to the chest with both arms round and under it, so the
// trunk has to stay tall while the legs do the work.
const pitch = (k: number): number => lerpN(2, 32, k)
const hips = (k: number): V3 => [0, lerpN(0.93, 0.49, k), lerpN(-0.02, -0.235, k)]
const bag = (k: number): V3 => onTrunk(hips(k), pitch(k), 0.3, 0.265)
const R = 0.14

/** A duffel of heavy cloth: a soft cylinder with stitched ends, webbing bands and grab handles. */
function Bag() {
  return (
    <group>
      <mesh rotation={[0, 0, Math.PI / 2]} castShadow receiveShadow userData={{ solid: 'ignore' }}>
        <capsuleGeometry args={[R, 0.36, 8, 32]} />
        <meshStandardMaterial color="#6b6a4d" roughness={0.95} />
      </mesh>
      {[-0.13, 0.13].map((x) => <Tube key={x} from={[x - 0.025, 0, 0]} to={[x + 0.025, 0, 0]} r={R + 0.005} finish="rubber" solid="ignore" segments={32} />)}
      {[-1, 1].map((s) => <Bent key={s} points={[[s * 0.3, 0.07, 0.02], [s * 0.365, 0.035, 0.02], [s * 0.365, -0.035, 0.02], [s * 0.3, -0.07, 0.02]]} r={0.014} finish="touch" tension={0.5} />)}
      {/* carry straps across the top and the zip flap */}
      <Bent points={[[-0.13, 0.04, R], [-0.07, 0.09, R + 0.02], [0.07, 0.09, R + 0.02], [0.13, 0.04, R]]} r={0.013} finish="rubber" tension={0.3} />
      <Block at={[0, R + 0.002, 0]} size={[0.34, 0.008, 0.02]} finish="dark" solid="ignore" />
    </group>
  )
}

function Machine() {
  return (
    <>
      <Mat at={[0, 0]} size={[1.2, 1.0]} />
      <Carry at={bag} along={(k) => trunkDirs(pitch(k)).up} front={(k) => trunkDirs(pitch(k)).front}><Bag /></Carry>
      {/* a second bag waiting */}
      <group position={[-0.92, R, -0.15]} rotation={[0, 1.1, 0]}><Bag /></group>
    </>
  )
}

export const demos = [defineDemo({
  id: 'bear_hug_squat',
  name: { en: 'Sandbag bear-hug squat', de: 'Sandsack-Kniebeuge im Bärengriff', fr: 'Squat avec sac de sable serré contre soi', ar: 'القرفصاء مع احتضان كيس الرمل' },
  phases: ['lower', 'stand'],
  tempo: { out: 1.6, hold: 0.25, back: 1.3, rest: 0.4 },
  path: false,
  view: 62,
  bounds: [[-1.3, 0, -0.65], [0.65, 1.75, 0.6]],
  muscles: { quads: 1, glutes: 1, mid_back: 0.7, abs: 0.7, biceps: 0.4 },
  pose: (k) => ({
    hips: hips(k),
    pelvis: { pitch: pitch(k) },
    head: { pitch: lerpN(0, -18, k) },
    legs: { ...feetOn(0.21, 0, 20), knee: [0.45, 0, 1] },
    arms: { hand: onTrunk(hips(k), pitch(k), 0.21, 0.415, 0.085), axis: [1, 0, 0], palm: [0, 0.5, -0.85], elbow: [1, -0.5, 0.1] },
  }),
  expect: [
    { joint: 'knee', start: [0, 20], end: [100, 135] },
    { joint: 'hip', start: [0, 20], end: [95, 130] },
    { joint: 'elbow', start: [45, 90], end: [45, 90] },
  ],
  Machine,
})]
