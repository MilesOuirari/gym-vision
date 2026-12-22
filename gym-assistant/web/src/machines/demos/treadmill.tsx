import { Bent, Block, Both, Console, Tube } from '../kit'
import { defineDemo } from '../demo'
import { armsApart, beltPath, bob, counterTurn, flat, legsApart, strider, swingArm, TreadDeck } from '../shared/cardio'

const BELT = 0.19 // top of the belt
const PATH = beltPath(0.74, -0.8, 0.045, () => BELT)
const STRIPES = 15
/** A whole number of stripes per stride, so the belt closes its loop: 1.8 m in 0.7 s is an easy 9 km/h run. */
const TRAVEL = (PATH.length / STRIPES) * 8
const DUTY = 0.34

const hips = (t: number) => [0, bob(t, BELT + 0.895, 0.03, 0.16), 0] as const
const foot = strider({
  ground: flat(BELT), travel: TRAVEL, duty: DUTY, touch: 0.3, strike: 7, off: 40, half: 0.075, hips,
  swing: [[0.3, 2, 92, 8], [0.62, 40, 92, 2], [0.86, 34, 36, 0]],
})
const arm = swingArm()

function Machine() {
  return (
    <>
      <TreadDeck path={PATH} stripes={STRIPES} travel={TRAVEL} top={BELT} front={0.74} back={-0.8} />
      <Both>{(s) => (
        <group key={s}>
          <Bent points={[[s * 0.37, 0.16, 0.86], [s * 0.38, 0.7, 0.78], [s * 0.38, 1.24, 0.7], [s * 0.36, 1.32, 0.67]]} r={0.034} />
          <Bent points={[[s * 0.38, 1.1, 0.72], [s * 0.4, 1.11, 0.5], [s * 0.4, 1.09, 0.24], [s * 0.4, 1.03, 0.19], [s * 0.4, 0.95, 0.27], [s * 0.38, 0.84, 0.76]]} r={0.019} finish="touch" />
        </group>
      )}</Both>
      <Block at={[0, 0.17, 0.9]} size={[0.74, 0.22, 0.34]} radius={0.07} finish="frame" name="motor hood" />
      <Block at={[0, 0.284, 0.9]} size={[0.4, 0.01, 0.2]} radius={0.004} finish="dark" solid="ignore" />
      <Tube from={[-0.37, 1.2, 0.7]} to={[0.37, 1.2, 0.7]} r={0.024} finish="touch" />
      <Block at={[0, 1.3, 0.71]} size={[0.72, 0.09, 0.14]} rot={[-28, 0, 0]} radius={0.03} finish="dark" name="console base" />
      <Console at={[0, 1.46, 0.75]} normal={[0, 0.45, -1]} size={[0.6, 0.3]} />
      <Block at={[0, 1.29, 0.635]} size={[0.05, 0.02, 0.02]} radius={0.006} finish="red" solid="ignore" name="safety key" />
    </>
  )
}

export const demos = [defineDemo({
  id: 'run',
  name: { en: 'Running on the treadmill', de: 'Laufen auf dem Laufband', fr: 'Course sur tapis', ar: 'الجري على جهاز المشي' },
  cycle: 0.7,
  phases: ['run'],
  view: 68,
  bounds: [[-0.45, 0, -0.9], [0.45, 2.02, 1.08]],
  muscles: { quads: 1, glutes: 0.85, hamstrings: 0.8, calves: 0.9, hip_flexors: 0.5, shins: 0.35, abs: 0.35 },
  pose: (_, t) => {
    const turn = counterTurn(t)
    return {
      hips: hips(t),
      pelvis: { pitch: 7, yaw: turn.pelvis },
      spine: { yaw: turn.spine },
      head: { pitch: -5, yaw: -(turn.pelvis + turn.spine) },
      legs: legsApart(foot, t),
      arms: armsApart(arm, t),
    }
  },
  expect: [
    { joint: 'knee', side: 'left', start: [10, 35], end: [50, 95] },
    { joint: 'knee', side: 'right', start: [50, 95], end: [10, 35] },
    { joint: 'elbow', start: [65, 100], end: [80, 115] },
    { joint: 'trunk', start: [2, 14], end: [2, 14] },
  ],
  Machine,
})]
