import type { ArmFree, DemoPose, V3 } from '../../machines/demo'
import { Floor, hipsUnder, mirrorLeg } from '../body'
import { defineMove } from '../demo'
import { curve, handsTo, type HandWay, heelFor, mixed, PALM_AHEAD, palmDownAt, PLANK_SHOULDER, plankOn, sole } from '../shared_cardio'

// The quiet burpee: hands down, step back into the plank one foot at a time, step in again, stand
// up tall and reach overhead. One foot always stands, nothing jumps.
const T = 4
const SHOULDER_Z = 0.45
const PALM: V3 = [0.26, 0.012, SHOULDER_Z + PALM_AHEAD - 0.01]
const plank = plankOn([0, PLANK_SHOULDER, SHOULDER_Z], { sag: 3, bend: 7 })
const IN = 0.03
const BACK = plank.ball

const shoulderY = curve(T, [[0.05, 1.385], [0.62, 0.585], [1.12, 0.588], [1.52, PLANK_SHOULDER], [2.2, PLANK_SHOULDER], [2.6, 0.588], [2.93, 0.58], [3.02, 0.58], [3.48, 1.394], [3.64, 1.394]])
const shoulderZ = curve(T, [[0.05, -0.03], [0.62, 0.41], [1.12, 0.43], [1.52, SHOULDER_Z], [2.2, SHOULDER_Z], [2.6, 0.43], [3, 0.41], [3.46, -0.045], [3.6, -0.045]])
const pitch = curve(T, [[0.05, 4], [0.62, 66], [0.86, 80], [1.1, 75.5], [1.3, 77], [1.52, plank.pitch], [2.32, plank.pitch], [2.56, 76], [2.76, 80], [3, 67], [3.48, 0], [3.64, 0]])
const spine = curve(T, [[0, 0], [0.65, 8], [1.5, 0], [2.25, 0], [2.92, 8], [3.42, -3], [3.6, -3]])
/** One foot that goes back between `a` and `b` and comes in between `c` and `d` seconds. */
const steps = (a: number, b: number, c: number, d: number) => {
  const y = curve(T, [[a, 0], [(a + b) / 2, 0.075], [b, 0], [c, 0], [(c + d) / 2, 0.085], [d, 0]])
  const z = curve(T, [[a, IN], [b, BACK], [c, BACK], [d, IN]])
  const heel = curve(T, [[0, 0], [0.3, 0], [a, 26], [(a + b) / 2, 58], [b, 64], [b + 0.12, 66], [c, 66], [c + 0.08, 69], [(c + d) / 2, 50], [d, 26], [3.12, 4], [3.4, 0]])
  return (s: number, hips: V3) => sole(0.12, y(s), z(s), heelFor(hips, z(s), y(s), heel(s)), { out: 8, knee: [0.26, -0.6, 1] })
}
const left = steps(0.74, 1.1, 2.2, 2.54), right = steps(1.16, 1.5, 2.6, 2.94)
const on = curve(T, [[0, 0], [0.3, 0], [0.66, 1], [2.93, 1], [3.28, 0]])
const raise = curve(T, [[0.12, 34], [0.44, 62], [0.62, 76], [2.92, 74], [3.08, 76], [3.55, 170], [3.64, 170]])
const palmDown = curve(T, [[0.05, 0], [0.42, 1], [3.12, 1], [3.4, 0]])

function pose(_: number, t: number): DemoPose {
  const s = t * T
  const trunk: DemoPose = {
    hips: hipsUnder([0, shoulderY(s), shoulderZ(s)], pitch(s), spine(s)),
    pelvis: { pitch: pitch(s) }, spine: { pitch: spine(s) },
    head: { pitch: -0.24 * pitch(s) + 2 },
  }
  const way = (sx: 1 | -1): HandWay => {
    const free: ArmFree & { palm: V3 } = { flex: raise(s), abduct: 8, bend: 13, palm: mixed([-sx, 0, -0.2], palmDownAt(raise(s) - pitch(s), sx), palmDown(s)) }
    return { free, plant: { at: [sx * PALM[0], PALM[1], PALM[2]], fingers: [0.08 * sx, 0, 1], elbow: [0.5 * sx, 0.15, -1] }, on: on(s) }
  }
  return { ...trunk, arms: handsTo(trunk, way(1), way(-1)), legs: { left: left(s, trunk.hips), right: mirrorLeg(right(s, trunk.hips)) } }
}

export const demo = defineMove('step_back_burpee', {
  phases: ['step'],
  cycle: T,
  view: 66,
  elevation: 11,
  bounds: [[-0.5, 0, -1.1], [0.5, 2.12, 0.85]],
  muscles: { quads: 0.9, chest: 0.7, abs: 0.8, front_delts: 0.6, glutes: 0.55, triceps: 0.4, hip_flexors: 0.4 },
  pose,
  // standing at the start, in the plank half way
  expect: [
    { joint: 'knee', start: [0, 30], end: [0, 15] },
    { joint: 'trunk', start: [-2, 14], end: [62, 85] },
    { joint: 'hip', start: [0, 28], end: [-8, 15] },
    { joint: 'elbow', start: [5, 35], end: [0, 25] },
  ],
  path: false,
  Machine: () => <Floor z={-0.15} long={2} wide={0.9} />,
})
