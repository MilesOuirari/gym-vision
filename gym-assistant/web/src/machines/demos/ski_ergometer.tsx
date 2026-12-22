import { Beam, Block, Both, Cable, Carry, Console, FloorBar, Handle, Pulley, Tube } from '../kit'
import { defineDemo, lerpN, mixV, type V3 } from '../demo'
import { DEG } from '../../three/vec'
import { feetOn } from '../shared/body'
import { Fan, pulse } from '../shared/cardio'

// One pull: the trunk drops first, the arms follow; the way back up is slower.
const drop = (t: number): number => pulse(t, 0.03, 0.4, 0.5, 1.03)
const pull = (t: number): number => pulse(t, 0.08, 0.45, 0.5, 0.98)

/** The left hand on its way from just above the eyes, down in front, to beside the thigh. */
const WAY: readonly V3[] = [[0.17, 1.79, 0.34], [0.19, 1.42, 0.62], [0.26, 0.8, 0.72], [0.285, 0.625, -0.13]]
const hand = (t: number): V3 => {
  const u = pull(t)
  const a = mixV(WAY[0], WAY[1], u), b = mixV(WAY[1], WAY[2], u), c = mixV(WAY[2], WAY[3], u)
  return mixV(mixV(a, b, u), mixV(b, c, u), u)
}
/** The cord runs up into the pulley: the handle lies across it. */
const HEAD: V3 = [0.13, 2.08, 0.56]

function Machine() {
  return (
    <>
      <Block at={[0, 0.03, 0.3]} size={[0.66, 0.05, 1.16]} radius={0.015} finish="dark" name="platform" />
      <Block at={[0, 0.057, 0.06]} size={[0.6, 0.006, 0.62]} radius={0.002} finish="mat" solid="ignore" />
      <FloorBar from={[-0.36, 0.86]} to={[0.36, 0.86]} />
      <Both>{(s) => <group key={s}>
        <Beam from={[s * 0.07, 0.05, 0.74]} to={[s * 0.07, 2.14, 0.74]} w={0.04} d={0.08} />
        <Beam from={[s * 0.07, 0.05, 0.84]} to={[s * 0.07, 0.62, 0.76]} w={0.03} d={0.05} finish="steel" />
        <Beam from={[s * 0.07, 2.11, 0.76]} to={[s * HEAD[0], 2.13, 0.57]} w={0.035} d={0.05} face={[0, 1, 0]} />
        <Pulley at={HEAD.map((v, i) => (i === 0 ? s * v : v)) as unknown as V3} r={0.045} />
        <Cable path={(_, t) => { const h = hand(t); return [[s * HEAD[0], HEAD[1] - 0.02, HEAD[2] - 0.045], [s * h[0], h[1], h[2]]] }} r={0.005} finish="touch" />
        <Tube from={[s * HEAD[0], 2.08, 0.6]} to={[s * 0.05, 0.95, 0.68]} r={0.004} finish="touch" solid="ignore" />
        <Carry at={(_, t) => { const h = hand(t); return [s * h[0], h[1], h[2]] }} along={() => [1, 0, 0]}>
          <Handle from={[0, -0.065, 0]} to={[0, 0.065, 0]} r={0.0165} />
          <Tube from={[0, -0.072, 0]} to={[0, -0.062, 0]} r={0.026} finish="dark" solid="ignore" />
          <Tube from={[0, 0.062, 0]} to={[0, 0.072, 0]} r={0.026} finish="dark" solid="ignore" />
        </Carry>
      </group>}</Both>
      <Beam from={[-0.11, 2.13, 0.74]} to={[0.11, 2.13, 0.74]} w={0.06} d={0.06} />
      <Block at={[0, 0.86, 0.71]} size={[0.19, 0.24, 0.12]} radius={0.03} finish="dark" name="drive housing" />
      <Fan at={[0, 0.5, 0.63]} r={0.27} width={0.13} axis="z" turns={3} blades={10} />
      <Beam from={[-0.2, 0.5, 0.73]} to={[0.2, 0.5, 0.73]} w={0.05} d={0.04} />
      <Tube from={[0.16, 0.7, 0.62]} to={[0.24, 0.79, 0.6]} r={0.01} finish="red" />
      <Tube from={[0, 1.36, 0.72]} to={[0, 1.4, 0.6]} r={0.014} />
      <Beam from={[-0.08, 1.36, 0.72]} to={[0.08, 1.36, 0.72]} w={0.04} d={0.03} />
      <Console at={[0, 1.42, 0.58]} normal={[0, 0.1, -1]} size={[0.19, 0.16]} />
    </>
  )
}

export const demos = [defineDemo({
  id: 'double_pole',
  name: { en: 'Double-pole ski pull', de: 'Doppelstockzug am SkiErg', fr: 'Double poussée au SkiErg', ar: 'سحب التزلج بالذراعين' },
  cycle: 2.1,
  phases: ['pull'],
  view: 78,
  bounds: [[-0.4, 0, -0.42], [0.4, 2.2, 0.95]],
  muscles: { lats: 1, triceps: 0.85, abs: 0.9, front_delts: 0.4, rear_delts: 0.5, glutes: 0.5, hamstrings: 0.5, quads: 0.35, lower_back: 0.4, forearms: 0.4 },
  pose: (_, t) => {
    const d = drop(t)
    const turn = lerpN(45, 190, pull(t)) * DEG // the palm: forward and down at the top, back at the thighs
    return {
      hips: [0, lerpN(0.985, 0.93, d), lerpN(-0.03, -0.2, d)],
      pelvis: { pitch: lerpN(3, 44, d) },
      spine: { pitch: lerpN(2, 14, d) },
      head: { pitch: lerpN(-4, -26, d) },
      legs: feetOn(0.13, 0.03, 8, 0.06),
      arms: { hand: hand(t), axis: [1, 0, 0], palm: [0, -Math.sin(turn), Math.cos(turn)], elbow: [lerpN(0.7, 0.5, pull(t)), -1, lerpN(0.1, -1, pull(t))], r: 0.0165 },
    }
  },
  expect: [
    { joint: 'shoulder', start: [95, 140], end: [-5, 40] },
    { joint: 'elbow', start: [60, 100], end: [5, 45] },
    { joint: 'hip', start: [0, 25], end: [55, 85] },
    { joint: 'trunk', start: [0, 12], end: [38, 62] },
    { joint: 'knee', start: [5, 25], end: [15, 45] },
  ],
  Machine,
})]
