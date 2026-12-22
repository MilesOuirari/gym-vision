import { defineDemo, type V3 } from '../demo'
import { Cable, Pivot, Shift, Tube, Block } from '../kit'
import { Gloves, GUARD, HangingFrame, knock, Oval, punching, stance, stanceFeet } from '../shared/functional'

// A quick straight jab through the middle of the ball, which springs away and comes back.
const TEMPO = { out: 0.3, hold: 0.04, back: 0.34, rest: 0.9 }
const SECONDS = 1.58
const HIT = 0.28 / SECONDS
const BALL: V3 = [0.03, 1.47, 1.07]
const away = (t: number): V3 => [0, 0, 0.17 * knock(t, HIT, SECONDS, 2.2)]
const moved = (t: number, dy: number): V3 => [BALL[0], BALL[1] + dy, BALL[2] + away(t)[2]]

function Machine() {
  return (
    <>
      <HangingFrame z={1.85} top={2.3} to={BALL[2]} />
      <Tube from={[0, 0.035, 1.85]} to={[0, 0.035, BALL[2]]} r={0.03} />
      <Block at={[0, 0.035, BALL[2]]} size={[0.26, 0.05, 0.26]} finish="iron" solid="ignore" />
      <Pivot at={[BALL[0], 0.075, BALL[2]]} r={0.022} width={0.05} />
      <Pivot at={[BALL[0], 2.25, BALL[2]]} r={0.022} width={0.05} />
      <Cable r={0.009} finish="rubber" path={(_, t) => [[BALL[0], 2.25, BALL[2]], moved(t, 0.12)]} />
      <Cable r={0.009} finish="rubber" path={(_, t) => [[BALL[0], 0.08, BALL[2]], moved(t, -0.12)]} />
      <Shift by={(_, t) => away(t)}>
        <Oval at={BALL} radii={[0.11, 0.125, 0.11]} finish="red" />
        <Oval at={BALL} radii={[0.112, 0.022, 0.112]} finish="touch" />
        <Tube from={[BALL[0], BALL[1] + 0.11, BALL[2]]} to={[BALL[0], BALL[1] + 0.145, BALL[2]]} r={0.02} finish="dark" solid="ignore" />
        <Tube from={[BALL[0], BALL[1] - 0.145, BALL[2]]} to={[BALL[0], BALL[1] - 0.11, BALL[2]]} r={0.02} finish="dark" solid="ignore" />
      </Shift>
      <Gloves />
    </>
  )
}

export const demos = [defineDemo({
  id: 'jab',
  name: { en: 'Jab', de: 'Jab (Führhand)', fr: 'Direct du bras avant', ar: 'لكمة أمامية' },
  tempo: TEMPO,
  phases: ['punch', 'return'],
  view: 74,
  bounds: [[-0.55, 0, -0.55], [0.55, 2.35, 2.1]],
  muscles: { front_delts: 1, side_delts: 0.6, abs: 0.7, triceps: 0.6, calves: 0.4 },
  pose: (k) => ({
    ...stance(-30 - 8 * k, { hips: [0, 0.875, 0.02 + 0.05 * k] }),
    legs: stanceFeet(),
    arms: { left: punching('left', GUARD.left, [0.04, 1.46, 0.885], k), right: punching('right', GUARD.right, GUARD.right, 0) },
  }),
  expect: [
    { joint: 'elbow', side: 'left', start: [105, 150], end: [0, 40] },
    { joint: 'elbow', side: 'right', start: [105, 150], end: [105, 150] },
  ],
  Machine,
})]
