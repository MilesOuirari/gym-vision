import { Beam, Bent, Block, Both, Console, FloorBar, Handle, Shift, Tube } from '../kit'
import { defineDemo, type FootOn, type HandOn, type V3 } from '../demo'
import { add, scale } from '../../three/vec'
import { ahead, armsApart, legsApart, outOf, Platform } from '../shared/cardio'

// A steep column; a pedal and a grip on each side slide along it together, left and right in turn.
const LEAN = 7 // the column leans toward the climber by this much
const UPWARD: V3 = [0, Math.cos((LEAN * Math.PI) / 180), -Math.sin((LEAN * Math.PI) / 180)]
const FOOTING: V3 = [0, 0.05, 0.56]
const col = (h: number): V3 => add(FOOTING, scale(UPWARD, h))
const STROKE = 0.155
/** t = 0: the left hand and foot at the top. */
const up = (t: number): number => STROKE * Math.cos(t * 2 * Math.PI)
const PEDAL = 0.34
const GRIP = 1.93
const TILT = -4
const foot = (t: number): FootOn => {
  const p = col(PEDAL + up(t))
  return { foot: [0.14, p[1], p[2] - 0.35], forward: ahead(TILT), up: outOf(TILT), knee: [0.3, 0.25, 1] }
}
const hand = (t: number): HandOn => {
  const p = col(GRIP + up(t))
  return { hand: [0.23, p[1], p[2] - 0.1], axis: [1, 0, 0], palm: [0, 0, 1], elbow: [0.75, -1, 0], r: 0.018 }
}

function Machine() {
  const top = col(2.2)
  return (
    <>
      <FloorBar from={[-0.36, 0.86]} to={[0.36, 0.86]} />
      <Both>{(s) => <Bent key={s} points={[[s * 0.06, 0.05, 0.84], [s * 0.2, 0.05, 0.4], [s * 0.3, 0.045, -0.1], [s * 0.31, 0.045, -0.22]]} r={0.032} />}</Both>
      <Beam from={[0, 0.05, 0.86]} to={[0, 0.05, 0.5]} w={0.1} d={0.08} face={[0, 1, 0]} />
      <Beam from={col(0)} to={top} w={0.1} d={0.09} />
      <Beam from={add(col(0.12), [0, 0, -0.047])} to={add(top, [0, -0.04, -0.047])} w={0.022} d={0.012} finish="dark" solid="ignore" />
      <Beam from={[0, 0.07, 0.86]} to={col(1.1)} w={0.055} d={0.055} finish="steel" />
      <Both>{(s) => <group key={s}>
        <Tube from={add(col(0.14), [s * 0.075, 0, 0])} to={add(col(2.15), [s * 0.075, 0, 0])} r={0.012} finish="steel" solid="ignore" />
        <Beam from={add(col(0.14), [0, 0, 0])} to={add(col(0.14), [s * 0.09, 0, 0])} w={0.03} d={0.03} finish="dark" solid="ignore" />
        <Beam from={add(col(2.15), [0, 0, 0])} to={add(col(2.15), [s * 0.09, 0, 0])} w={0.03} d={0.03} finish="dark" solid="ignore" />
        <Shift by={(_, t) => scale(UPWARD, up(s === 1 ? t : t + 0.5))}>
          <Beam from={add(col(PEDAL - 0.1), [s * 0.085, 0, 0])} to={add(col(GRIP + 0.05), [s * 0.085, 0, 0])} w={0.034} d={0.045} finish="accent" solid="ignore" />
          <Beam from={add(col(PEDAL), [s * 0.095, -0.05, 0.01])} to={add(col(PEDAL), [s * 0.13, -0.045, -0.44])} w={0.05} d={0.035} face={[0, 1, 0]} finish="accent" solid="ignore" />
          <group position={add(col(PEDAL), [s * 0.14, 0, -0.35]) as [number, number, number]} rotation={[Math.PI / 2 + 0.07, 0, 0]}><group rotation={[0, Math.PI, 0]}><Platform width={0.14} long={0.32} at={0.01} /></group></group>
          <Bent points={[[-1, 0.075], [0, 0.082], [1, 0.075]].map(([k, h]) => add(col(PEDAL), [s * 0.14 + k * 0.066, k === 0 ? h + 0.004 : h - 0.045, -0.3]))} r={0.009} finish="belt" tension={0.5} />
          <Bent points={[add(col(GRIP), [s * 0.085, 0, 0]), add(col(GRIP), [s * 0.11, 0, -0.05]), add(col(GRIP), [s * 0.14, 0, -0.095]), add(col(GRIP), [s * 0.17, 0, -0.1]), add(col(GRIP), [s * 0.3, 0, -0.1])]} r={0.015} finish="accent" tension={0.4} />
          <Handle from={add(col(GRIP), [s * 0.17, 0, -0.1])} to={add(col(GRIP), [s * 0.3, 0, -0.1])} r={0.018} />
        </Shift>
        <Bent points={[add(col(1.3), [s * 0.04, 0, 0.02]), add(col(1.3), [s * 0.19, 0, 0]), add(col(1.36), [s * 0.2, 0, -0.03]), add(col(1.56), [s * 0.2, 0, -0.03])]} r={0.015} finish="touch" />
      </group>}</Both>
      <Block at={add(top, [0, 0.02, 0])} size={[0.2, 0.09, 0.12]} radius={0.03} finish="dark" name="cap" />
      <Console at={add(col(1.34), [0, 0, -0.075])} normal={[0, 0.25, -1]} size={[0.13, 0.17]} />
    </>
  )
}

export const demos = [defineDemo({
  id: 'climb',
  name: { en: 'Vertical climbing', de: 'Vertikales Klettern', fr: 'Grimpe verticale', ar: 'التسلق العمودي' },
  cycle: 1.4,
  phases: ['climb'],
  view: 118,
  bounds: [[-0.42, 0, -0.35], [0.42, 2.34, 0.92]],
  muscles: { quads: 1, glutes: 0.9, lats: 0.85, front_delts: 0.7, biceps: 0.5, triceps: 0.4, hamstrings: 0.5, calves: 0.5, abs: 0.45 },
  pose: (_, t) => ({
    hips: [0, 1.14, -0.07],
    pelvis: { pitch: 7, roll: 0 },
    spine: { roll: -5 * Math.cos(t * 2 * Math.PI) },
    head: { pitch: -8, yaw: 0 },
    legs: legsApart(foot, t),
    arms: armsApart(hand, t),
  }),
  expect: [
    { joint: 'knee', side: 'left', start: [80, 115], end: [10, 40] },
    { joint: 'knee', side: 'right', start: [10, 40], end: [80, 115] },
    { joint: 'shoulder', side: 'left', start: [115, 155], end: [60, 100] },
    { joint: 'elbow', side: 'left', start: [30, 75], end: [80, 125] },
    { joint: 'trunk', start: [2, 15], end: [2, 15] },
  ],
  Machine,
})]
