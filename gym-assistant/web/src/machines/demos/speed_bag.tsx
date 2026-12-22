import { defineDemo, type V3 } from '../demo'
import { Beam, Block, Pivot, Swing, Tube } from '../kit'
import { Turned } from '../shared/functional'
import { feetOn } from '../shared/body'

// Square to the bag, elbows up, the fists making small circles at face height and striking in
// turn; each hit sends the bag off the board and it is back for the next fist.
const Z = 0.43
const SWIVEL: V3 = [0, 1.77, Z]
const BOARD = 1.83
/** The fists circle half a turn apart: forward and down into the bag (left at t 0, right at 0.5), back and up to return. */
const fist = (t: number, side: 1 | -1): V3 => {
  const a = t * Math.PI * 2 + (side === 1 ? 0 : Math.PI)
  return [side * 0.078, 1.51 - 0.042 * Math.sin(a), 0.25 + 0.06 * Math.cos(a)]
}
// knuckles forward to the bag, palms down
const arm = (t: number, side: 1 | -1) => ({
  hand: fist(t, side), axis: [side * 0.72, 0.1, 0.7] as V3, palm: [0, -1, 0.1] as V3, elbow: [side, -0.65, -0.1] as V3, curl: 'fist' as const,
})
/** The one-two-three rebound after each hit: away off the board, back toward the face, away again, and home for the other fist. */
const swing = (t: number): number => {
  const h = (t * 2) % 1
  const reach = h < 1 / 3 ? 38 : h < 2 / 3 ? 18 : 24
  return -reach * Math.sin(3 * Math.PI * h)
}

function Machine() {
  return (
    <>
      {/* stand behind the bag, the round rebound board on its arm */}
      <Beam from={[0, 0.04, 1.05]} to={[0, 2.1, 1.05]} w={0.09} d={0.09} />
      <Beam from={[0, 1.95, 1.05]} to={[0, 1.9, Z]} w={0.06} d={0.06} face={[0, 1, 0]} />
      <Beam from={[0, 1.55, 1.05]} to={[0, 1.89, 0.75]} w={0.04} d={0.04} />
      <Beam from={[-0.45, 0.035, 1.05]} to={[0.45, 0.035, 1.05]} w={0.09} d={0.06} face={[0, 1, 0]} />
      <Beam from={[0, 0.035, 0.75]} to={[0, 0.035, 1.35]} w={0.09} d={0.06} face={[0, 1, 0]} />
      <Tube from={[0, BOARD - 0.025, Z]} to={[0, BOARD + 0.025, Z]} r={0.3} finish="wood" segments={48} />
      <Tube from={[0, BOARD + 0.025, Z]} to={[0, BOARD + 0.06, Z]} r={0.09} finish="dark" solid="ignore" />
      <Block at={[0, 1.79, Z]} size={[0.07, 0.04, 0.07]} finish="steel" solid="ignore" />
      <Pivot at={SWIVEL} r={0.02} width={0.035} />
      <Swing pivot={SWIVEL} angle={(_, t) => swing(t)}>
        <Turned at={[0, 1.44, Z]} finish="red" profile={[[0, 0], [0.055, 0.012], [0.092, 0.055], [0.097, 0.095], [0.078, 0.16], [0.04, 0.23], [0.018, 0.275], [0.014, 0.31], [0, 0.31]]} />
        <Tube from={[0, 1.74, Z]} to={[0, 1.77, Z]} r={0.012} finish="steel" solid="ignore" />
      </Swing>
    </>
  )
}

export const demos = [defineDemo({
  id: 'speed_bag_rhythm',
  name: { en: 'Speed bag rhythm', de: 'Schlagen an der Boxbirne', fr: 'Frappe à la poire de vitesse', ar: 'ضرب كيس السرعة' },
  cycle: 1.1,
  path: false,
  phases: ['punch'],
  view: 65,
  bounds: [[-0.55, 0, -0.25], [0.55, 2.15, 1.4]],
  muscles: { front_delts: 1, side_delts: 0.9, triceps: 0.5, forearms: 0.5, mid_back: 0.4 },
  pose: (_, t) => ({
    hips: [0, 0.93, 0],
    head: { pitch: 3 },
    legs: feetOn(0.17, 0, 10),
    arms: { left: arm(t, 1), right: arm(t, -1) },
  }),
  expect: [
    { joint: 'shoulder', start: [55, 100], end: [55, 100] },
    { joint: 'elbow', start: [100, 140], end: [105, 150] },
  ],
  Machine,
})]
