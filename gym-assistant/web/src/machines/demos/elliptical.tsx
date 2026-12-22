import { Beam, Bent, Block, Both, Console, FloorBar, Handle, Pivot, Swing, Tube } from '../kit'
import { defineDemo, type FootOn, type HandOn, turned, type V3 } from '../demo'
import { addScaled, distance } from '../../three/vec'
import { ahead, armsApart, bob, FollowFeet, joint2, legsApart, Link, outOf, Platform, rise, Ring } from '../shared/cardio'

// Rear crank → long foot bar → lower end of the arm lever: one linkage a side, half a turn apart.
const CRANK: V3 = [0, 0.36, -1.02]
const R = 0.205
const PIVOT: V3 = [0, 1.02, 0.7]
const LOWER = 0.72
const BAR = distance(CRANK, [0, 0.31, 0.66])
const FOOT_AT = 1.06

/** t = 0: the left foot high and coming forward (knee most bent); half a turn later it is low and pushing back. */
const START = 72
const pin = (t: number): V3 => addScaled(CRANK, ahead(START - t * 360), R)
const toe = (t: number): V3 => joint2(pin(t), BAR, PIVOT, LOWER)
const lever = (t: number): number => rise(PIVOT, toe(t))
const slope = (t: number): number => rise(pin(t), toe(t))
const X = 0.12
const foot = (t: number): FootOn => {
  const d = slope(t)
  const p = addScaled(addScaled(pin(t), ahead(d), FOOT_AT), outOf(d), 0.075)
  return { foot: [X, p[1], p[2]], forward: ahead(d - 7), up: outOf(d - 7), heel: 8 - 8 * Math.cos((t - 0.28) * 2 * Math.PI), knee: [0.08, 0.25, 1] }
}
const GRIP: V3 = [0.25, 1.5, 0.45]
const swung = (t: number): number => -(lever(t) - lever(0))
/** Grip in the middle of its travel, so that the lever's bend puts it there halfway. */
const spread = Array.from({ length: 48 }, (_, i) => swung(i / 48))
const MIDWAY = (Math.max(...spread) + Math.min(...spread)) / 2
const grip0 = turned(GRIP, PIVOT, [1, 0, 0], -MIDWAY)
const hand = (t: number): HandOn => ({
  hand: turned(grip0, PIVOT, [1, 0, 0], swung(t)), axis: turned([0.05, 1, 0.12], [0, 0, 0], [1, 0, 0], swung(t) - MIDWAY), palm: [-1, 0, 0.35], elbow: [0.55, -1, -0.25], r: 0.018,
})

/** +1 with the left foot in front. */
const ahead0 = (t: number): number => Math.cos((t - START / 360) * 2 * Math.PI)

function Side({ s }: { s: 1 | -1 }) {
  const at = (t: number) => (s === 1 ? t : t + 0.5)
  const bent = (p: V3): V3 => turned(p, PIVOT, [1, 0, 0], -MIDWAY)
  return (
    <>
      <Swing pivot={CRANK} angle={(_, t) => t * 360}>
        <Beam from={[s * 0.15, CRANK[1], CRANK[2]]} to={[s * 0.15, pin(at(0))[1], pin(at(0))[2]]} w={0.022} d={0.05} finish="steel" solid="ignore" />
        <Tube from={[s * 0.14, pin(at(0))[1], pin(at(0))[2]]} to={[s * 0.225, pin(at(0))[1], pin(at(0))[2]]} r={0.018} finish="steel" solid="ignore" />
      </Swing>
      <Link from={(t) => pin(at(t))} to={(t) => toe(at(t))} x={s * 0.2} w={0.045} d={0.06} />
      <Swing pivot={PIVOT} angle={(_, t) => swung(at(t)) - swung(at(0))}>
        <Swing pivot={PIVOT} angle={() => swung(at(0))}>
          <Beam from={[s * 0.25, PIVOT[1], PIVOT[2]]} to={[s * 0.25, toe(0)[1], toe(0)[2]]} w={0.04} d={0.06} finish="accent" solid="ignore" />
          <Tube from={[s * 0.17, toe(0)[1], toe(0)[2]]} to={[s * 0.27, toe(0)[1], toe(0)[2]]} r={0.026} finish="dark" solid="ignore" />
          <Bent points={[[s * 0.25, PIVOT[1], PIVOT[2]], bent([s * 0.25, 1.2, 0.64]), bent([s * 0.25, 1.36, 0.47]), bent([s * 0.25, 1.44, 0.443]), bent([s * 0.25, 1.64, 0.466])]} r={0.017} finish="accent" />
          <Handle from={bent([s * 0.247, 1.42, 0.44])} to={bent([s * 0.253, 1.62, 0.464])} r={0.0195} />
        </Swing>
      </Swing>
    </>
  )
}

