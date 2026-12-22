import { Beam, Bent, Block, Both, Cable, Carry, FloorBar, FootPlate, Handle, Pivot, Swing, Tube } from '../kit'
import { add, addScaled } from '../../three/vec'
import { defineDemo, lerpN, turned, type V3 } from '../demo'
import { feetOn, trunkOf } from '../shared/body'
import { Band, Horns, solveFor, table } from '../shared/legs_a'

// Standing on a platform with a gap down its middle. A belt around the hips hangs on a strap
// from a plate-loaded lever under the platform; the hands only steady the body.
const FLOOR = 0.34 // top of the platform
const FEET = feetOn(0.2, 0.06, 16, FLOOR)
const hips = (k: number): V3 => [0, lerpN(FLOOR + 0.925, FLOOR + 0.462, k), lerpN(-0.005, -0.215, k)]
const lean = (k: number): number => lerpN(3, 27, k)
/** Places around the pelvis: forward and up in the pelvis' own directions. */
const onPelvis = (k: number, x: number, u: number, f: number): V3 => {
  const { up, front } = trunkOf(lean(k))
  return addScaled(addScaled(add(hips(k), [x, 0, 0]), up, u), front, f)
}
/** The ring the belt's two straps come together in, in front of the hips. */
const ring = (k: number): V3 => add(onPelvis(k, 0, -0.08, 0.15), [0, -0.12, 0.02])
const PIVOT: V3 = [0, 0.33, -1.02]
const STRAP = 0.55
const END0: V3 = ((): V3 => { // lever end below the ring at the start of the rep
  const r = ring(0)
  return [0, r[1] - STRAP, r[2]]
})()
const turn = table((k) => {
  const r = ring(k)
  return solveFor((a) => {
    const e = turned(END0, PIVOT, [1, 0, 0], a)
    return Math.hypot(e[1] - r[1], e[2] - r[2]) - STRAP
  }, 60, -2)
})
const end = (k: number): V3 => turned(END0, PIVOT, [1, 0, 0], turn(k))
const HORN: V3 = [0, PIVOT[1] + (END0[1] - PIVOT[1]) * 0.42 + 0.02, PIVOT[2] + (END0[2] - PIVOT[2]) * 0.42]
const BAR: V3 = [0, 1.235, 0.425]
const GRIP_X = 0.2

