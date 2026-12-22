import { Beam, Bent, Block, Both, Cable, Console, FloorBar, Handle, Pivot, Pulley, Swing, Tube } from '../kit'
import { defineDemo, type FootOn, type HandOn, mirrorX, turned, type V3 } from '../demo'
import { addScaled, distance } from '../../three/vec'
import { ahead, FollowFeet, joint2, Link, mirrorFoot, outOf, Platform, rise, Ring } from '../shared/cardio'

// The foot bars are only hung up: in front on the arm levers, behind on a strap over a pulley.
// So the stride is free: three strides here go from a long run to a short stair step and back.
const STRIDES = 3
const PIVOT: V3 = [0, 1.02, 0.66]
const LOWER = 0.66
const long = (t: number): number => 0.5 + 0.5 * Math.cos(t * 2 * Math.PI)
/** Point of the bar under the middle of the foot. `off` 0.5 for the right leg. t = 0: left foot high, coming forward. */
const hang = (t: number, off: number): V3 => {
  const a = (t * STRIDES + off) * 2 * Math.PI
  const l = long(t)
  return [0, 0.375 + (0.115 - 0.045 * l) * Math.cos(a), -0.02 + (0.05 + 0.2 * l) * Math.cos(a - 1.05)]
}
const BAR = distance(hang(0.25, 0), [0, 0.38, 0.72])
const end = (t: number, off: number): V3 => joint2(hang(t, off), BAR, PIVOT, LOWER)
const slope = (t: number, off: number): number => rise(hang(t, off), end(t, off))
const tail = (t: number, off: number): V3 => addScaled(hang(t, off), ahead(slope(t, off)), -0.3)
const lever = (t: number, off: number): number => rise(PIVOT, end(t, off))
/** The levers are drawn hanging straight down. */
const swung = (t: number, off: number): number => -(lever(t, off) + 90)

const foot = (off: number) => (t: number): FootOn => {
  const d = slope(t, off)
  const p = addScaled(hang(t, off), outOf(d), 0.07)
  return { foot: [0.12, p[1], p[2]], forward: ahead(d * 0.6 - 5), up: outOf(d * 0.6 - 5), heel: 'free', knee: [0.08, 0.25, 1] }
}
const GRIP: V3 = [0.25, 1.5, 0.462]
const hand = (t: number, off: number): HandOn => ({
  hand: turned(GRIP, PIVOT, [1, 0, 0], swung(t, off)), axis: turned([0, 1, 0.1], [0, 0, 0], [1, 0, 0], swung(t, off)), palm: [-1, 0, 0.35], elbow: [0.5, -1, -0.25], r: 0.018,
})
const flip = (h: HandOn): HandOn => ({ ...h, hand: mirrorX(h.hand), axis: mirrorX(h.axis), palm: mirrorX(h.palm), elbow: h.elbow && mirrorX(h.elbow) })
const WHEEL: V3 = [0.35, 1.2, -0.3]

function Side({ s }: { s: 1 | -1 }) {
  const off = s === 1 ? 0 : 0.5
  const x = s * 0.21
  return (
    <>
      <Swing pivot={PIVOT} angle={(_, t) => swung(t, off)}>
        <Beam from={[x, PIVOT[1], PIVOT[2]]} to={[x, PIVOT[1] - LOWER, PIVOT[2]]} w={0.04} d={0.07} finish="accent" solid="ignore" />
        <Bent points={[[x, PIVOT[1], PIVOT[2]], [s * 0.24, 1.16, 0.63], [s * 0.25, 1.32, 0.47], [s * 0.25, 1.39, 0.453], [s * 0.25, 1.64, 0.478]]} r={0.018} finish="accent" />
        <Handle from={[s * 0.25, 1.4, 0.454]} to={[s * 0.25, 1.62, 0.476]} r={0.0205} />
        <Tube from={[x - 0.032, PIVOT[1] - LOWER, PIVOT[2]]} to={[x + 0.032, PIVOT[1] - LOWER, PIVOT[2]]} r={0.028} finish="dark" solid="ignore" />
      </Swing>
      <Link from={(t) => tail(t, off)} to={(t) => end(t, off)} x={x} w={0.045} d={0.06} />
      <Cable r={0.011} finish="belt" path={(_, t) => { const p = tail(t, off); return [[s * WHEEL[0], WHEEL[1], WHEEL[2] - 0.055], [s * 0.35, p[1] + 0.05, p[2] + 0.02]] }} />
      <Cable r={0.02} finish="accent" path={(_, t) => { const p = tail(t, off); return [[s * 0.2, p[1], p[2] + 0.02], [s * 0.36, p[1] + 0.03, p[2] + 0.02], [s * 0.35, p[1] + 0.1, p[2] + 0.02]] }} />
    </>
  )
}