function Machine() {
  return (
    <>
      <FloorBar from={[-0.32, -1.32]} to={[0.32, -1.32]} />
      <FloorBar from={[-0.32, 0.92]} to={[0.32, 0.92]} />
      <Beam from={[0, 0.06, -1.32]} to={[0, 0.06, 0.92]} w={0.1} d={0.08} face={[0, 1, 0]} />
      <Block at={[0, 0.4, CRANK[2] - 0.08]} size={[0.22, 0.62, 0.66]} radius={0.1} finish="dark" name="flywheel housing" />
      <Both>{(s) => <group key={s}>
        <Tube from={[s * 0.1, CRANK[1], CRANK[2]]} to={[s * 0.118, CRANK[1], CRANK[2]]} r={0.25} finish="frame" solid="ignore" segments={56} />
        <Ring at={[s * 0.118, CRANK[1], CRANK[2]]} r={0.25} tube={0.008} finish="accent" />
        <Tube from={[s * 0.1, CRANK[1], CRANK[2]]} to={[s * 0.17, CRANK[1], CRANK[2]]} r={0.04} finish="steel" solid="ignore" />
        <Tube from={[s * 0.03, PIVOT[1], PIVOT[2]]} to={[s * 0.28, PIVOT[1], PIVOT[2]]} r={0.026} finish="frame" solid="ignore" />
        <Pivot at={[s * 0.25, PIVOT[1], PIVOT[2]]} r={0.048} width={0.06} />
        <Side s={s} />
      </group>}</Both>
      <Beam from={[0, 0.08, 0.86]} to={[0, 1.4, 0.68]} w={0.11} d={0.1} />
      <Block at={[0, 0.22, 0.82]} size={[0.24, 0.32, 0.26]} radius={0.08} finish="dark" name="front cover" />
      <Bent points={[[0.13, 1.28, 0.42], [0.14, 1.25, 0.56], [0.09, 1.23, 0.67], [-0.09, 1.23, 0.67], [-0.14, 1.25, 0.56], [-0.13, 1.28, 0.42]]} r={0.016} finish="touch" />
      <Console at={[0, 1.52, 0.66]} normal={[0, 0.5, -1]} size={[0.3, 0.24]} />
      <FollowFeet foot={foot}>{(s) => <>
        <Platform width={0.15} long={0.38} at={0.01} />
        <Block at={[-s * 0.06, 0, -0.055]} size={[0.13, 0.12, 0.04]} radius={0.01} finish="accent" solid="ignore" name="bracket" />
      </>}</FollowFeet>
    </>
  )
}

export const demos = [defineDemo({
  id: 'stride',
  name: { en: 'Elliptical stride', de: 'Crosstrainer', fr: 'Foulée elliptique', ar: 'الخطوة البيضاوية' },
  cycle: 1.25,
  phases: ['glide'],
  view: 64,
  bounds: [[-0.4, 0, -1.4], [0.4, 2.05, 1.0]],
  muscles: { quads: 1, glutes: 0.9, hamstrings: 0.6, calves: 0.5, chest: 0.35, mid_back: 0.4, biceps: 0.35, triceps: 0.35, front_delts: 0.3 },
  pose: (_, t) => ({
    hips: [0, bob(t, 1.25, 0.008, 0.2), -0.05],
    pelvis: { pitch: 5, yaw: -5 * ahead0(t) },
    spine: { yaw: 9 * ahead0(t) },
    head: { pitch: -3, yaw: -4 * ahead0(t) },
    legs: legsApart(foot, t),
    arms: armsApart(hand, t),
  }),
  expect: [
    { joint: 'knee', side: 'left', start: [60, 90], end: [5, 35] },
    { joint: 'knee', side: 'right', start: [5, 35], end: [60, 90] },
    { joint: 'hip', side: 'left', start: [40, 65], end: [5, 30] },
    { joint: 'elbow', side: 'left', start: [70, 105], end: [60, 95] },
    { joint: 'trunk', start: [0, 12], end: [0, 12] },
  ],
  Machine,
})]
