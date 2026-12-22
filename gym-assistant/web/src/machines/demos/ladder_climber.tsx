import { Beam, Bent, Block, Both, Cable, Carry, Console, FloorBar, Pulley, Tube } from '../kit'
import { defineDemo, type FootOn, type HandOn, type V3 } from '../demo'
import { mid } from '../../three/vec'
import { ahead, armsApart, legsApart, loopPath, outOf, Riders, Ring } from '../shared/cardio'

// An endless loop of rungs on a frame rising at 40 degrees. The climber stays in place; the rungs come down.
const SLOPE = 40
const SPACE = 0.28
const COUNT = 16
const D = ahead(SLOPE)
const N = outOf(SLOPE)
/** The rungs' own space: `s` up along the ladder, `n` out of it toward the climber. */
const ORIGIN: V3 = [0, 0.98, 0.42]
const lad = (s: number, n = 0): V3 => [0, ORIGIN[1] + D[1] * s + N[1] * n, ORIGIN[2] + D[2] * s + N[2] * n]
const ROLL = 0.11
const HALF = (COUNT * SPACE - 2 * Math.PI * ROLL) / 4
const pts: [number, number][] = []
for (let i = 0; i <= 40; i++) pts.push([HALF - (i / 40) * 2 * HALF, 0])
for (let i = 1; i < 16; i++) { const a = (i / 16) * Math.PI; pts.push([-HALF - Math.sin(a) * ROLL, -ROLL + Math.cos(a) * ROLL]) }
for (let i = 0; i <= 40; i++) pts.push([-HALF + (i / 40) * 2 * HALF, -2 * ROLL])
for (let i = 1; i < 16; i++) { const a = (i / 16) * Math.PI; pts.push([HALF + Math.sin(a) * ROLL, -ROLL - Math.cos(a) * ROLL]) }
const PATH = loopPath(pts.map(([s, n]) => { const p = lad(s, n); return [p[1], p[2]] as const }))
const TRAVEL = 2 * SPACE
const RUNG = 0.019

/** Where a rung is `HALF - s` along the loop: the holds have to fall on rungs at t = 0. */
const onRung = (near: number): number => HALF - Math.round((HALF - near) / SPACE) * SPACE
const DUTY = 0.62
/** A hand or foot riding a rung down, then reaching over the next one to the one above. Gives place along and out of the ladder. */
const reachUp = (time: number, land: number, lift: number): { s: number; n: number; u: number } => {
  const t = time - Math.floor(time)
  const s = land - TRAVEL * t
  if (t <= DUTY) return { s, n: 0, u: -1 }
  const u = (t - DUTY) / (1 - DUTY)
  const e = u * u * u * (10 - 15 * u + 6 * u * u)
  return { s: s + TRAVEL * e, n: lift * Math.sin(Math.PI * u) ** 2, u }
}
const FOOT_LAND = onRung(-0.45)
const HAND_LAND = onRung(0.67)
const foot = (t: number): FootOn => {
  const { s, n, u } = reachUp(t, FOOT_LAND, 0.11)
  const p = lad(s, RUNG + n)
  const tilt = -20 - 16 * (u < 0 ? 0 : Math.sin(Math.PI * u) ** 2)
  return { foot: [0.12, p[1], p[2]], at: 'ball', forward: ahead(tilt), up: outOf(tilt), knee: [0.35, 0.3, 1] }
}
/** Opposite hand and foot move together: the left hand half a turn after the left foot. */
const hand = (t: number): HandOn => {
  const { s, n, u } = reachUp(t + 0.5, HAND_LAND, 0.1)
  const p = lad(s, n)
  return { hand: [0.17, p[1], p[2]], axis: [1, 0, 0], palm: [0, -0.82, -0.4], elbow: [0.6, -1, -0.2], r: RUNG, close: u < 0 ? 1 : 1 - 0.75 * Math.sin(Math.PI * u) ** 2 }
}
const HIPS: V3 = lad(-0.035, 0.56)

