import { jointsOf, lerpN, type DemoPose, type V3 } from '../../machines/demo'
import { squeeze } from '../../machines/shared/racks'
import { Ribbon } from '../../machines/shared/functional'
import { Floor } from '../body'
import { defineMove } from '../demo'

// Sitting tall, legs long with soft knees, the band round both soles. The trunk stays still while
// the hands come to the lower ribs, elbows close, blades squeezed.
const BASE: DemoPose = {
  hips: [0, 0.098, 0],
  pelvis: { pitch: -4 },
  head: { pitch: 4 },
  legs: { flex: 93, abduct: -2, bend: 15, ankle: -4 },
}
const feet = jointsOf(BASE)
const ankle = feet.left_ankle as V3
const hand = (k: number): V3 => [lerpN(0.13, 0.19, k), lerpN(0.39, 0.31, k), lerpN(0.6, 0.155, k)]

/** From fist to fist round the soles of both feet. */
const band = (k: number): V3[] => {
  const [x, y, z] = hand(k)
  const sole = (s: number, dz: number, dy: number): V3 => [s * Math.abs(ankle[0]), ankle[1] + dy, ankle[2] + dz]
  return [[x, y, z], [(x + Math.abs(ankle[0])) / 2, (y + ankle[1]) / 2 + 0.01, (z + ankle[2]) / 2], sole(1, 0.015, 0.035), sole(1, 0.085, 0.02), sole(0, 0.09, 0.02), sole(-1, 0.085, 0.02), sole(-1, 0.015, 0.035), [-(x + Math.abs(ankle[0])) / 2, (y + ankle[1]) / 2 + 0.01, (z + ankle[2]) / 2], [-x, y, z]]
}

export const demo = defineMove('band_row', {
  phases: ['row', 'return'],
  tempo: { out: 1.2, hold: 0.5, back: 1.7, rest: 0.35 },
  view: 70,
  path: false,
  elevation: 14,
  bounds: [[-0.45, 0, -0.45], [0.45, 0.95, 1.15]],
  muscles: { mid_back: 1, lats: 0.8, biceps: 0.65, rear_delts: 0.5, forearms: 0.3 },
  pose: (k) => ({
    ...BASE,
    girdle: squeeze(k),
    arms: { hand: hand(k), axis: [0, 1, 0], palm: [-1, 0, 0], elbow: [0.25, -0.35, -1], curl: 'fist' },
  }),
  expect: [
    { joint: 'elbow', start: [0, 35], end: [90, 130] },
    { joint: 'shoulder', start: [55, 90], end: [-1, 35] },
    { joint: 'blades_back', start: [-3, -1], end: [2, 4] },
    { joint: 'trunk', start: [-12, 6], end: [-12, 6] },
    { joint: 'knee', start: [5, 30], end: [5, 30] },
    { joint: 'hip', start: [75, 105], end: [75, 105] },
  ],
  Machine: () => (
    <>
      <Floor z={0.35} />
      <Ribbon wide={[0, 1, 0]} width={0.03} points={band} />
    </>
  ),
})
