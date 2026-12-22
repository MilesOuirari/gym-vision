import { defineDemo } from '../demo'
import { Mat } from '../kit'
import { Gloves, GUARD, punching, stance, stanceFeet } from '../shared/functional'

// Jab–cross shadow boxing: the lead hand snaps out and comes back, then the rear hand with the
// hips and rear foot turning in. The idle fist stays at the chin.
const pose = (e1: number, e2: number) => ({
  ...stance(-30 - 6 * e1 + 46 * e2, { chest: -4 + 10 * e2 }),
  legs: stanceFeet(e2),
  arms: {
    left: punching('left', GUARD.left, [0.04, 1.47, 0.81], e1),
    right: punching('right', GUARD.right, [0, 1.46, 0.79], e2),
  },
})
const jab = (t: number): number => (t < 0.18 ? Math.sin((t / 0.18) * (Math.PI / 2)) ** 2 : t < 0.38 ? Math.cos(((t - 0.18) / 0.2) * (Math.PI / 2)) ** 2 : 0)
const cross = (t: number): number => (t < 0.34 ? 0 : t < 0.5 ? Math.sin(((t - 0.34) / 0.16) * (Math.PI / 2)) ** 2 : t < 0.74 ? Math.cos(((t - 0.5) / 0.24) * (Math.PI / 2)) ** 2 : 0)

function Machine() {
  return (
    <>
      <Mat size={[1.2, 1.5]} at={[0, 0.05]} />
      <Gloves />
    </>
  )
}

export const demos = [defineDemo({
  id: 'jab_cross',
  name: { en: 'Jab–cross', de: 'Jab-Cross', fr: 'Direct avant puis arrière', ar: 'لكمة أمامية ثم مستقيمة' },
  cycle: 1.8,
  phases: ['punch'],
  view: 68,
  bounds: [[-0.6, 0, -0.65], [0.6, 1.85, 0.95]],
  muscles: { front_delts: 1, side_delts: 0.7, abs: 0.7, triceps: 0.6, chest: 0.5 },
  // t = 0.5 is the full cross
  pose: (_, t) => pose(jab(t), cross(t)),
  expect: [
    { joint: 'elbow', side: 'right', start: [105, 150], end: [0, 40] },
    { joint: 'elbow', side: 'left', start: [105, 150], end: [105, 150] },
    { joint: 'twist', start: [-10, 0], end: [0, 12] },
  ],
  Machine,
})]
