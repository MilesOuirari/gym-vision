import { breath, Floor, palmOn, shouldersOver, STRAIGHT, trunkFrom } from '../body'
import { defineMove } from '../demo'

// One straight line from the hands to the pointed toes, stacked over the middle of the palms. Arms
// locked, shoulders pushed up to the ears, eyes on the floor between the hands.
const HAND = palmOn(0.23, 0, { turnOut: 4, elbow: [0.5, 0, -1] })
const LEAN = 3.4

export const demo = defineMove('handstand', {
  phases: ['hold'],
  cycle: 5,
  view: 66,
  elevation: 5,
  bounds: [[-0.45, 0, -0.45], [0.45, 2.2, 0.45]],
  muscles: { front_delts: 1, upper_traps: 0.85, forearms: 0.75, triceps: 0.55, abs: 0.55, glutes: 0.4, side_delts: 0.4 },
  pose: (_, t) => {
    const lean = LEAN + 0.25 * breath(t)
    return {
      ...trunkFrom(shouldersOver(HAND, lean), 180 + lean, { girdle: { up: 0.05 }, head: -20 }),
      legs: { ...STRAIGHT, flex: 0, ankle: 55 },
      arms: HAND,
    }
  },
  expect: [
    { joint: 'elbow', start: [0, 14], end: [0, 14] },
    { joint: 'shoulder', start: [168, 180], end: [168, 180] },
    { joint: 'hip', start: [-6, 6], end: [-6, 6] },
    { joint: 'knee', start: [0, 10], end: [0, 10] },
    { joint: 'blades_up', start: [3, 7], end: [3, 7] },
  ],
  Machine: () => <Floor long={1.3} wide={0.9} />,
})
