import { Ball, Mat } from '../kit'
import { defineDemo, lerpN, type V3 } from '../demo'
import { DEG } from '../../three/vec'
import { At, onTrunk } from '../shared/weights'
import { feetOn } from '../shared/body'

// From a squat with the ball on the floor, up to full stretch overhead, then thrown straight
// down just in front of the feet, following it with hips and knees.
const R = 0.14
const pitch = (k: number): number => lerpN(48, 2, k)
const hips = (k: number): V3 => [0, lerpN(0.453, 0.935, k), lerpN(-0.215, 0.012, k)]
const shoulder = (k: number): V3 => onTrunk(hips(k), pitch(k), 0.458, 0.025)
/** Arms measured from straight down, swinging forward and up. */
const reachAt = (k: number): { a: number; l: number } => ({ a: lerpN(27, 172, k) * DEG, l: lerpN(0.6, 0.6, k) })
const ball = (k: number): V3 => {
  const s = shoulder(k)
  const { a, l } = reachAt(k)
  return [0, Math.max(R + 0.01, s[1] - l * Math.cos(a)), s[2] + l * Math.sin(a)]
}

/** A dead, textured shell: ribs round it instead of a shine. */
function Slam() {
  return (
    <group>
      <Ball r={R} />
      {[-0.07, 0, 0.07].map((y) => (
        <mesh key={y} position={[0, y, 0]} rotation={[Math.PI / 2, 0, 0]} userData={{ solid: 'ignore' }}>
          <torusGeometry args={[Math.sqrt(R * R - y * y), 0.006, 8, 48]} />
          <meshStandardMaterial color="#151a1d" roughness={1} />
        </mesh>
      ))}
      <mesh userData={{ solid: 'ignore' }} rotation={[0, Math.PI / 2, 0]}>
        <torusGeometry args={[R, 0.008, 8, 60]} />
        <meshStandardMaterial color="#b04a54" roughness={0.8} />
      </mesh>
    </group>
  )
}

function Machine() {
  return (
    <>
      <Mat at={[0, 0.1]} size={[1.4, 1.5]} />
      <At at={ball}><Slam /></At>
    </>
  )
}

export const demos = [defineDemo({
  id: 'ball_slam',
  name: { en: 'Overhead ball slam', de: 'Überkopf-Ballwurf auf den Boden', fr: 'Slam au-dessus de la tête', ar: 'ضرب الكرة من فوق الرأس' },
  phases: ['lift', 'slam'],
  tempo: { out: 1.2, hold: 0.25, back: 0.75, rest: 0.45 },
  path: false,
  view: 68,
  bounds: [[-0.7, 0, -0.65], [0.7, 2.2, 0.85]],
  muscles: { abs: 1, lats: 0.9, front_delts: 0.7, glutes: 0.6, quads: 0.5 },
  pose: (k) => ({
    hips: hips(k),
    pelvis: { pitch: pitch(k) },
    head: { pitch: lerpN(-25, -6, k) },
    legs: { ...feetOn(0.21, 0.0, 16), knee: [0.3, 0, 1] },
    arms: { hand: [R + 0.01, ball(k)[1], ball(k)[2]], axis: [0, Math.sin(reachAt(k).a), Math.cos(reachAt(k).a)], palm: [-1, 0, 0], elbow: [1, -0.1, -0.35] },
  }),
  expect: [
    { joint: 'knee', start: [100, 140], end: [0, 20] },
    { joint: 'hip', start: [95, 135], end: [0, 15] },
    { joint: 'shoulder', start: [55, 100], end: [155, 180] },
  ],
  Machine,
})]
