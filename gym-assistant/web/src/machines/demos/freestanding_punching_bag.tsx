import { defineDemo, mixV, type V3 } from '../demo'
import { Swing, Tube } from '../kit'
import { Gloves, GUARD, knock, punching, stance, stanceFeet, Turned } from '../shared/functional'

// The lead hook: elbow lifts to shoulder height and stays bent about a right angle while the
// lead foot, hips and shoulders turn the fist across into the side of the bag.
const TEMPO = { out: 0.35, hold: 0.08, back: 0.5, rest: 1.3 }
const SECONDS = 2.23
const HIT = 0.32 / SECONDS
const X = -0.06
const Z = 0.8
const BASE: V3 = [X, 0.22, Z]

function Machine() {
  return (
    <>
      <Turned at={[X, 0, Z]} finish="dark" profile={[[0, 0], [0.31, 0], [0.33, 0.05], [0.3, 0.17], [0.2, 0.27], [0.1, 0.3], [0, 0.3]]} />
      <Tube from={[X, 0.24, Z]} to={[X, 0.37, Z]} r={0.075} finish="rubber" solid="ignore" />
      <Swing pivot={BASE} axis={[0.6, 0, 1]} angle={(_, t) => 5 * knock(t, HIT, SECONDS, 1.5)}>
        <Tube from={[X, 0.34, Z]} to={[X, 0.95, Z]} r={0.05} finish="steel" />
        <Tube from={[X, 0.92, Z]} to={[X, 1.7, Z]} r={0.15} finish="red" solid="soft" segments={40} name="bag" />
        <Turned at={[X, 1.69, Z]} finish="red" profile={[[0.15, 0], [0.13, 0.05], [0.07, 0.075], [0, 0.082]]} />
        <Turned at={[X, 0.87, Z]} finish="dark" profile={[[0, 0], [0.09, 0.005], [0.155, 0.06]]} />
        <Tube from={[X, 1.43, Z]} to={[X, 1.5, Z]} r={0.153} finish="dark" solid="ignore" segments={40} />
      </Swing>
      <Gloves />
    </>
  )
}

export const demos = [defineDemo({
  id: 'lead_hook',
  name: { en: 'Lead hook', de: 'Führhandhaken', fr: 'Crochet du bras avant', ar: 'لكمة خطافية أمامية' },
  tempo: TEMPO,
  phases: ['punch', 'return'],
  view: 40,
  elevation: 18,
  bounds: [[-0.65, 0, -0.55], [0.65, 1.85, 1.15]],
  muscles: { front_delts: 0.9, side_delts: 0.8, abs: 1, chest: 0.6, glutes: 0.4 },
  pose: (k) => ({
    ...stance(-20 - 30 * k, { chest: -2 - 8 * k }),
    legs: stanceFeet(0, k),
    arms: {
      left: {
        // round the side: out, then across
        hand: mixV(mixV(GUARD.left, [0.42, 1.46, 0.53], k), mixV([0.42, 1.46, 0.53], [0.0, 1.45, 0.625], k), k),
        axis: [0, 1, 0],
        palm: mixV([-1, 0, -0.2], [-0.5, 0, -1], k),
        elbow: mixV([0.25, -1, -0.15], [1, -0.05, -0.25], k),
        curl: 'fist',
      },
      right: punching('right', GUARD.right, GUARD.right, 0),
    },
  }),
  expect: [
    { joint: 'elbow', side: 'left', start: [105, 150], end: [70, 110] },
    { joint: 'shoulder', side: 'left', start: [20, 65], end: [75, 110] },
    { joint: 'elbow', side: 'right', start: [105, 150], end: [105, 150] },
  ],
  Machine,
})]
