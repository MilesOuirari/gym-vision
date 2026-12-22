import { Beam, Bent, Block, Both, Console, Handle, Pivot, Plates, Tube } from '../kit'
import { defineDemo, type V3 } from '../demo'
import { beltPath, bob, flat, legsApart, strider, TreadDeck } from '../shared/cardio'

const BELT = 0.19
const FRONT = 0.72
const BACK = -0.92
const PATH = beltPath(FRONT, BACK, 0.045, () => BELT)
const STRIPES = 15
const TRAVEL = (PATH.length / STRIPES) * 5
const PITCH = 42

const hips = (t: number) => [0, bob(t, BELT + 0.775, 0.014, 0.2), -0.18] as const
/** Long powerful steps: the front foot lands under the hips, the back leg pushes out straight behind. */
const foot = strider({
  ground: flat(BELT), travel: TRAVEL, duty: 0.55, touch: -0.06, strike: 0, toes: 14, off: 46, half: 0.1, out: 3, hips,
  swing: [[0.3, 8, 88, 0], [0.62, 48, 110, -4], [0.88, 46, 90, -10]],
})
/** The grips lean with the arms: upright posts, held just below shoulder height. */
const GRIP: V3 = [0.23, BELT + 0.97, 0.73]
const LEAN: V3 = [0, 1, -0.35]

/** The push frame was drawn around grips at z 0.62. */
const AHEAD = GRIP[2] - 0.62

function Machine() {
  return (
    <>
      <TreadDeck path={PATH} stripes={STRIPES} travel={TRAVEL} top={BELT} front={FRONT} back={BACK} />
      <group position={[0, 0, AHEAD]}>
        <Both>{(s) => (
          <group key={s}>
            <Beam from={[s * 0.33, 0.14, 0.66]} to={[s * 0.33, 1.02, 0.86]} w={0.08} d={0.08} />
            <Beam from={[s * 0.33, 0.95, 0.85]} to={[s * 0.33, 0.2, 0.26]} w={0.05} d={0.05} />
            <Bent points={[[s * 0.33, 1.0, 0.86], [s * 0.27, 1.0, 0.8], [s * 0.23, 0.98, 0.7]]} r={0.026} finish="frame" />
            <Tube from={[s * 0.23, 0.98, 0.702]} to={[s * 0.23, 1.31, 0.586]} r={0.013} finish="steel" solid="ignore" />
            <Handle from={[s * 0.23, GRIP[1] - 0.085, GRIP[2] - AHEAD + 0.03]} to={[s * 0.23, GRIP[1] + 0.105, GRIP[2] - AHEAD - 0.037]} r={0.018} />
            <Handle from={[s * 0.33, 0.62, 0.69]} to={[s * 0.33, 0.7, 0.4]} r={0.018} name="low handle" />
            <Tube from={[s * 0.33, 0.62, 0.77]} to={[s * 0.33, 0.62, 0.69]} r={0.018} />
            <Plates at={[s * 0.375, 0.4, 0.72]} dir={[s, 0, 0]} count={1} r={0.16} />
          </group>
        )}</Both>
        <Beam from={[-0.33, 1.0, 0.86]} to={[0.33, 1.0, 0.86]} w={0.07} d={0.07} />
        <Beam from={[-0.33, 0.4, 0.72]} to={[0.33, 0.4, 0.72]} w={0.06} d={0.06} />
        <Tube from={[-0.13, 0.22, 0.86]} to={[0.13, 0.22, 0.86]} r={0.17} finish="dark" segments={44} name="brake drum" />
        <Tube from={[-0.14, 0.22, 0.86]} to={[0.14, 0.22, 0.86]} r={0.11} finish="accent" solid="ignore" segments={40} />
        <Beam from={[-0.36, 0.1, 0.78]} to={[0.36, 0.1, 0.78]} w={0.1} d={0.08} face={[0, 1, 0]} />
        <Pivot at={[0.06, 1.0, 0.86]} r={0.035} width={0.06} />
        <Beam from={[0.06, 1.0, 0.86]} to={[0.06, 1.26, 0.78]} w={0.02} d={0.03} finish="steel" />
        <Block at={[0.06, 1.29, 0.77]} size={[0.045, 0.075, 0.045]} radius={0.02} finish="red" name="resistance lever" />
        <Tube from={[0.06, 1.0, 0.89]} to={[0.06, 0.36, 0.89]} r={0.008} finish="steel" />
        <Console at={[-0.1, 1.2, 0.86]} normal={[0, 0.6, -1]} size={[0.18, 0.13]} />
        <Tube from={[-0.1, 1.02, 0.86]} to={[-0.1, 1.18, 0.87]} r={0.013} />
      </group>
    </>
  )
}

export const demos = [defineDemo({
  id: 'sled_push',
  name: { en: 'Sled push on the treadmill', de: 'Schlittenschieben auf dem Laufband', fr: 'Poussée de traîneau sur tapis', ar: 'دفع الزلاجة على جهاز المشي' },
  cycle: 1.05,
  phases: ['drive'],
  view: 74,
  bounds: [[-0.45, 0, -1.02], [0.45, 1.75, 1.18]],
  muscles: { glutes: 1, quads: 1, hamstrings: 0.7, calves: 0.8, abs: 0.5, triceps: 0.35, front_delts: 0.35, chest: 0.3 },
  pose: (_, t) => ({
    hips: hips(t),
    pelvis: { pitch: PITCH },
    head: { pitch: -30 },
    legs: legsApart(foot, t),
    arms: { hand: GRIP, axis: LEAN, palm: [0, 0.2, 1], elbow: [0.5, -1, 0], r: 0.018 },
  }),
  expect: [
    { joint: 'knee', side: 'left', start: [60, 100], end: [25, 60] },
    { joint: 'knee', side: 'right', start: [25, 60], end: [60, 100] },
    { joint: 'trunk', start: [35, 50], end: [35, 50] },
    { joint: 'elbow', start: [5, 35], end: [5, 35] },
    { joint: 'spine', start: [-6, 10], end: [-6, 10] },
  ],
  Machine,
})]
