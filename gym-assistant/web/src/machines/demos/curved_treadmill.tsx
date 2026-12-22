import { Beam, Bent, Block, Both, Console, FloorBar, Tube } from '../kit'
import { defineDemo, type V3 } from '../demo'
import { armsApart, beltPath, bob, counterTurn, hollow, legsApart, Riders, strider, swingArm } from '../shared/cardio'

const LOW = 0.2 // the belt at its lowest point, under the runner
const R = 1.55
const top = (z: number) => LOW + R - Math.sqrt(R * R - z * z)
const FRONT = 0.82
const BACK = -0.74
const PATH = beltPath(FRONT, BACK, 0.1, top, () => 0.1)
const SLATS = 36
/** A whole number of marked slats (every fourth one) per stride. */
const TRAVEL = (PATH.length / SLATS) * 20

const hips = (t: number) => [0, bob(t, LOW + 0.9, 0.028, 0.15), 0.02] as const
const foot = strider({
  ground: hollow(LOW, R), travel: TRAVEL, duty: 0.32, touch: 0.31, strike: 2, off: 36, half: 0.075, hips,
  swing: [[0.3, 4, 98, 8], [0.62, 48, 100, 2], [0.86, 38, 42, 0]],
})
const arm = swingArm({ back: 46, front: 24, bend: 94 })
const along = (x: number, dy: number, n = 11): V3[] => Array.from({ length: n }, (_, i) => {
  const z = BACK - 0.03 + ((FRONT - BACK + 0.06) * i) / (n - 1)
  return [x, top(z) + dy, z]
})

function Machine() {
  return (
    <>
      <Riders path={PATH} count={SLATS} travel={(t) => t * TRAVEL}>{(i) => (
        <Block at={[0, -0.011, 0]} size={[0.48, 0.022, PATH.length / SLATS - 0.007]} radius={0.005} finish={i % 4 === 0 ? 'frame' : 'belt'} name="slat" />
      )}</Riders>
      <Both>{(s) => (
        <group key={s}>
          <Bent points={along(s * 0.3, -0.035)} r={0.05} tension={0.5} />
          <Bent points={along(s * 0.3, 0.018)} r={0.022} finish="rubber" tension={0.5} />
          <Beam from={[s * 0.3, 0.06, BACK + 0.02]} to={[s * 0.3, 0.06, FRONT - 0.02]} w={0.07} d={0.07} face={[0, 1, 0]} />
          <Beam from={[s * 0.3, 0.06, FRONT]} to={[s * 0.3, top(FRONT) - 0.02, FRONT + 0.02]} w={0.07} d={0.1} />
          <Beam from={[s * 0.3, 0.06, BACK]} to={[s * 0.3, top(BACK) - 0.02, BACK - 0.02]} w={0.07} d={0.1} />
          <Beam from={[s * 0.3, 0.06, 0.4]} to={[s * 0.3, top(0.4) - 0.03, 0.4]} w={0.05} d={0.05} />
          <Beam from={[s * 0.3, 0.06, -0.36]} to={[s * 0.3, top(0.36) - 0.03, -0.36]} w={0.05} d={0.05} />
          <Tube from={[s * 0.235, top(FRONT) - 0.12, FRONT]} to={[s * 0.35, top(FRONT) - 0.12, FRONT]} r={0.085} finish="dark" segments={36} />
          <Tube from={[s * 0.235, top(BACK) - 0.12, BACK]} to={[s * 0.35, top(BACK) - 0.12, BACK]} r={0.085} finish="dark" segments={36} />
          <Bent points={[[s * 0.34, 0.3, 0.84], [s * 0.38, 0.8, 0.76], [s * 0.4, 1.14, 0.66], [s * 0.4, 1.2, 0.52], [s * 0.4, 1.16, 0.24], [s * 0.4, 1.08, 0.14], [s * 0.39, 0.7, 0.26], [s * 0.34, 0.2, 0.36]]} r={0.021} finish="touch" tension={0.35} />
        </group>
      )}</Both>
      <FloorBar from={[-0.36, FRONT]} to={[0.36, FRONT]} />
      <FloorBar from={[-0.36, BACK]} to={[0.36, BACK]} />
      <Bent points={[[0.395, 1.1, 0.68], [0.2, 1.14, 0.78], [-0.2, 1.14, 0.78], [-0.395, 1.1, 0.68]]} r={0.018} finish="touch" />
      <Console at={[0, 1.27, 0.79]} normal={[0, 0.4, -1]} size={[0.2, 0.14]} />
      <Tube from={[0, 1.14, 0.78]} to={[0, 1.25, 0.81]} r={0.014} />
    </>
  )
}

export const demos = [defineDemo({
  id: 'run',
  name: { en: 'Running on the curved treadmill', de: 'Laufen auf dem Curved-Laufband', fr: 'Course sur tapis incurvé', ar: 'الجري على جهاز المشي المنحني' },
  cycle: 0.66,
  phases: ['run'],
  view: 70,
  bounds: [[-0.45, 0, -0.86], [0.45, 2.04, 0.96]],
  muscles: { glutes: 1, hamstrings: 1, calves: 0.9, quads: 0.8, hip_flexors: 0.55, abs: 0.4, shins: 0.3 },
  pose: (_, t) => {
    const turn = counterTurn(t, 5, 8)
    return {
      hips: hips(t),
      pelvis: { pitch: 8, yaw: turn.pelvis },
      spine: { yaw: turn.spine },
      head: { pitch: -6, yaw: -(turn.pelvis + turn.spine) },
      legs: legsApart(foot, t),
      arms: armsApart(arm, t),
    }
  },
  expect: [
    { joint: 'knee', side: 'left', start: [10, 40], end: [60, 100] },
    { joint: 'knee', side: 'right', start: [60, 100], end: [10, 40] },
    { joint: 'elbow', start: [70, 105], end: [80, 120] },
    { joint: 'trunk', start: [3, 15], end: [3, 15] },
  ],
  Machine,
})]
