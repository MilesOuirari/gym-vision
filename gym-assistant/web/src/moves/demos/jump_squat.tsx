import { lerpN, STANDING_HIP, type DemoPose } from '../../machines/demo'
import { DEG } from '../../three/vec'
import { flight, Floor } from '../body'
import { defineMove } from '../demo'
import { thumb } from '../shared_legs'

// Dip with the arms swinging back, drive up through the whole foot onto the toes and leave the
// floor, land on the balls of the feet, roll to the heels and soak it up with bent knees.
const TEMPO = { out: 1, hold: 0.1, back: 1.48, rest: 0.4 }
const TOTAL = TEMPO.out + TEMPO.hold + TEMPO.back + TEMPO.rest
const DRIVE = 0.44, AIR = 0.4, CATCH = 0.27, RISE = TEMPO.back - DRIVE - AIR - CATCH
const HEIGHT = 0.19
const SWING = 0.74, PEAK = 90

/** hips above flat feet, hips z, lean, heel, arm flex, height off the floor */
type State = [number, number, number, number, number, number]
const STAND: State = [STANDING_HIP - 0.006, -0.02, 2, 0, 8, 0]
const DIP: State = [0.55, -0.2, 37, 0, -22, 0]
const OFF: State = [STANDING_HIP - 0.006, 0.03, 5, 42, 70, 0]
const TOUCH: State = [STANDING_HIP - 0.02, 0.0, 6, 34, 68, 0]
const SOFT: State = [0.69, -0.13, 27, 0, 50, 0]

/** From a to b with the given shares of the way reached: slope at the start and the end. */
const curve = (u: number, m0: number, m1: number): number => u * u * (3 - 2 * u) + m0 * u * (1 - u) ** 2 - m1 * u * u * (1 - u)
const blend = (a: State, b: State, v: number): State => a.map((x, i) => lerpN(x, b[i], v)) as State

function state(k: number, t: number): State {
  let s = t * TOTAL - TEMPO.out - TEMPO.hold
  if (s <= 0 || s >= TEMPO.back) return blend(STAND, DIP, k)
  if (s < DRIVE) {
    const u = s / DRIVE
    const out = blend(DIP, OFF, curve(u, 0, 1.6))
    out[3] = OFF[3] * Math.max(0, (u - 0.55) / 0.45) ** 2 // the heels leave last
    return out
  }
  s -= DRIVE
  if (s < AIR) {
    const u = s / AIR
    const out = blend(OFF, TOUCH, curve(u, 0, 0))
    out[5] = HEIGHT * flight(s, 0, AIR)
    out[3] += 8 * Math.sin(Math.PI * u)
    return out
  }
  s -= AIR
  if (s < CATCH) {
    const u = s / CATCH
    const out = blend(TOUCH, SOFT, curve(u, 1.6, 0))
    out[3] = TOUCH[3] * Math.max(0, 1 - u / 0.45) ** 2
    return out
  }
  return blend(SOFT, STAND, curve((s - CATCH) / RISE, 0, 0))
}

/** The arms swing through in one movement that runs on into the flight, then settle forward for the landing. */
function swing(t: number, own: number): number {
  const s = t * TOTAL - TEMPO.out - TEMPO.hold
  if (s <= 0 || s >= DRIVE + AIR) return own
  return s < SWING ? lerpN(DIP[4], PEAK, curve(s / SWING, 0, 0)) : lerpN(PEAK, TOUCH[4], curve((s - SWING) / (DRIVE + AIR - SWING), 0, 0))
}

function pose(k: number, t: number): DemoPose {
  const [y, z, lean, heel, held, high] = state(k, t)
  const arm = swing(t, held)
  const a = heel * DEG
  const rise = 0.02 + 0.052 * Math.cos(a) + 0.138 * Math.sin(a) - 0.072
  return {
    hips: [0, y + rise + high, z],
    pelvis: { pitch: lean },
    head: { pitch: -lean * 0.55 },
    legs: { foot: [0.15, high, 0.09], at: 'ball', forward: [Math.sin(14 * DEG), 0, Math.cos(14 * DEG)], heel, knee: [0.36, 0.2, 1] },
    arms: { flex: arm, abduct: 8, bend: 14, axis: thumb(arm + 14 - lean), palm: [-1, 0, 0] },
  }
}

export const demo = defineMove('jump_squat', {
  phases: ['lower', 'jump'],
  tempo: TEMPO,
  view: 64,
  bounds: [[-0.55, 0, -0.65], [0.55, 2.2, 0.75]],
  muscles: { quads: 1, glutes: 0.9, calves: 0.8, hamstrings: 0.45, adductors: 0.4, lower_back: 0.3, abs: 0.3 },
  pose,
  expect: [
    { joint: 'knee', start: [0, 18], end: [85, 120] },
    { joint: 'hip', start: [0, 18], end: [85, 125] },
    { joint: 'trunk', start: [-4, 10], end: [28, 50] },
  ],
  path: false,
  Machine: () => <Floor z={0} long={1.2} wide={0.9} />,
})
