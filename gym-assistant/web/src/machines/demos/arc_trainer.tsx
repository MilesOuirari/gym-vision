import { Beam, Bent, Block, Both, Console, FloorBar, Handle, Pivot, Shift, Swing, Tube } from '../kit'
import { defineDemo, type FootOn, type HandOn, turned, type V3 } from '../demo'
import { add, sub } from '../../three/vec'
import { ahead, armsApart, bob, legsApart, outOf, Platform, Ring } from '../shared/cardio'

// Each foot plate hangs from two parallel swinging arms, so it sweeps along an arc and never tilts.
const PIVOT: V3 = [0, 1.02, 0.6]
const BEHIND = 0.26 // the second arm hangs this far in front of the first
const ARM = 0.66
const HALFWAY = 20
const REACH = 24
const angle = (t: number): number => HALFWAY + REACH * Math.cos(t * 2 * Math.PI)
const low = (a: number): V3 => turned(add(PIVOT, [0, -ARM, 0]), PIVOT, [1, 0, 0], -a)
/** From the lower end of the arm to the middle of the foot. */
const TO_FOOT: V3 = [0.125, -0.07, -0.85]
const TILT = -4
const foot = (t: number): FootOn => {
  const p = add(low(angle(t)), TO_FOOT)
  return { foot: p, forward: ahead(TILT), up: outOf(TILT), knee: [0.08, 0.25, 1] }
}
const swung = (t: number): number => HALFWAY - angle(t)
const GRIP: V3 = [0.25, 1.45, 0.42]
const hand = (t: number): HandOn => ({ hand: turned(GRIP, PIVOT, [1, 0, 0], swung(t)), axis: turned([0, 1, 0.1], [0, 0, 0], [1, 0, 0], swung(t)), palm: [-1, 0, 0.35], elbow: [0.55, -1, -0.25], r: 0.018 })

/** One side, drawn halfway through its swing. */
function Side({ s }: { s: 1 | -1 }) {
  const at = (t: number) => (s === 1 ? t : t + 0.5)
  const x = s * 0.21
  const end = low(HALFWAY)
  const second: V3 = add(PIVOT, [0, 0, BEHIND])
  const end2 = add(end, [0, 0, BEHIND])
  return (
    <>
      <Swing pivot={PIVOT} angle={(_, t) => swung(at(t))}>
        <Beam from={[x, PIVOT[1], PIVOT[2]]} to={[x, end[1], end[2]]} w={0.04} d={0.075} finish="accent" solid="ignore" />
        <Bent points={[[x, PIVOT[1], PIVOT[2]], [s * 0.24, 1.16, 0.58], [s * 0.25, 1.32, 0.43], [s * 0.25, 1.38, 0.413], [s * 0.25, 1.58, 0.433]]} r={0.018} finish="accent" />
        <Handle from={[s * 0.25, 1.36, 0.411]} to={[s * 0.25, 1.56, 0.431]} r={0.0205} />
      </Swing>
      <Swing pivot={second} angle={(_, t) => swung(at(t))}>
        <Beam from={[x, second[1], second[2]]} to={[x, end2[1], end2[2]]} w={0.04} d={0.06} finish="accent" solid="ignore" />
      </Swing>
      <Shift by={(_, t) => sub(low(angle(at(t))), end)}>
        <Beam from={[x, end2[1], end2[2] + 0.03]} to={[x, end[1], end[2] - 0.05]} w={0.05} d={0.07} finish="accent" solid="ignore" />
        <Beam from={[x, end[1], end[2] - 0.04]} to={[x, end[1] - 0.12, end[2] - 0.32]} w={0.05} d={0.06} finish="accent" solid="ignore" />
        <Beam from={[x, end[1] - 0.12, end[2] - 0.31]} to={[x, end[1] - 0.12, end[2] - 1.0]} w={0.05} d={0.06} finish="accent" solid="ignore" />
        {[end, end2].map((p, i) => <Tube key={i} from={[x - 0.032, p[1], p[2]]} to={[x + 0.032, p[1], p[2]]} r={0.028} finish="dark" solid="ignore" />)}
        <group position={add(end, [s * TO_FOOT[0], TO_FOOT[1], TO_FOOT[2]]) as [number, number, number]} rotation={[Math.PI / 2 - (TILT * Math.PI) / 180, 0, 0]}>
          <group rotation={[0, Math.PI, 0]}><Platform width={0.16} long={0.38} at={0.01} /></group>
        </group>
      </Shift>
    </>
  )
}