function Machine() {
  const W = 0.32
  return (
    <>
      <Both>{(s) => <group key={s}>
        {/* the platform: one deck for each foot, a gap for the lever between them */}
        <FootPlate at={[s * 0.255, FLOOR, 0.05]} normal={[0, 1, 0]} long={[0, 0, 1]} size={[0.37, 0.78]} />
        <Beam from={[s * 0.09, FLOOR - 0.055, -0.33]} to={[s * 0.09, FLOOR - 0.055, 0.43]} w={0.04} d={0.05} face={[0, 1, 0]} />
        <Beam from={[s * 0.42, FLOOR - 0.055, -0.33]} to={[s * 0.42, FLOOR - 0.055, 0.43]} w={0.04} d={0.05} face={[0, 1, 0]} />
        {[-0.31, 0.41].map((z) => <group key={z}>
          <Beam from={[s * 0.42, 0.03, z]} to={[s * 0.42, FLOOR - 0.04, z]} w={0.055} d={0.055} />
          <Beam from={[s * 0.08, FLOOR - 0.055, z]} to={[s * 0.42, FLOOR - 0.055, z]} w={0.045} d={0.045} />
        </group>)}
        <FloorBar from={[s * 0.42, -0.36]} to={[s * 0.42, 0.62]} />
        <FloorBar from={[s * 0.42, -0.31]} to={[s * 0.1, PIVOT[2]]} />
        {/* lever hinge */}
        <Beam from={[s * 0.085, 0.03, PIVOT[2]]} to={[s * 0.085, PIVOT[1] + 0.05, PIVOT[2]]} w={0.035} d={0.09} />
        {/* the handle frame in front */}
        <Beam from={[s * W, 0.05, 0.6]} to={[s * W, 0.98, 0.6]} w={0.055} d={0.055} />
        <Bent points={[[s * W, 0.94, 0.6], [s * W, BAR[1] - 0.05, 0.585], [s * (W - 0.01), BAR[1], 0.53], [s * 0.285, BAR[1], BAR[2]], [s * 0.27, BAR[1], BAR[2]]]} r={0.019} tension={0.3} />
        <Handle from={[s * 0.275, BAR[1], BAR[2]]} to={[s * 0.115, BAR[1], BAR[2]]} />
      </group>}</Both>
      <Tube from={[-0.12, BAR[1], BAR[2]]} to={[0.12, BAR[1], BAR[2]]} r={0.015} />
      <Beam from={[-W, 0.9, 0.6]} to={[W, 0.9, 0.6]} w={0.05} d={0.05} />
      <FloorBar from={[-0.42, 0.6]} to={[0.42, 0.6]} />
      <FloorBar from={[-0.24, PIVOT[2]]} to={[0.24, PIVOT[2]]} />
      {/* the lock that holds the lever up between sets */}
      <Tube from={[W + 0.03, 0.88, 0.6]} to={[W + 0.03, 1.06, 0.55]} r={0.011} finish="steel" />
      <Tube from={[W + 0.03, 1.05, 0.555]} to={[W + 0.03, 1.12, 0.52]} r={0.017} finish="red" solid="ignore" />
      <Swing pivot={PIVOT} angle={turn}>
        <Pivot at={PIVOT} r={0.05} width={0.13} />
        <Beam from={PIVOT} to={END0} w={0.06} d={0.075} face={[0, 1, 0]} finish="accent" />
        <Block at={END0} size={[0.05, 0.07, 0.07]} finish="dark" solid="ignore" />
        <Horns at={HORN} half={0.05} count={2} r={0.2} />
      </Swing>
      {/* belt, its two straps and the strap down to the lever */}
      <Carry at={(k) => hips(k)} along={(k) => trunkOf(lean(k)).up} front={(k) => trunkOf(lean(k)).front}>
        <Belt />
      </Carry>
      <Both>{(s) => <Cable key={s} path={(k) => [onPelvis(k, s * 0.108, -0.02, 0.138), ring(k)]} r={0.0095} finish="belt" />}</Both>
      <Cable path={(k) => [ring(k), end(k)]} r={0.012} finish="belt" />
      <Carry at={(k) => ring(k)}><Bent points={[[0, 0.022, 0], [0.022, 0, 0], [0, -0.022, 0], [-0.022, 0, 0]]} closed r={0.006} finish="steel" tension={0.5} /></Carry>
    </>
  )
}

/** The padded belt, low around the back of the hips, drawn around the hip point, with a buckle at each end. */
const HALF: readonly V3[] = [[0.128, -0.02, 0.112], [0.163, 0, 0.055], [0.176, 0.018, -0.005], [0.15, 0.034, -0.066], [0.085, 0.044, -0.1]]
const AROUND: V3[] = [...HALF, [0, 0.046, -0.1], ...[...HALF].reverse().map(([x, y, z]): V3 => [-x, y, z])]
function Belt() {
  return (
    <>
      <Band points={AROUND} height={0.115} thick={0.028} />
      <Both>{(s) => <Bent key={s} points={[[s * 0.127, 0.015, 0.122], [s * 0.108, -0.02, 0.137], [s * 0.127, -0.055, 0.122]]} r={0.005} finish="steel" tension={0.4} />}</Both>
    </>
  )
}

export const demos = [defineDemo({
  id: 'belt_squat',
  name: { en: 'Belt squat', de: 'Gürtel-Kniebeuge', fr: 'Squat à la ceinture', ar: 'سكوات بالحزام' },
  phases: ['lower', 'stand'],
  tempo: { out: 1.9, hold: 0.25, back: 1.4, rest: 0.4 },
  view: 60,
  elevation: 10,
  bounds: [[-0.5, 0, -1.15], [0.5, 2.1, 0.72]],
  muscles: { quads: 1, glutes: 0.8, hamstrings: 0.3, adductors: 0.35 },
  pose: (k) => ({
    hips: hips(k),
    pelvis: { pitch: lean(k) },
    head: { pitch: lerpN(2, -14, k) },
    legs: { ...FEET, knee: [0.34, 0.2, 1] },
    arms: { hand: [GRIP_X, BAR[1], BAR[2]], axis: [1, 0, 0], palm: [0, -0.6, 1], elbow: [0.5, -1, -0.2] },
  }),
  expect: [
    { joint: 'knee', start: [0, 25], end: [95, 125] },
    { joint: 'hip', start: [0, 20], end: [95, 130] },
    { joint: 'trunk', start: [-3, 12], end: [15, 40] },
  ],
  Machine,
})]
