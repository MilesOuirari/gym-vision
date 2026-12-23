import { lerpN, STANDING_HIP } from '../../machines/demo'
import { DEG } from '../../three/vec'
import { flight, Floor } from '../body'
import { defineMove } from '../demo'

// Two hops in a cycle: out with the arms overhead, and back. Lands softly on the balls of the feet.
const smooth = (x: number): number => { const c = Math.min(1, Math.max(0, x)); return c * c * (3 - 2 * c) }
/** How far open: 0 together … 1 wide. Changes only while in the air. */
const open = (t: number): number => (t < 0.5 ? smooth((t - 0.08) / 0.34) : 1 - smooth((t - 0.58) / 0.34))

export const demo = defineMove('jumping_jack', {
  phases: ['jump'],
  cycle: 1.15,
  view: 18,
  bounds: [[-0.95, 0, -0.35], [0.95, 2.2, 0.4]],
  muscles: { calves: 0.9, side_delts: 0.8, abductors: 0.7, quads: 0.6, adductors: 0.5, upper_traps: 0.4, glutes: 0.4 },
  pose: (_, t) => {
    const o = open(t)
    const air = flight(t, 0.1, 0.4) + flight(t, 0.6, 0.9)
    const soft = 0.03 * (1 - air) * (0.5 - 0.5 * Math.cos(4 * Math.PI * (t + 0.25)))
    const spread = lerpN(0.085, 0.4, o)
    const drop = STANDING_HIP - Math.sqrt((STANDING_HIP - 0.09) ** 2 - (spread - 0.109) ** 2) - 0.09
    return {
      hips: [0, STANDING_HIP + 0.028 - drop - soft + 0.05 * air, 0],
      pelvis: { pitch: 4 },
      head: { pitch: -2 },
      legs: { foot: [spread, 0.05 * air, 0.075], at: 'ball', forward: [Math.sin(lerpN(6, 24, o) * DEG), 0, 1], heel: 20 + 14 * air, knee: [lerpN(0.1, 0.55, o), 0.1, 1] },
      arms: { flex: 8, abduct: lerpN(10, 158, o), bend: lerpN(14, 16, o), palm: [lerpN(-1, 0, o), 0, 1], axis: [0, 1, 0] },
    }
  },
  expect: [
    { joint: 'shoulder', start: [5, 35], end: [140, 175] },
    { joint: 'knee', start: [8, 42], end: [5, 42] },
  ],
  path: false,
  Machine: () => <Floor z={0} long={1.1} wide={1.5} />,
})