function Machine() {
  return (
    <>
      <FloorBar from={[-0.36, -0.62]} to={[0.36, -0.62]} />
      <FloorBar from={[-0.36, 1.12]} to={[0.36, 1.12]} />
      <Beam from={[0, 0.06, -0.62]} to={[0, 0.06, 1.12]} w={0.1} d={0.08} face={[0, 1, 0]} />
      <Block at={[0, 0.58, 0.86]} size={[0.28, 0.98, 0.5]} radius={0.12} finish="dark" name="housing" />
      <Both>{(s) => <group key={s}>
        <Tube from={[s * 0.1, 0.42, 0.88]} to={[s * 0.143, 0.42, 0.88]} r={0.17} finish="frame" solid="ignore" segments={48} />
        <Ring at={[s * 0.143, 0.42, 0.88]} r={0.17} tube={0.007} finish="accent" />
        <Tube from={[0, PIVOT[1], PIVOT[2]]} to={[s * 0.25, PIVOT[1], PIVOT[2]]} r={0.028} finish="frame" solid="ignore" />
        <Tube from={[0, PIVOT[1], PIVOT[2] + BEHIND]} to={[s * 0.25, PIVOT[1], PIVOT[2] + BEHIND]} r={0.024} finish="frame" solid="ignore" />
        <Pivot at={[s * 0.21, PIVOT[1], PIVOT[2]]} r={0.05} width={0.06} />
        <Pivot at={[s * 0.21, PIVOT[1], PIVOT[2] + BEHIND]} r={0.042} width={0.06} />
        <Side s={s} />
      </group>}</Both>
      <Block at={[0, PIVOT[1], 0.72]} size={[0.2, 0.13, 0.42]} radius={0.05} finish="frame" name="yoke" />
      <Beam from={[0, 1.0, 0.72]} to={[0, 1.42, 0.62]} w={0.12} d={0.08} />
      <Bent points={[[0.13, 1.27, 0.4], [0.14, 1.24, 0.53], [0.08, 1.23, 0.64], [-0.08, 1.23, 0.64], [-0.14, 1.24, 0.53], [-0.13, 1.27, 0.4]]} r={0.016} finish="touch" />
      <Console at={[0, 1.53, 0.61]} normal={[0, 0.5, -1]} size={[0.32, 0.25]} />
    </>
  )
}

export const demos = [defineDemo({
  id: 'arc_stride',
  name: { en: 'Arc trainer stride', de: 'Schritt am Arc-Trainer', fr: 'Foulée sur arc trainer', ar: 'الخطوة على جهاز القوس' },
  cycle: 1.35,
  phases: ['glide'],
  view: 64,
  bounds: [[-0.42, 0, -0.75], [0.42, 1.98, 1.2]],
  muscles: { glutes: 1, quads: 0.9, hamstrings: 0.75, calves: 0.4, abs: 0.3, front_delts: 0.3, biceps: 0.3, triceps: 0.3 },
  pose: (_, t) => {
    const c = Math.cos(t * 2 * Math.PI)
    return {
      hips: [0, bob(t, 1.166, 0.006, 0.25), -0.03],
      pelvis: { pitch: 5, yaw: -5 * c },
      spine: { yaw: 9 * c },
      head: { pitch: -3, yaw: -4 * c },
      legs: legsApart(foot, t),
      arms: armsApart(hand, t),
    }
  },
  expect: [
    { joint: 'knee', side: 'left', start: [50, 85], end: [5, 35] },
    { joint: 'knee', side: 'right', start: [5, 35], end: [50, 85] },
    { joint: 'hip', side: 'left', start: [45, 75], end: [-15, 15] },
    { joint: 'elbow', side: 'left', start: [75, 115], end: [15, 55] },
    { joint: 'trunk', start: [0, 12], end: [0, 12] },
  ],
  Machine,
})]
