import { defineDemo, type V3 } from '../demo'
import { Block, Tube } from '../kit'
import { Gloves, GUARD, knock, Oval, punching, stance, stanceFeet } from '../shared/functional'
import { Shift } from '../kit'

// The two mitts are held at the holder's head height, shoulder width apart, on a slim stand.
// Jab into the first, cross into the second; each mitt gives a little as it is hit.
const Z = 0.95
const Y = 1.48
const MITT: { jab: V3; cross: V3 } = { jab: [0.16, Y, Z], cross: [-0.14, Y, Z] }
const jab = (t: number): number => (t < 0.18 ? Math.sin((t / 0.18) * (Math.PI / 2)) ** 2 : t < 0.38 ? Math.cos(((t - 0.18) / 0.2) * (Math.PI / 2)) ** 2 : 0)
const cross = (t: number): number => (t < 0.34 ? 0 : t < 0.5 ? Math.sin(((t - 0.34) / 0.16) * (Math.PI / 2)) ** 2 : t < 0.74 ? Math.cos(((t - 0.5) / 0.24) * (Math.PI / 2)) ** 2 : 0)

function Mitt({ at }: { at: V3 }) {
  const [x, y, z] = at
  return (
    <group>
      {/* thick oval pad, a light rim, a target dot on the face, the hand pocket and wrist strap behind */}
      <Oval at={[x, y, z]} radii={[0.11, 0.142, 0.042]} finish="dark" />
      <Oval at={[x, y, z - 0.012]} radii={[0.098, 0.13, 0.038]} finish="touch" />
      <Oval at={[x, y - 0.002, z - 0.024]} radii={[0.084, 0.114, 0.034]} finish="rubber" />
      <Oval at={[x, y, z - 0.058]} radii={[0.036, 0.036, 0.006]} finish="red" />
      <Oval at={[x, y - 0.025, z + 0.035]} radii={[0.07, 0.09, 0.038]} finish="dark" />
      <Tube from={[x, y - 0.18, z + 0.04]} to={[x, y - 0.09, z + 0.045]} r={0.036} finish="dark" solid="ignore" />
      <Tube from={[x, y - 0.155, z + 0.041]} to={[x, y - 0.12, z + 0.043]} r={0.04} finish="red" solid="ignore" />
    </group>
  )
}

function Machine() {
  return (
    <>
      <Shift by={(_, t) => [0, 0, 0.05 * knock(t, 0.17, 1.8, 2.2)]}><Mitt at={MITT.jab} /></Shift>
      <Shift by={(_, t) => [0, 0, 0.06 * knock(t, 0.49, 1.8, 2.2)]}><Mitt at={MITT.cross} /></Shift>
      {[MITT.jab, MITT.cross].map(([x, y, z]) => <Tube key={x} from={[x, y - 0.17, z + 0.045]} to={[x * 0.4, 1.05, z + 0.16]} r={0.018} finish="steel" />)}
      <Tube from={[-0.07, 1.05, Z + 0.16]} to={[0.07, 1.05, Z + 0.16]} r={0.025} />
      <Tube from={[0, 0.05, Z + 0.16]} to={[0, 1.05, Z + 0.16]} r={0.03} />
      <Block at={[0, 0.025, Z + 0.16]} size={[0.5, 0.05, 0.4]} radius={0.02} finish="iron" />
      <Gloves />
    </>
  )
}

export const demos = [defineDemo({
  id: 'jab_cross_mitts',
  name: { en: 'Jab–cross on the mitts', de: 'Jab-Cross auf Pratzen', fr: 'Direct-croisé aux pattes d’ours', ar: 'لكمتان على وسادات اليد' },
  cycle: 1.8,
  phases: ['punch'],
  view: 112,
  bounds: [[-0.6, 0, -0.55], [0.6, 1.85, 1.35]],
  muscles: { front_delts: 1, side_delts: 0.7, abs: 0.7, triceps: 0.6, chest: 0.5 },
  pose: (_, t) => ({
    ...stance(-30 - 6 * jab(t) + 46 * cross(t), { chest: -4 + 10 * cross(t) }),
    legs: stanceFeet(cross(t)),
    arms: {
      left: punching('left', GUARD.left, [0.12, 1.47, 0.8], jab(t)),
      right: punching('right', GUARD.right, [-0.08, 1.47, 0.79], cross(t)),
    },
  }),
  expect: [
    { joint: 'elbow', side: 'right', start: [105, 150], end: [0, 45] },
    { joint: 'elbow', side: 'left', start: [105, 150], end: [105, 150] },
  ],
  Machine,
})]
