import { breath, Floor, palmOn, shouldersOver, STRAIGHT, trunkFrom, Wall } from '../body'
import { defineMove } from '../demo'

// Chest to the wall: hands close to it, only the toes touch. Arms locked, shoulders pushed up to
// the ears, ribs in; wrists, shoulders, hips and ankles on one line that leans a little to the wall.
const HAND = palmOn(0.23, 0, { turnOut: 4, elbow: [0.5, 0, -1] })
const LEAN = 5
const WALL = -0.325

export const demo = defineMove('wall_handstand', {
  phases: ['hold'],
  cycle: 5,
  view: 78,
  elevation: 5,
  bounds: [[-0.6, 0, WALL - 0.08], [0.6, 2.2, 0.45]],
  muscles: { front_delts: 1, upper_traps: 0.85, triceps: 0.7, abs: 0.55, forearms: 0.45, glutes: 0.4, side_delts: 0.4 },
  pose: (_, t) => ({
    ...trunkFrom(shouldersOver(HAND, -LEAN), 180 - LEAN, { girdle: { up: 0.045 + 0.003 * breath(t) }, head: -14 }),
    legs: { ...STRAIGHT, flex: 1 },
    arms: HAND,
  }),
  expect: [
    { joint: 'elbow', start: [0, 14], end: [0, 14] },
    { joint: 'trunk', start: [165, 180], end: [165, 180] },
    { joint: 'shoulder', start: [165, 180], end: [165, 180] },
    { joint: 'hip', start: [-6, 8], end: [-6, 8] },
    { joint: 'knee', start: [0, 12], end: [0, 12] },
    { joint: 'blades_up', start: [3, 7], end: [3, 7] },
  ],
  Machine: () => <><Floor z={0.35} long={1.4} /><Wall z={WALL} width={1.1} height={2.3} /></>,
})
