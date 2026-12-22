import { Bent, Block, Swing } from '../kit'
import { defineDemo, lerpN, turned, type V3 } from '../demo'
import { DEG } from '../../three/vec'
import { hipsUnder } from '../shared/weights'
import { feetOn } from '../shared/body'

// Tyre flip, the lift: chest low against the tyre, hands under its edge, arms straight. The legs
// and hips drive up and forward and the tyre tips about its far edge, to about hip height and on.
const NEAR = 0.1
const MAJOR = 0.44
const TUBE = 0.18
const OUTER = MAJOR + TUBE
const PIVOT: V3 = [0, 0.012, NEAR + 2 * OUTER]
const LIFT = 46
const up = (k: number): number => LIFT * k
/** The hands, under the near edge, going round with the tyre. */
const grip = (k: number): V3 => turned([0.29, 0.06, NEAR + 0.125], PIVOT, [1, 0, 0], up(k))
const pitch = (k: number): number => lerpN(58, 33, k)
/** Shoulders from the hands: nearly above them at the start, then leaning in behind them. */
const shoulders = (k: number): V3 => {
  const a = lerpN(-5, 46, k) * DEG
  const h = grip(k)
  return [0, h[1] + 0.615 * Math.cos(a), h[2] - 0.615 * Math.sin(a)]
}

const CENTRE: V3 = [0, TUBE + 0.005, NEAR + OUTER]
const ring = (y: number, r: number): V3[] => Array.from({ length: 16 }, (_, i) => {
  const a = (i / 16) * Math.PI * 2
  return [CENTRE[0] + Math.cos(a) * r, y, CENTRE[2] + Math.sin(a) * r]
})

/** A truck tyre lying flat: a fat ring with a steel wheel seat inside and chevrons of tread. */
function Tyre() {
  return (
    <group>
      <Bent points={ring(CENTRE[1], MAJOR)} r={TUBE} finish="rubber" closed tension={0.5} segments={140} />
      {[TUBE * 2 - 0.004, 0.012].map((y) => <Bent key={y} points={ring(y, MAJOR - 0.12)} r={0.012} finish="dark" closed tension={0.5} segments={90} />)}
      <Bent points={ring(TUBE * 2 + 0.003, MAJOR + 0.02)} r={0.006} finish="dark" closed tension={0.5} segments={90} />
      {Array.from({ length: 22 }, (_, i) => {
        const a = (i / 22) * 360
        const c = Math.cos(a * DEG), s = Math.sin(a * DEG)
        return [1, -1].map((v) => (
          <Block key={`${i} ${v}`} at={[CENTRE[0] + c * (OUTER - 0.008), CENTRE[1] + v * 0.062, CENTRE[2] + s * (OUTER - 0.008)]} size={[0.035, 0.12, 0.065]} rot={[v * 24, -a, 0]} radius={0.01} finish="dark" solid="ignore" />
        ))
      })}
    </group>
  )
}

/** A sledgehammer lying ready for the other drill. */
function Hammer() {
  return (
    <group position={[-1.0, 0, 0.35]}>
      <Bent points={[[0, 0.06, -0.55], [0, 0.06, 0.3]]} r={0.022} finish="wood" />
      <Block at={[0, 0.065, 0.34]} size={[0.24, 0.11, 0.11]} radius={0.02} finish="iron" />
    </group>
  )
}

function Machine() {
  return (
    <>
      <Block at={[0, -0.005, 0.5]} size={[1.7, 0.012, 2.3]} radius={0.003} finish="mat" solid="ignore" name="floor" />
      <Swing pivot={PIVOT} angle={up}><Tyre /></Swing>
      <Hammer />
    </>
  )
}

export const demos = [defineDemo({
  id: 'tyre_flip',
  name: { en: 'Tyre flip (the drive)', de: 'Reifenflip (der Antrieb)', fr: 'Retournement de pneu (la poussée)', ar: 'قلب الإطار (مرحلة الدفع)' },
  phases: ['lift', 'lower'],
  tempo: { out: 1.5, hold: 0.25, back: 1.8, rest: 0.5 },
  view: 100,
  path: false,
  bounds: [[-1.3, 0, -0.75], [0.75, 1.8, 1.7]],
  muscles: { glutes: 1, quads: 1, hamstrings: 0.8, mid_back: 0.7, front_delts: 0.4 },
  pose: (k) => ({
    hips: hipsUnder(shoulders(k), pitch(k)),
    pelvis: { pitch: pitch(k) },
    head: { pitch: lerpN(-30, -18, k) },
    legs: { ...feetOn(0.24, -0.16, 14), at: 'ball', heel: 'free', knee: [0.45, 0.1, 1] },
    arms: { hand: grip(k), axis: [1, 0, 0], palm: [0, 1, 0.4], close: 0.55, elbow: [0.6, -0.3, -1] },
  }),
  expect: [
    { joint: 'knee', start: [90, 135], end: [0, 35] },
    { joint: 'trunk', start: [45, 70], end: [15, 40] },
    { joint: 'elbow', start: [0, 35], end: [0, 35] },
  ],
  Machine,
})]
