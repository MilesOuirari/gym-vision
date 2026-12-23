import { BODY } from '../../machines/demo'
import { flight, Floor, hipsUnder, palmOn } from '../body'
import { defineMove } from '../demo'
import { PALM_AHEAD, PLANK_SHOULDER, plankOn, smooth, sole } from '../shared_cardio'

// Jumping jack of the legs in a plank: only the feet hop, wide and back together, landing softly
// on the toes. The hands stay, the trunk stays firm and nearly level.
const SHOULDER_Z = 0.5
const body = plankOn([0, PLANK_SHOULDER, SHOULDER_Z], { sag: 3, bend: 7 })
const LEG = body.hips[2] - body.ball
const NARROW = 0.09
const WIDE = 0.4
/** 0 together … 1 wide, changing only in the air. */
const open = (t: number): number => (t < 0.5 ? smooth((t - 0.13) / 0.22) : 1 - smooth((t - 0.63) / 0.22))
/** The knees give a little after each landing. */
const give = (t: number): number => { const u = ((t + 0.15) % 0.5) / 0.28; return u < 1 ? Math.sin(Math.PI * u) ** 2 : 0 }

export const demo = defineMove('plank_jack', {
  phases: ['jump'],
  cycle: 1.1,
  view: 122,
  elevation: 20,
  bounds: [[-0.55, 0, -1.1], [0.55, 0.85, 0.85]],
  muscles: { abs: 1, abductors: 0.8, front_delts: 0.75, adductors: 0.5, obliques: 0.45, triceps: 0.4, calves: 0.4, chest: 0.3 },
  pose: (_, t) => {
    const o = open(t)
    const air = flight(t, 0.12, 0.36) + flight(t, 0.62, 0.86)
    const x = NARROW + (WIDE - NARROW) * o
    const side = x - BODY.hipHalf
    // the trunk turns a little about the shoulders, which stay where they are
    const pitch = body.pitch + 1.8 * air - 1.6 * give(t)
    const hips = hipsUnder([0, PLANK_SHOULDER, SHOULDER_Z], pitch)
    return {
      hips,
      pelvis: { pitch },
      head: { pitch: -14 },
      legs: sole(x, 0.045 * air, hips[2] - Math.sqrt(LEG * LEG - side * side) + 0.008, 66 - 8 * air, { out: 6 + 6 * o, knee: [0.1 + 0.3 * o, -1, 0.15] }),
      arms: palmOn(0.25, SHOULDER_Z + PALM_AHEAD - 0.01, { turnOut: 4 }),
    }
  },
  expect: [
    { joint: 'hip_out', start: [-10, 8], end: [14, 32] },
    { joint: 'trunk', start: [62, 85], end: [62, 85] },
    { joint: 'knee', start: [0, 25], end: [0, 25] },
    { joint: 'elbow', start: [0, 25], end: [0, 25] },
  ],
  path: false,
  Machine: () => <Floor z={-0.15} long={2} wide={1.1} />,
})
