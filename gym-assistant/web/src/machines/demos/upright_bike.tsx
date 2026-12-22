import { Beam, Bent, Both, Carry, Console, Cushion, FloorBar, Pivot, Swing, Tube, Block } from '../kit'
import { defineDemo, opposite, type V3 } from '../demo'

// Saddle at hip height, so the knee is still a little bent with the pedal at its lowest.
const HIPS: V3 = [0, 1.065, -0.2]
const CRANK: V3 = [0, 0.33, 0.1]
const R = 0.17
/** Middle of the left pedal's top; t = 0 is with it at the top, moving forward. */
const pedal = (t: number, x = 0.115): V3 => {
  const a = t * Math.PI * 2
  return [x, CRANK[1] + Math.cos(a) * R + 0.012, CRANK[2] + Math.sin(a) * R]
}
/** The foot tips a little: heel slightly down going over the top, up behind. */
const sole = (t: number): V3 => {
  const a = (-6 - 12 * Math.sin((t - 0.55) * Math.PI * 2)) * (Math.PI / 180)
  return [0.04, Math.sin(a), Math.cos(a)]
}
const top = (d: V3): V3 => [0, d[2], -d[1]]
const right = (v: V3): V3 => [-v[0], v[1], v[2]]

function Machine() {
  return (
    <>
      <FloorBar from={[-0.26, -0.44]} to={[0.26, -0.44]} />
      <FloorBar from={[-0.26, 0.6]} to={[0.26, 0.6]} />
      <Beam from={[0, 0.06, -0.44]} to={[0, 0.06, 0.6]} w={0.09} d={0.07} face={[0, 1, 0]} />
      <Block at={[0, 0.36, 0.2]} size={[0.11, 0.46, 0.62]} radius={0.05} finish="dark" name="housing" />
      <Tube from={[-0.062, 0.36, 0.3]} to={[0.062, 0.36, 0.3]} r={0.19} finish="frame" solid="ignore" segments={48} />
      <Beam from={[0, 0.5, -0.02]} to={[0, 0.92, -0.2]} w={0.045} d={0.06} finish="steel" />
      <Beam from={[0, 0.3, -0.05]} to={[0, 0.62, -0.075]} w={0.07} d={0.09} />
      <Cushion at={[0, HIPS[1] - 0.085, -0.2]} normal={[0, 1, 0]} long={[0, 0, 1]} size={[0.23, 0.17]} thick={0.06} name="saddle" />
      <Cushion at={[0, HIPS[1] - 0.092, -0.05]} normal={[0, 1, 0]} long={[0, 0, 1]} size={[0.075, 0.2]} thick={0.05} name="saddle nose" />
      <Beam from={[0, 0.5, 0.4]} to={[0, 1.18, 0.5]} w={0.07} d={0.08} />
      <Console at={[0, 1.32, 0.5]} normal={[0, 0.5, -1]} />
      <Bent points={[[0.24, 1.17, 0.2], [0.24, 1.17, 0.36], [0.16, 1.17, 0.48], [0, 1.16, 0.49], [-0.16, 1.17, 0.48], [-0.24, 1.17, 0.36], [-0.24, 1.17, 0.2]]} r={0.016} finish="touch" />
      <Pivot at={CRANK} r={0.05} width={0.13} />
      <Swing pivot={CRANK} angle={(_, t) => t * 360}>
        <Both>{(s) => <Beam key={s} from={[s * 0.075, CRANK[1], CRANK[2]]} to={[s * 0.075, CRANK[1] + s * R, CRANK[2]]} w={0.02} d={0.032} finish="steel" />}</Both>
      </Swing>
      <Both>{(s) => (
        <Carry key={s} at={(_, t) => { const p = pedal(s === 1 ? t : opposite(t)); return [s * p[0], p[1] - 0.012, p[2]] }} along={(_, t) => sole(s === 1 ? t : opposite(t))} front={(_, t) => top(sole(s === 1 ? t : opposite(t)))}>
          <Block at={[0, 0, 0]} size={[0.095, 0.1, 0.022]} radius={0.006} finish="touch" name="pedal" />
        </Carry>
      )}</Both>
    </>
  )
}

export const demos = [defineDemo({
  id: 'cycling',
  name: { en: 'Cycling, upright', de: 'Radfahren, aufrecht', fr: 'Vélo droit', ar: 'ركوب الدراجة العمودية' },
  cycle: 0.95,
  phases: ['pedal'],
  view: 72,
  bounds: [[-0.35, 0, -0.6], [0.35, 1.75, 0.75]],
  muscles: { quads: 1, glutes: 0.7, hamstrings: 0.5, calves: 0.5 },
  pose: (_, t) => ({
    hips: HIPS,
    pelvis: { pitch: 16 },
    spine: { pitch: 6 },
    head: { pitch: -12 },
    legs: {
      left: { foot: pedal(t), at: 'ball', forward: sole(t), up: top(sole(t)), knee: [0.05, 0.3, 1] },
      right: { foot: right(pedal(opposite(t))), at: 'ball', forward: right(sole(opposite(t))), up: top(sole(opposite(t))), knee: [-0.05, 0.3, 1] },
    },
    arms: { hand: [0.24, 1.17, 0.28], axis: [0, 0, 1], palm: [-0.5, -1, 0], elbow: [0.4, -1, -0.4] },
  }),
  expect: [{ joint: 'knee', start: [85, 120], end: [20, 45] }],
  Machine,
})]
