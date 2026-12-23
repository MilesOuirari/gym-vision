import { armAlong, bounce, curve, sole } from '../shared_cardio'
import type { DemoPose } from '../../machines/demo'
import { DEG } from '../../three/vec'
import { Floor, mirrorLeg } from '../body'
import { defineMove } from '../demo'

// From one leg sideways onto the other, like a speed skater: push off, fly, land softly on the ball
// of the foot and sink into ankle, knee and hip with the knee over the toes. The free leg passes
// behind and the opposite arm swings across. t = 0 is the deepest point on the left leg.
const CYCLE = 1.6
const HALF = CYCLE / 2
const AIR = 0.24
const STAND = HALF - AIR
const FOOT_X = 0.47
/** Sideways: even speed in the air, turned round smoothly by the standing leg. */
const FLY = 0.13 // hips this far from the middle when landing and leaving
const v = (2 * FLY) / AIR
const across = (s: number): number => { // s seconds after the left foot lands
  const at = s % CYCLE, one = at % HALF, sign = at < HALF ? 1 : -1
  return sign * (one < STAND ? FLY + (v * STAND * Math.sin((Math.PI * one) / STAND)) / Math.PI : FLY - v * (one - STAND))
}
const OFF = STAND / 2, ON = CYCLE - STAND / 2
/** The left foot: stands, then passes behind the right leg and comes back out. */
const x = curve(CYCLE, [[-OFF, FOOT_X], [OFF, FOOT_X], [HALF, -0.2], [HALF + 0.12, -0.17]])
const y = curve(CYCLE, [[-OFF, 0, -0.9, 0], [OFF, 0, 0, 0.9], [OFF + 0.16, 0.17], [HALF, 0.05], [HALF + 0.13, 0.055], [ON - 0.12, 0.11]])
const z = curve(CYCLE, [[-OFF, 0.06], [OFF, 0.06], [HALF, -0.44], [HALF + 0.1, -0.43]])
const heel = curve(CYCLE, [[-OFF, 24, -120], [-OFF + 0.13, 0], [OFF - 0.17, 0], [OFF, 42, 200], [OFF + 0.12, 55], [HALF, 62], [HALF + 0.15, 58]])
const foot = (s: number) => sole(x(s), y(s), z(s), heel(s), { out: 6, knee: [0.1, 0.1, 1] })

const pitch = curve(HALF, [[0, 38], [HALF / 2, 22]])
/** The arm of the free leg comes across in front, the other goes back: −1 back … 1 across. */
const swing = curve(CYCLE, [[0.03, -1], [HALF + 0.03, 1]])

function pose(_: number, t: number): DemoPose {
  const s = t * CYCLE
  const w = swing(s)
  const trunk: DemoPose = {
    hips: [across(s + OFF), 0.86 + bounce((s + OFF) % HALF, STAND, AIR), -0.03 - 0.1 * (0.5 + 0.5 * Math.cos((2 * Math.PI * s) / HALF))],
    pelvis: { pitch: pitch(s), yaw: -8 * w, roll: 3 * w },
    spine: { yaw: -14 * w, pitch: 6, roll: 3 * w },
    head: { pitch: -0.55 * pitch(s), yaw: 12 * w },
  }
  // the left arm; the right one does the same half a cycle later
  const arm = (side: 'left' | 'right', a: number) => {
    const sx = side === 'left' ? 1 : -1
    const g = (4 + 42 * a) * DEG
    const wide = 0.1 + 0.28 * (0.5 - 0.5 * a) - 0.3 * (0.5 + 0.5 * a)
    return armAlong(trunk, side, [sx * wide, -Math.cos(g), Math.sin(g)], 34 + 12 * a, [-sx * (0.35 + 0.35 * a), 0.2, 1], { palm: [-sx, 0, 0.1], axis: [0, 1, 0.2] })
  }
  return { ...trunk, legs: { left: foot(s), right: mirrorLeg(foot(s + HALF)) }, arms: { left: arm('left', w), right: arm('right', -w) } }
}

export const demo = defineMove('skater_hop', {
  phases: ['jump'],
  cycle: CYCLE,
  view: 24,
  bounds: [[-0.85, 0, -0.65], [0.85, 1.75, 0.75]],
  muscles: { glutes: 1, abductors: 0.85, quads: 0.9, calves: 0.6, hamstrings: 0.45, adductors: 0.4, obliques: 0.3 },
  pose,
  expect: [
    { joint: 'knee', side: 'left', start: [65, 105], end: [65, 110] },
    { joint: 'hip', side: 'left', start: [70, 112], end: [-5, 35] },
    { joint: 'hip', side: 'right', start: [-5, 35], end: [70, 112] },
    { joint: 'trunk', start: [28, 50], end: [28, 50] },
  ],
  path: false,
  Machine: () => <Floor long={1.3} wide={1.7} />,
})
