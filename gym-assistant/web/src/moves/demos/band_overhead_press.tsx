import { lerpN, STANDING_HIP, type V3 } from '../../machines/demo'
import { Ribbon } from '../../machines/shared/functional'
import { feetOn } from '../../machines/shared/body'
import { defineMove } from '../demo'

// Standing on the middle of the band, ribs down, seat tight. From the shoulders the hands go
// straight up until the arms are long beside the ears; the head moves out of the way, not the back.
const hand = (k: number): V3 => [lerpN(0.39, 0.22, k), lerpN(1.53, 2.065, k), lerpN(0.12, 0.0, k)]
const side = (s: number, k: number): V3[] => {
  const [x, y, z] = hand(k)
  // behind the wrist and past the back of the shoulder, then straight to the feet
  return [[s * x, y - 0.005, z - 0.02], [s * lerpN(0.37, 0.27, k), lerpN(1.3, 1.42, k), lerpN(0.0, -0.09, k)], [s * lerpN(0.27, 0.23, k), 0.72, -0.045], [s * 0.19, 0.03, -0.01]]
}
const band = (k: number): V3[] => [...side(1, k), [0.14, 0.008, 0.01], [-0.14, 0.008, 0.01], ...side(-1, k).reverse()]

export const demo = defineMove('band_overhead_press', {
  phases: ['press', 'lower'],
  tempo: { out: 1.3, hold: 0.35, back: 1.7, rest: 0.35 },
  path: false,
  view: 32,
  elevation: 8,
  bounds: [[-0.55, 0, -0.35], [0.55, 2.18, 0.4]],
  muscles: { front_delts: 1, triceps: 0.8, side_delts: 0.55, upper_traps: 0.45, abs: 0.3, glutes: 0.25 },
  pose: (k) => ({
    hips: [0, STANDING_HIP - 0.012, 0],
    head: { pitch: -5 * Math.sin(Math.PI * k) },
    girdle: { up: lerpN(0, 0.035, k), back: 0.01 },
    legs: feetOn(0.15, 0, 10),
    arms: { hand: hand(k), axis: [1, 0, 0], palm: [0, 0, 1], elbow: [lerpN(0.6, 1, k), -1, lerpN(0.25, 0.2, k)], curl: 'fist' },
  }),
  expect: [
    { joint: 'elbow', start: [95, 140], end: [0, 25] },
    { joint: 'shoulder', start: [12, 55], end: [155, 180] },
    { joint: 'blades_up', start: [-1, 1], end: [2.5, 4.5] },
    { joint: 'trunk', start: [-4, 4], end: [-4, 4] },
    { joint: 'knee', start: [0, 20], end: [0, 20] },
  ],
  Machine: () => <Ribbon wide={[1, 0, 0]} width={0.028} points={band} />,
})