function Machine() {
  return (
    <>
      <Both>{(s) => <group key={s}>
        <Bent points={[[s * 0.38, 0.05, -0.74], [s * 0.38, 0.7, -0.62], [s * 0.38, 1.18, -0.5], [s * 0.38, 1.29, -0.36], [s * 0.37, 1.3, -0.1], [s * 0.33, 1.22, 0.45], [s * 0.2, 1.12, 0.78]]} r={0.036} tension={0.3} />
        <Beam from={[s * 0.38, 0.045, -0.82]} to={[s * 0.3, 0.045, 0.98]} w={0.08} d={0.07} face={[0, 1, 0]} />
        <Pulley at={[s * WHEEL[0], WHEEL[1], WHEEL[2]]} r={0.055} />
        <Tube from={[s * 0.34, WHEEL[1], WHEEL[2]]} to={[s * 0.385, WHEEL[1] + 0.07, WHEEL[2]]} r={0.014} finish="steel" solid="ignore" />
        <Tube from={[s * 0.1, 0.42, 0.9]} to={[s * 0.153, 0.42, 0.9]} r={0.17} finish="frame" solid="ignore" segments={48} />
        <Ring at={[s * 0.153, 0.42, 0.9]} r={0.17} tube={0.007} finish="accent" />
        <Tube from={[0, PIVOT[1], PIVOT[2]]} to={[s * 0.25, PIVOT[1], PIVOT[2]]} r={0.028} finish="frame" solid="ignore" />
        <Pivot at={[s * 0.21, PIVOT[1], PIVOT[2]]} r={0.05} width={0.06} />
        <Side s={s} />
      </group>}</Both>
      <FloorBar from={[-0.42, -0.78]} to={[0.42, -0.78]} />
      <FloorBar from={[-0.36, 0.98]} to={[0.36, 0.98]} />
      <Block at={[0, 0.6, 0.88]} size={[0.3, 1.08, 0.36]} radius={0.12} finish="dark" name="housing" />
      <Beam from={[0, 0.98, 0.76]} to={[0, 1.44, 0.68]} w={0.13} d={0.09} />
      <Bent points={[[0.13, 1.28, 0.44], [0.14, 1.25, 0.58], [0.08, 1.24, 0.7], [-0.08, 1.24, 0.7], [-0.14, 1.25, 0.58], [-0.13, 1.28, 0.44]]} r={0.016} finish="touch" />
      <Console at={[0, 1.56, 0.67]} normal={[0, 0.5, -1]} size={[0.34, 0.26]} />
      <FollowFeet foot={foot(0)} right={(t) => mirrorFoot(foot(0.5)(t))}>{(s) => <>
        <Platform width={0.16} long={0.38} at={0.01} />
        <Block at={[-s * 0.06, 0, -0.05]} size={[0.13, 0.12, 0.04]} radius={0.01} finish="accent" solid="ignore" name="bracket" />
      </>}</FollowFeet>
    </>
  )
}

export const demos = [defineDemo({
  id: 'free_stride',
  name: { en: 'Free stride, long to short', de: 'Freier Schritt, lang bis kurz', fr: 'Foulée libre, longue à courte', ar: 'خطوة حرة من طويلة إلى قصيرة' },
  cycle: 3.9,
  phases: ['glide'],
  view: 60,
  bounds: [[-0.46, 0, -0.86], [0.46, 1.98, 1.1]],
  muscles: { quads: 1, glutes: 0.95, hamstrings: 0.65, calves: 0.5, chest: 0.3, mid_back: 0.35, biceps: 0.3, triceps: 0.3, abs: 0.3 },
  pose: (_, t) => {
    const c = Math.cos(t * STRIDES * 2 * Math.PI - 1.05) * (0.25 + 0.75 * long(t))
    return {
      hips: [0, 1.262, -0.05],
      pelvis: { pitch: 5, yaw: -5 * c },
      spine: { yaw: 9 * c },
      head: { pitch: -3, yaw: -4 * c },
      legs: { left: foot(0)(t), right: mirrorFoot(foot(0.5)(t)) },
      arms: { left: hand(t, 0), right: flip(hand(t, 0.5)) },
    }
  },
  expect: [
    { joint: 'knee', side: 'left', start: [50, 90], end: [5, 35] },
    { joint: 'knee', side: 'right', start: [5, 40], end: [60, 100] },
    { joint: 'hip', side: 'left', start: [35, 70], end: [0, 30] },
    { joint: 'trunk', start: [0, 12], end: [0, 12] },
  ],
  Machine,
})]
