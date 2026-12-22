import { Ball, Mat } from '../kit'
import { CONTACT, defineDemo, type V3 } from '../demo'
import { add, addScaled, DEG } from '../../three/vec'
import { At, onTrunk, trunkDirs } from '../shared/weights'

// Russian twist: sitting, leaning back with a long spine, heels light on the floor. The ball
// travels from one side to the other because the ribcage turns, not just the arms.
const HIPS: V3 = [0, CONTACT.hipToSeat + 0.025, -0.1]
const PITCH = -38
const twist = (t: number): number => 40 * Math.cos(2 * Math.PI * t)
const R = 0.135

/** Directions of the turned chest: forward and to its left. */
function chest(t: number): { front: V3; side: V3 } {
  const a = twist(t) * DEG
  const { front } = trunkDirs(PITCH)
  return { front: addScaled([Math.sin(a), 0, 0], front, Math.cos(a)), side: addScaled([Math.cos(a), 0, 0], front, -Math.sin(a)) }
}
const ball = (t: number): V3 => addScaled(onTrunk(HIPS, PITCH, 0.27), chest(t).front, 0.39)
const hand = (s: number, t: number): V3 => addScaled(ball(t), chest(t).side, s * (R + 0.012))

function Machine() {
  return (
    <>
      <Mat at={[0, 0.12]} size={[0.75, 1.3]} />
      <At at={(_, t) => ball(t)}><Ball r={R} finish="red" seams /></At>
      {/* two spare sizes */}
      <group position={[-0.85, 0.12, -0.2]}><Ball r={0.12} seams /></group>
      <group position={[-0.95, 0.15, 0.2]}><Ball r={0.15} seams /></group>
    </>
  )
}

export const demos = [defineDemo({
  id: 'russian_twist',
  name: { en: 'Russian twist with a medicine ball', de: 'Russian Twist mit Medizinball', fr: 'Russian twist avec médecine-ball', ar: 'اللف الروسي بالكرة الطبية' },
  phases: ['twist'],
  cycle: 3,
  view: 20,
  elevation: 17,
  bounds: [[-1.15, 0, -0.65], [0.65, 1.0, 0.8]],
  muscles: { abs: 1, hip_flexors: 0.4, front_delts: 0.3 },
  pose: (_, t) => {
    const { side } = chest(t)
    const arm = (s: 1 | -1) => ({
      hand: hand(s, t), axis: chest(t).front, palm: add([0, 0, 0], [-s * side[0], -s * side[1], -s * side[2]]),
      elbow: [s * side[0] * 0.9, -0.7 + s * side[1], s * side[2] * 0.9] as V3,
    })
    return {
      hips: HIPS,
      pelvis: { pitch: PITCH },
      spine: { yaw: twist(t), pitch: 4 },
      head: { yaw: twist(t) * 0.4, pitch: 20 },
      legs: { foot: [0.11, 0, 0.52], at: 'heel', up: [0, 0.94, -0.34], forward: [0, 0.34, 0.94], knee: [0.1, 1, 0.2] },
      arms: { left: arm(1), right: arm(-1) },
    }
  },
  expect: [
    { joint: 'twist', start: [25, 55], end: [-55, -25] },
    { joint: 'knee', start: [55, 100], end: [55, 100] },
    { joint: 'trunk', start: [-50, -25], end: [-50, -25] },
  ],
  Machine,
})]
