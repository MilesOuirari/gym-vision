import { demos } from '../../machines/demos/dip_bars'
import { breath, shouldersFrom, STRAIGHT, trunkFrom } from '../body'
import { defineMove } from '../demo'
import { onBars, PRESSED } from '../shared_support'

// Straight arms beside the hips, shoulders pushed down away from the ears, chest up, legs together.
const HAND = onBars(0.275, 1.16, 0.0255)

export const demo = defineMove('support_hold', {
  phases: ['hold'],
  cycle: 5,
  view: 48,
  bounds: [[-0.55, 0, -0.55], [0.55, 2.2, 0.55]],
  muscles: { triceps: 1, front_delts: 0.75, chest: 0.7, abs: 0.4, lats: 0.4, forearms: 0.35 },
  pose: (_, t) => ({
    ...trunkFrom(shouldersFrom(HAND.hand, 4), 4 + 0.3 * breath(t), { girdle: { ...PRESSED, back: 0.005 + 0.002 * breath(t) } }),
    legs: { ...STRAIGHT, flex: 5, ankle: 40 },
    arms: HAND,
  }),
  expect: [
    { joint: 'elbow', start: [0, 14], end: [0, 14] },
    { joint: 'shoulder', start: [0, 18], end: [0, 18] },
    { joint: 'trunk', start: [-4, 12], end: [-4, 12] },
    { joint: 'knee', start: [0, 12], end: [0, 12] },
    { joint: 'blades_up', start: [-3, -2], end: [-3, -2] },
  ],
  Machine: demos[0].Machine,
})
