import { breath, Floor, palmOn, shouldersOver, STRADDLE, trunkFrom } from '../body'
import { defineMove } from '../demo'

// The whole body level over the hands: arms locked, shoulders far in front, hips straight and level
// with the shoulders, legs straight, toes pointed, and wide apart to bring their weight closer.
const HAND = palmOn(0.22, 0, { turnOut: 40, elbow: [0.4, 0, -1] })
const ROUND = { up: -0.015, back: -0.03 }

export const demo = defineMove('straddle_planche', {
  phases: ['hold'],
  cycle: 5,
  view: 50,
  elevation: 18,
  bounds: [[-0.8, 0, -1.15], [0.8, 0.85, 0.85]],
  muscles: { front_delts: 1, chest: 0.8, abs: 0.8, triceps: 0.55, biceps: 0.55, forearms: 0.55, lats: 0.4, glutes: 0.55, lower_back: 0.45, abductors: 0.35 },
  pose: (_, t) => ({
    ...trunkFrom(shouldersOver(HAND, 40.5 + 0.25 * breath(t)), 87 + 0.4 * breath(t), { spine: 6, girdle: ROUND, head: -24 }),
    legs: { ...STRADDLE, flex: 3, ankle: 55 },
    arms: HAND,
  }),
  expect: [
    { joint: 'elbow', start: [0, 14], end: [0, 14] },
    { joint: 'trunk', start: [82, 100], end: [82, 100] },
    // hip measures the whole angle of the thigh, here nearly all of it sideways
    { joint: 'hip', start: [36, 56], end: [36, 56] },
    { joint: 'hip_out', start: [36, 56], end: [36, 56] },
    { joint: 'knee', start: [0, 12], end: [0, 12] },
    { joint: 'blades_back', start: [-4, -2], end: [-4, -2] },
  ],
  Machine: () => <Floor z={-0.15} long={1.7} />,
})
