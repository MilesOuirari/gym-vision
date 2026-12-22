import { defineDemo, turned, turnedDir, type DemoPose, type FootOn, type V3 } from '../demo'
import { Swing, Tube } from '../kit'
import { Turned } from '../shared/functional'

// Rocking the board slowly from side to side and catching it level: knees soft, trunk still,
// the correction coming from the ankles.
const PIVOT: V3 = [0, 0.08, 0]
const TOP = 0.11
const tilt = (t: number): number => 8 * Math.sin(t * Math.PI * 2)

function pose(_: number, t: number): DemoPose {
  const a = tilt(t)
  const foot = (x: number): FootOn => ({
    foot: turned([x, TOP, 0], PIVOT, [0, 0, 1], a),
    up: turnedDir([0, 1, 0], [0, 0, 1], a),
    forward: [x * 0.5, 0, 1],
    knee: [x, 0.2, 1],
  })
  return {
    hips: [-0.0025 * a, TOP + 0.89, -0.04],
    pelvis: { pitch: 7 },
    head: { pitch: -5 },
    legs: { left: foot(0.17), right: foot(-0.17) },
    arms: { left: { flex: 18, abduct: 28 + a * 1.4, bend: 20 }, right: { flex: 18, abduct: 28 - a * 1.4, bend: 20 } },
  }
}

function Machine() {
  return (
    <Swing pivot={PIVOT} axis={[0, 0, 1]} angle={(_, t) => tilt(t)}>
      <Tube from={[0, TOP - 0.034, 0]} to={[0, TOP - 0.002, 0]} r={0.31} finish="wood" segments={56} />
      <Tube from={[0, TOP - 0.004, 0]} to={[0, TOP, 0]} r={0.27} finish="belt" solid="ignore" segments={56} />
      {/* the dome underneath that lets it tilt */}
      <Turned at={[0, TOP - 0.108, 0]} finish="accent" profile={[[0, 0], [0.045, 0.004], [0.09, 0.02], [0.125, 0.048], [0.135, 0.075]]} />
    </Swing>
  )
}

export const demos = [defineDemo({
  id: 'side_to_side_balance',
  name: { en: 'Side-to-side balance', de: 'Balancieren links–rechts', fr: 'Équilibre latéral', ar: 'التوازن من جانب لآخر' },
  cycle: 3.6,
  phases: ['balance'],
  view: 14,
  elevation: 12,
  bounds: [[-0.75, 0, -0.4], [0.75, 1.9, 0.4]],
  muscles: { calves: 1, shins: 0.9, quads: 0.4, glutes: 0.4, abs: 0.4 },
  pose,
  expect: [
    { joint: 'knee', side: 'left', start: [10, 45], end: [10, 45] },
    { joint: 'knee', side: 'right', start: [10, 45], end: [10, 45] },
  ],
  Machine,
})]
