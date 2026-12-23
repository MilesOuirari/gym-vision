import type { ArmFree, DemoPose, V3 } from '../../machines/demo'
import { Floor, hipsUnder } from '../body'
import { defineMove } from '../demo'
import { curve, GRAVITY, handsTo, type HandWay, heelFor, mixed, PALM_AHEAD, palmDownAt, PLANK_SHOULDER, plankOn, sole } from '../shared_cardio'

// Down with the hands beside the feet, hop back into a firm plank, hop in, and jump up with the
// arms overhead. The hands do not move while they carry; the landing is caught by ankle, knee and
// hip and runs straight into standing.
const T = 3.2
const SHOULDER_Z = 0.45
const PALM: V3 = [0.26, 0.012, SHOULDER_Z + PALM_AHEAD - 0.01]
const plank = plankOn([0, PLANK_SHOULDER, SHOULDER_Z], { sag: 3, bend: 7 })
const IN = 0.03 // where the balls of the feet stand
const BACK = plank.ball
/** Leaving the floor and landing, and how fast. */
const UP = 2.46, DOWN = 2.82
const V = (GRAVITY * (DOWN - UP)) / 2
const TOP = 1.465

const shoulderY = curve(T, [[0, 1.385], [0.5, 0.585], [0.62, 0.58], [0.9, 0.6], [1.02, PLANK_SHOULDER - 0.008], [1.2, PLANK_SHOULDER], [1.7, PLANK_SHOULDER], [2, 0.578], [2.06, 0.578], [UP, TOP, V], [DOWN, TOP, -V], [2.99, 1.25]])
const shoulderZ = curve(T, [[0, -0.03], [0.5, 0.41], [0.64, 0.42], [0.9, SHOULDER_Z - 0.03], [1.14, SHOULDER_Z], [1.68, SHOULDER_Z], [2.04, 0.41], [UP, 0], [DOWN, 0.0], [3, 0.05]])
const pitch = curve(T, [[0, 5], [0.5, 66], [0.62, 72], [0.78, 83], [0.92, plank.pitch - 1], [1.1, plank.pitch], [1.72, plank.pitch], [1.86, 83], [2.05, 67], [UP, 4], [2.64, 0], [DOWN, 5], [3, 20]])
const spine = curve(T, [[0, 0], [0.55, 9], [0.95, 0], [1.68, 0], [2.02, 9], [UP, 0], [2.64, -4], [DOWN, 0]])
const footY = curve(T, [[0, 0], [0.62, 0], [0.76, 0.07], [0.9, 0], [1.67, 0], [1.84, 0.09], [2, 0], [UP, 0, 0, V], [DOWN, 0, -V, 0]])
const footZ = curve(T, [[0, IN], [0.62, IN], [0.9, BACK], [1.67, BACK], [2, IN]])
const heel = curve(T, [[0, 0], [0.3, 0], [0.5, 20], [0.62, 36], [0.78, 62], [0.9, 66], [1.66, 66], [1.74, 69], [1.88, 50], [2, 34], [2.22, 4], [2.34, 10], [UP, 50, 220], [2.62, 56], [DOWN, 34, -220], [2.93, 0]])
const on = curve(T, [[0, 0], [0.22, 0], [0.53, 1], [1.97, 1], [2.3, 0]])
const raise = curve(T, [[0.05, 34], [0.34, 62], [0.5, 76], [1.96, 74], [2.12, 76], [UP, 150], [2.64, 170], [DOWN, 142], [3.05, 58]])
const bend = curve(T, [[0, 26], [0.5, 12], [2.04, 12], [UP, 24], [2.64, 10], [DOWN, 24], [3.02, 34]])
/** Palms in when standing and overhead, turned to the floor on the way there. */
const palmDown = curve(T, [[0, 0], [0.3, 1], [2.24, 1], [UP, 0]])

function pose(_: number, t: number): DemoPose {
  const s = t * T
  const trunk: DemoPose = {
    hips: hipsUnder([0, shoulderY(s), shoulderZ(s)], pitch(s), spine(s)),
    pelvis: { pitch: pitch(s) }, spine: { pitch: spine(s) },
    head: { pitch: -0.24 * pitch(s) + 2 },
  }
  const way = (sx: 1 | -1): HandWay => {
    const free: ArmFree & { palm: V3 } = { flex: raise(s), abduct: 8, rotate: 0, bend: bend(s), palm: mixed([-sx, 0, -0.2], palmDownAt(raise(s) - pitch(s), sx), palmDown(s)) }
    return { free, plant: { at: [sx * PALM[0], PALM[1], PALM[2]], fingers: [0.08 * sx, 0, 1], elbow: [0.5 * sx, 0.15, -1] }, on: on(s) }
  }
  return { ...trunk, arms: handsTo(trunk, way(1), way(-1)), legs: sole(0.12, footY(s), footZ(s), heelFor(trunk.hips, footZ(s), footY(s), heel(s)), { out: 8, knee: [0.26, -0.6, 1] }) }
}

export const demo = defineMove('burpee', {
  phases: ['jump'],
  cycle: T,
  view: 66,
  elevation: 11,
  bounds: [[-0.5, 0, -1.1], [0.5, 2.3, 0.85]],
  muscles: { quads: 1, chest: 0.7, abs: 0.8, glutes: 0.6, front_delts: 0.6, calves: 0.6, triceps: 0.45, hamstrings: 0.35 },
  pose,
  // standing tall at the start, in the plank half way
  expect: [
    { joint: 'knee', start: [0, 35], end: [0, 15] },
    { joint: 'trunk', start: [-2, 14], end: [62, 85] },
    { joint: 'hip', start: [0, 30], end: [-8, 15] },
    { joint: 'elbow', start: [5, 40], end: [0, 25] },
  ],
  path: false,
  Machine: () => <Floor z={-0.15} long={2} wide={0.9} />,
})
