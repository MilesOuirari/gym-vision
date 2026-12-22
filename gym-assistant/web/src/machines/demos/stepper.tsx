import { Beam, Bent, Block, Both, Console, FloorBar, Pivot, Shift, Swing, Tube } from '../kit'
import { defineDemo, type FootOn, turned, type V3 } from '../demo'
import { add, sub } from '../../three/vec'
import { ahead, legsApart, outOf, Platform, Ring } from '../shared/cardio'

// Two pedals on long arms, each kept level by a second arm under it: when one goes down, the other comes up.
const PIVOT: V3 = [0, 0.44, 0.62]
const UNDER = 0.12
const ARM = 0.62
const REST = 7 // the arm's angle halfway, sloping down to the pedal
const STEP = 10.5
const angle = (t: number): number => -REST + STEP * Math.cos(t * 2 * Math.PI)
const tip = (a: number): V3 => turned(add(PIVOT, [0, 0, -ARM]), PIVOT, [1, 0, 0], a)
const X = 0.125
const foot = (t: number): FootOn => {
  const p = add(tip(angle(t)), [X, 0.045, 0])
  return { foot: p, forward: ahead(-3), up: outOf(-3), heel: 'free', knee: [0.08, 0.25, 1] }
}

function Side({ s }: { s: 1 | -1 }) {
  const at = (t: number) => (s === 1 ? t : t + 0.5)
  const x = s * 0.21
  const end = tip(-REST)
  const lower: V3 = add(PIVOT, [0, -UNDER, 0])
  return (
    <>
      <Swing pivot={PIVOT} angle={(_, t) => angle(at(t)) + REST}>
        <Beam from={[x, PIVOT[1], PIVOT[2]]} to={[x, end[1], end[2]]} w={0.045} d={0.06} finish="accent" solid="ignore" />
      </Swing>
      <Swing pivot={lower} angle={(_, t) => angle(at(t)) + REST}>
        <Beam from={[x, lower[1], lower[2]]} to={[x, end[1] - UNDER, end[2]]} w={0.035} d={0.04} finish="accent" solid="ignore" />
      </Swing>
      <Shift by={(_, t) => sub(tip(angle(at(t))), end)}>
        <Beam from={[x, end[1] + 0.03, end[2]]} to={[x, end[1] - UNDER - 0.03, end[2]]} w={0.05} d={0.05} finish="accent" solid="ignore" />
        <Tube from={[x + s * 0.02, end[1], end[2]]} to={[s * 0.06, end[1], end[2]]} r={0.018} finish="steel" solid="ignore" />
        <group position={[s * X, end[1] + 0.045, end[2]]} rotation={[Math.PI / 2 + 0.052, 0, 0]}><group rotation={[0, Math.PI, 0]}><Platform width={0.16} long={0.37} at={0.01} /></group></group>
      </Shift>
    </>
  )
}

function Machine() {
  return (
    <>
      <FloorBar from={[-0.34, -0.42]} to={[0.34, -0.42]} />
      <FloorBar from={[-0.34, 0.96]} to={[0.34, 0.96]} />
      <Beam from={[0, 0.06, -0.42]} to={[0, 0.06, 0.96]} w={0.12} d={0.08} face={[0, 1, 0]} />
      <Block at={[0, 0.42, 0.74]} size={[0.34, 0.68, 0.36]} radius={0.12} finish="dark" name="housing" />
      <Both>{(s) => <group key={s}>
        <Pivot at={[s * 0.21, PIVOT[1], PIVOT[2]]} r={0.042} width={0.07} />
        <Pivot at={[s * 0.21, PIVOT[1] - UNDER, PIVOT[2]]} r={0.034} width={0.07} />
        <Tube from={[s * 0.12, 0.42, 0.79]} to={[s * 0.173, 0.42, 0.79]} r={0.13} finish="frame" solid="ignore" segments={48} />
        <Ring at={[s * 0.173, 0.42, 0.79]} r={0.13} tube={0.007} finish="accent" />
        <Side s={s} />
        <Beam from={[s * 0.31, 0.05, 0.94]} to={[s * 0.31, 1.18, 0.62]} w={0.05} d={0.06} />
        <Bent points={[[s * 0.31, 1.14, 0.63], [s * 0.31, 1.24, 0.56], [s * 0.31, 1.24, 0.3], [s * 0.31, 1.235, 0.0], [s * 0.31, 1.2, -0.06], [s * 0.31, 1.13, -0.07]]} r={0.0185} finish="touch" />
        <Tube from={[s * 0.31, 1.235, 0.16]} to={[s * 0.31, 0.92, 0.695]} r={0.016} />
      </group>}</Both>
      <Beam from={[0, 0.7, 0.8]} to={[0, 1.4, 0.62]} w={0.14} d={0.09} />
      <Tube from={[-0.31, 1.16, 0.625]} to={[0.31, 1.16, 0.625]} r={0.026} />
      <Bent points={[[0.17, 1.38, 0.44], [0.2, 1.33, 0.55], [0.1, 1.28, 0.64], [-0.1, 1.28, 0.64], [-0.2, 1.33, 0.55], [-0.17, 1.38, 0.44]]} r={0.016} finish="touch" />
      <Console at={[0, 1.5, 0.6]} normal={[0, 0.5, -1]} size={[0.34, 0.26]} />
    </>
  )
}

export const demos = [defineDemo({
  id: 'stepping',
  name: { en: 'Stepping', de: 'Steppen', fr: 'Montée sur stepper', ar: 'الصعود على جهاز الخطوات' },
  cycle: 1.3,
  phases: ['step'],
  view: 66,
  bounds: [[-0.4, 0, -0.5], [0.4, 2.0, 1.04]],
  muscles: { quads: 1, glutes: 0.9, calves: 0.7, hamstrings: 0.5, abs: 0.25 },
  pose: (_, t) => ({
    hips: [0.012 * -Math.cos(t * 2 * Math.PI), 1.216, -0.07],
    pelvis: { pitch: 6 },
    head: { pitch: -4 },
    legs: legsApart(foot, t),
    arms: { hand: [0.31, 1.24, 0.3], axis: [0, 0, 1], palm: [-1, -0.25, 0], elbow: [0.35, -0.8, -0.6], r: 0.0185 },
  }),
  expect: [
    { joint: 'knee', side: 'left', start: [65, 95], end: [8, 30] },
    { joint: 'knee', side: 'right', start: [8, 30], end: [65, 95] },
    { joint: 'hip', side: 'left', start: [50, 75], end: [5, 30] },
    { joint: 'trunk', start: [0, 12], end: [0, 12] },
  ],
  Machine,
})]