function Machine() {
  const x = 0.33
  return (
    <>
      <Riders path={PATH} count={COUNT} travel={(t) => t * TRAVEL}>{() => (
        <>
          <Tube from={[-0.29, 0, 0]} to={[0.29, 0, 0]} r={RUNG} finish="wood" name="rung" />
          {[1, -1].map((s) => <Tube key={s} from={[s * 0.27, 0, 0]} to={[s * 0.3, 0, 0]} r={0.026} finish="dark" solid="ignore" />)}
        </>
      )}</Riders>
      <Both>{(s) => <group key={s}>
        <Beam from={[s * x, ...yz(lad(-HALF - 0.14, -ROLL))]} to={[s * x, ...yz(lad(HALF + 0.14, -ROLL))]} w={0.05} d={0.2} face={N} />
        <Beam from={[s * (x + 0.001), ...yz(lad(-HALF - 0.1, 0.0))]} to={[s * (x + 0.001), ...yz(lad(HALF + 0.1, 0.0))]} w={0.056} d={0.022} face={N} finish="accent" />
        <Beam from={[s * x, 0.04, 0.98]} to={[s * x, ...yz(lad(HALF * 0.62, -ROLL))]} w={0.06} d={0.07} />
        <Beam from={[s * x, 0.05, -0.66]} to={[s * x, 0.05, 1.12]} w={0.07} d={0.08} face={[0, 1, 0]} />
        <Beam from={[s * x, 0.06, -0.42]} to={[s * x, ...yz(lad(-HALF + 0.12, -ROLL))]} w={0.06} d={0.07} />
        <Bent points={[[s * 0.37, ...yz(lad(-0.05, 0.02))], [s * 0.38, ...yz(lad(0.02, 0.18))], [s * 0.38, ...yz(lad(0.16, 0.24))], [s * 0.38, ...yz(lad(0.72, 0.24))], [s * 0.38, ...yz(lad(0.84, 0.18))], [s * 0.37, ...yz(lad(0.88, 0.02))]]} r={0.018} finish="touch" />
      </group>}</Both>
      <FloorBar from={[-0.4, -0.66]} to={[0.4, -0.66]} />
      <FloorBar from={[-0.4, 1.12]} to={[0.4, 1.12]} />
      {[-HALF, HALF].map((s) => <Tube key={s} from={[-x, ...yz(lad(s, -ROLL))]} to={[x, ...yz(lad(s, -ROLL))]} r={0.05} finish="dark" solid="ignore" />)}
      <Bent points={[[-x, ...yz(lad(HALF + 0.12, -ROLL))], [-0.3, ...yz(lad(HALF + 0.16, 0.12))], [0.3, ...yz(lad(HALF + 0.16, 0.12))], [x, ...yz(lad(HALF + 0.12, -ROLL))]]} r={0.02} />
      <Console at={lad(HALF + 0.16, 0.2)} normal={[0, 0.55, -1]} size={[0.24, 0.16]} />
      <Block at={[0, 0.2, 0.98]} size={[0.4, 0.26, 0.16]} radius={0.04} finish="dark" name="brake" />
      <Tube from={[-x, 0.2, 0.98]} to={[x, 0.2, 0.98]} r={0.02} finish="steel" solid="ignore" />
      <Carry at={(_, __, s) => (s ? mid(s.joints.left_hip as V3, s.joints.right_hip as V3) : HIPS)} along={() => ahead(90 - PITCH)} front={() => outOf(90 - PITCH).map((v) => -v) as unknown as V3}>
        <group position={[0, 0.075, -0.012]} scale={[1.14, 1, 0.8]}>
          {[-0.022, -0.008, 0.008, 0.022].map((y) => <Ring key={y} at={[0, y, 0]} axis={[0, 1, 0]} r={0.147} tube={0.011} finish="belt" />)}
        </group>
        <Block at={[0, 0.075, 0.112]} size={[0.07, 0.05, 0.02]} radius={0.006} finish="steel" solid="ignore" />
      </Carry>
      <Cable path={(_, __, s) => { const h = s ? mid(s.joints.left_hip as V3, s.joints.right_hip as V3) : HIPS; const a = ahead(90 - PITCH), f = outOf(90 - PITCH); return [[0, h[1] + a[1] * 0.075 - f[1] * 0.118, h[2] + a[2] * 0.075 - f[2] * 0.118], lad(-0.62, -0.02 - ROLL)] }} r={0.006} finish="red" />
      <Pulley at={lad(-0.62, -0.03 - ROLL)} r={0.035} />
      <Tube from={[-x, ...yz(lad(-0.62, -0.03 - ROLL))]} to={[x, ...yz(lad(-0.62, -0.03 - ROLL))]} r={0.013} finish="steel" solid="ignore" />
    </>
  )
}
const yz = (p: V3): [number, number] => [p[1], p[2]]
const PITCH = 49

export const demos = [defineDemo({
  id: 'climb',
  name: { en: 'Ladder climbing', de: 'Klettern auf der Endlosleiter', fr: 'Grimper à l’échelle sans fin', ar: 'تسلق السلم المتحرك' },
  cycle: 1.35,
  phases: ['climb'],
  view: 108,
  bounds: [[-0.44, 0, -0.78], [0.44, 1.98, 1.3]],
  muscles: { quads: 1, glutes: 0.95, lats: 0.7, front_delts: 0.7, hamstrings: 0.6, calves: 0.5, abs: 0.5, forearms: 0.4, biceps: 0.4 },
  pose: (_, t) => ({
    hips: [0, HIPS[1] + 0.008 * Math.cos(t * 4 * Math.PI), HIPS[2]],
    pelvis: { pitch: PITCH },
    head: { pitch: -34 },
    legs: legsApart(foot, t),
    arms: armsApart(hand, t),
  }),
  expect: [
    { joint: 'knee', side: 'left', start: [65, 105], end: [10, 45] },
    { joint: 'knee', side: 'right', start: [10, 45], end: [65, 105] },
    { joint: 'elbow', side: 'right', start: [15, 60], end: [50, 95] },
    { joint: 'trunk', start: [42, 60], end: [42, 60] },
    { joint: 'spine', start: [-6, 10], end: [-6, 10] },
  ],
  Machine,
})]
