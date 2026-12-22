import { Beam, Bent, Block, Both, Carry, Console, FloorBar, Handle, Pivot, Swing, Tube } from '../kit'
import { defineDemo, type FootOn, type HandOn, opposite, turned, type V3 } from '../demo'
import { armsApart, legsApart, Platform, Ring } from '../shared/cardio'

// Each pedal rides on a crank that turns across the machine: in and up, then out and down like a skating push.
const CRANK: V3 = [0.205, 0.33, 0.4]
const R = 0.105
/** t = 0: the left foot high and close in; half a turn later it is out and low. */
const pin = (t: number): V3 => {
  const a = t * 2 * Math.PI - 0.85
  return [CRANK[0] + Math.sin(a) * R, CRANK[1] + Math.cos(a) * R, CRANK[2]]
}
const OUT = 0.14
const foot = (t: number): FootOn => {
  const p = pin(t)
  return { foot: [p[0], p[1] + 0.05, 0.0], forward: [OUT, 0, 1], up: [0, 1, 0], knee: [0.12, 0.2, 1] }
}
const PIVOT: V3 = [0, 0.86, 0.52]
/** The levers go forward while the leg on the same side comes in, and back with its push. */
const swung = (t: number): number => 15 * Math.cos(t * 2 * Math.PI + Math.PI)
const GRIP: V3 = [0.25, 1.39, 0.4]
const hand = (t: number): HandOn => ({ hand: turned(GRIP, PIVOT, [1, 0, 0], swung(t)), axis: turned([0.05, 1, 0.1], [0, 0, 0], [1, 0, 0], swung(t)), palm: [-1, 0, 0.35], elbow: [0.55, -1, -0.25], r: 0.018 })

function Machine() {
  return (
    <>
      <FloorBar from={[-0.42, -0.34]} to={[0.42, -0.34]} />
      <FloorBar from={[-0.42, 0.84]} to={[0.42, 0.84]} />
      <Beam from={[0, 0.06, -0.34]} to={[0, 0.06, 0.84]} w={0.12} d={0.08} face={[0, 1, 0]} />
      <Block at={[0, 0.36, 0.6]} size={[0.74, 0.5, 0.32]} radius={0.12} finish="dark" name="housing" />
      <Both>{(s) => <group key={s}>
        <Tube from={[s * CRANK[0], CRANK[1], 0.43]} to={[s * CRANK[0], CRANK[1], 0.445]} r={0.16} finish="frame" solid="ignore" segments={48} />
        <Ring at={[s * CRANK[0], CRANK[1], 0.432]} axis={[0, 0, 1]} r={0.16} tube={0.008} finish="accent" />
        <Swing pivot={[s * CRANK[0], CRANK[1], CRANK[2]]} axis={[0, 0, 1]} angle={(_, t) => -s * t * 360}>
          <Beam from={[s * CRANK[0], CRANK[1], 0.415]} to={[s * pin(s === 1 ? 0 : 0.5)[0], pin(s === 1 ? 0 : 0.5)[1], 0.415]} w={0.05} d={0.026} finish="steel" solid="ignore" />
          <Tube from={[s * CRANK[0], CRANK[1], 0.39]} to={[s * CRANK[0], CRANK[1], 0.45]} r={0.036} finish="steel" solid="ignore" />
        </Swing>
        <Carry at={(_, t) => { const p = pin(s === 1 ? t : opposite(t)); return [s * p[0], p[1], 0] }}>
          <Tube from={[0, 0, 0.405]} to={[0, 0, 0.36]} r={0.03} finish="dark" solid="ignore" />
          <Beam from={[0, -0.005, 0.39]} to={[0, -0.005, -0.12]} w={0.06} d={0.05} face={[0, 1, 0]} finish="accent" solid="ignore" />
        </Carry>
        <Carry at={(_, t) => { const p = foot(s === 1 ? t : opposite(t)).foot; return [s * p[0], p[1], p[2]] }} along={() => [s * OUT, 0, 1]} front={() => [0, 1, 0]}>
          <Platform width={0.17} long={0.37} at={0.01} />
        </Carry>
        <Tube from={[0, PIVOT[1], PIVOT[2]]} to={[s * 0.24, PIVOT[1], PIVOT[2]]} r={0.026} finish="frame" solid="ignore" />
        <Pivot at={[s * 0.24, PIVOT[1], PIVOT[2]]} r={0.045} width={0.06} />
        <Swing pivot={PIVOT} angle={(_, t) => swung(s === 1 ? t : opposite(t))}>
          <Beam from={[s * 0.24, PIVOT[1], PIVOT[2]]} to={[s * 0.24, 0.52, 0.52]} w={0.035} d={0.05} finish="accent" solid="ignore" />
          <Bent points={[[s * 0.24, PIVOT[1], PIVOT[2]], [s * 0.24, 1.08, 0.5], [s * 0.247, 1.24, 0.392], [s * 0.25, 1.3, 0.394], [s * 0.257, 1.5, 0.414]]} r={0.018} finish="accent" />
          <Handle from={[s * 0.249, 1.27, 0.391]} to={[s * 0.256, 1.47, 0.411]} r={0.0205} />
        </Swing>
      </group>}</Both>
      <Beam from={[0, 0.5, 0.62]} to={[0, 1.36, 0.56]} w={0.13} d={0.1} />
      <Bent points={[[0.13, 1.16, 0.34], [0.14, 1.14, 0.47], [0.08, 1.13, 0.58], [-0.08, 1.13, 0.58], [-0.14, 1.14, 0.47], [-0.13, 1.16, 0.34]]} r={0.016} finish="touch" />
      <Console at={[0, 1.48, 0.54]} normal={[0, 0.5, -1]} size={[0.32, 0.25]} />
    </>
  )
}

export const demos = [defineDemo({
  id: 'lateral_stride',
  name: { en: 'Lateral stride', de: 'Seitlicher Schritt', fr: 'Foulée latérale', ar: 'الخطوة الجانبية' },
  cycle: 1.3,
  phases: ['glide'],
  view: 152,
  bounds: [[-0.5, 0, -0.45], [0.5, 1.95, 0.92]],
  muscles: { glutes: 1, abductors: 1, adductors: 0.8, quads: 0.9, hamstrings: 0.4, calves: 0.4, abs: 0.35, biceps: 0.3, triceps: 0.3 },
  pose: (_, t) => ({
    hips: [0.03 * Math.sin(t * 2 * Math.PI - 0.85), 1.185, -0.09],
    pelvis: { pitch: 10 },
    spine: { pitch: 2 },
    head: { pitch: -8 },
    legs: legsApart(foot, t),
    arms: armsApart(hand, t),
  }),
  expect: [
    { joint: 'knee', side: 'left', start: [60, 95], end: [15, 45] },
    { joint: 'knee', side: 'right', start: [15, 45], end: [60, 95] },
    { joint: 'hip_out', side: 'left', start: [-5, 15], end: [6, 25] },
    { joint: 'trunk', start: [5, 20], end: [5, 20] },
  ],
  Machine,
})]
