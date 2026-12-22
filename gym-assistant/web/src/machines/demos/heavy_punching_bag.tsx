import { defineDemo, type V3 } from '../demo'
import { Cable, Swing, Tube } from '../kit'
import { Gloves, GUARD, HangingFrame, knock, punching, stance, stanceFeet } from '../shared/functional'

// The cross: rear foot pivots, hips and shoulders turn through, the fist lands with a straight
// wrist and comes straight back. The lead hand stays at the chin.
const TEMPO = { out: 0.3, hold: 0.08, back: 0.45, rest: 1.4 }
const SECONDS = 2.23
const HIT = 0.28 / SECONDS
const Z = 1.09
const TOP: V3 = [0, 2.26, Z]
const RING = 1.83
const swing = (_: number, t: number): number => -7 * knock(t, HIT, SECONDS, 0.8)

function Machine() {
  return (
    <>
      <HangingFrame z={1.95} top={2.34} to={Z}>
        <Tube from={[0, 2.34, Z]} to={TOP} r={0.02} finish="steel" />
      </HangingFrame>
      <Swing pivot={TOP} angle={swing}>
        <Tube from={[0, 2.2, Z]} to={TOP} r={0.028} finish="steel" />
        {[0, 1, 2, 3].map((i) => {
          const a = (i * Math.PI) / 2 + Math.PI / 4
          return <Cable key={i} r={0.008} path={() => [[0, 2.2, Z], [Math.sin(a) * 0.15, RING, Z + Math.cos(a) * 0.15]]} />
        })}
        <Tube from={[0, 0.66, Z]} to={[0, RING - 0.03, Z]} r={0.17} finish="red" segments={40} name="bag" solid="soft" />
        <Tube from={[0, RING - 0.05, Z]} to={[0, RING, Z]} r={0.174} finish="dark" solid="ignore" segments={40} />
        <Tube from={[0, 0.64, Z]} to={[0, 0.69, Z]} r={0.174} finish="dark" solid="ignore" segments={40} />
        <Tube from={[0, 1.62, Z]} to={[0, 1.66, Z]} r={0.172} finish="dark" solid="ignore" segments={40} />
      </Swing>
      <Gloves />
    </>
  )
}

export const demos = [defineDemo({
  id: 'cross',
  name: { en: 'Cross', de: 'Cross (Schlaghand)', fr: 'Direct du bras arrière', ar: 'لكمة مستقيمة خلفية' },
  tempo: TEMPO,
  phases: ['punch', 'return'],
  view: 80,
  bounds: [[-0.6, 0, -0.55], [0.6, 2.4, 2.2]],
  muscles: { front_delts: 1, abs: 0.8, chest: 0.7, triceps: 0.7, side_delts: 0.5, glutes: 0.4, calves: 0.4 },
  pose: (k) => ({
    ...stance(-30 + 46 * k, { chest: -4 + 10 * k, hips: [0, 0.875, 0.02 + 0.05 * k] }),
    legs: stanceFeet(k),
    arms: { left: punching('left', GUARD.left, GUARD.left, 0), right: punching('right', GUARD.right, [0, 1.44, 0.82], k) },
  }),
  expect: [
    { joint: 'elbow', side: 'right', start: [105, 150], end: [0, 40] },
    { joint: 'elbow', side: 'left', start: [105, 150], end: [105, 150] },
    { joint: 'twist', start: [-10, 0], end: [0, 12] },
  ],
  Machine,
})]
