import { Beam, Block, Both, Tube } from '../kit'
import { type DemoPose, defineDemo, jointsOf, mixV, type V3 } from '../demo'
import { addScaled, perpendicular } from '../../three/vec'
import { AdjustableColumn, drawn, exitAt, ringOf, Stirrup, swing } from '../shared/cables'

// Standing between the towers, one step in front of the pulley line, pulleys high. The elbows keep
// one soft bend; the arms sweep in a wide arc until the hands meet in front of the lower chest.
const X = 1.6
const Z = -0.34
const HEIGHT = 2.25
const PULLEY = 1.92
const EXIT = exitAt([X, Z], -90, PULLEY)

const body: DemoPose = {
  hips: [0, 0.895, -0.02],
  pelvis: { pitch: 13 },
  head: { pitch: -6 },
  legs: {
    left: { foot: [0.12, 0, 0.27], forward: [0.1, 0, 1], knee: [0.12, 0.2, 1] },
    right: { foot: [-0.13, 0.035, -0.4], at: 'ball', up: [0, 0.87, 0.5], forward: [-0.12, -0.5, 0.87], knee: [-0.12, 0.1, 1] },
  },
}
const SHOULDER = jointsOf(body).left_shoulder as V3
const arm = (k: number): V3 => swing([0.95, 0.24, 0.04], [-0.29, -0.66, 0.72], k)
const hand = (k: number): V3 => addScaled(SHOULDER, arm(k), 0.62)
const grip = (k: number): V3 => perpendicular([0, 1, 0.1], arm(k))
const lift = (k: number): number => drawn(EXIT, hand(0), hand(k))

function Machine() {
  return (
    <>
      <Both>{(s) => {
        const to: V3 = [s * EXIT[0], EXIT[1], EXIT[2]]
        const m = (v: V3): V3 => [s * v[0], v[1], v[2]]
        return (
          <group key={s}>
            <AdjustableColumn at={[s * X, Z]} yaw={-90 * s} pulley={PULLEY} height={HEIGHT} lift={lift} end={(k) => ringOf(m(hand(k)), to, 0.17)} />
            <Stirrup at={(k) => m(hand(k))} axis={(k) => m(grip(k))} to={to} long={0.15} />
            {/* shroud behind the stack */}
            <Block at={[s * (X + 0.095), 0.78, Z]} size={[0.02, 1.4, 0.3]} finish="dark" name="shroud" />
            <Tube from={[s * 0.34, HEIGHT + 0.03, Z]} to={[s * 0.34, HEIGHT + 0.03, Z + 0.34]} r={0.016} />
            <Tube from={[s * 0.34, HEIGHT + 0.03, Z + 0.34]} to={[s * 0.62, HEIGHT - 0.05, Z + 0.36]} r={0.016} finish="touch" />
          </group>
        )
      }}</Both>
      {/* overhead beam with a pull-up bar */}
      <Beam from={[-X - 0.06, HEIGHT + 0.03, Z]} to={[X + 0.06, HEIGHT + 0.03, Z]} w={0.09} d={0.08} face={[0, 1, 0]} />
      <Tube from={[-0.35, HEIGHT + 0.03, Z + 0.34]} to={[0.35, HEIGHT + 0.03, Z + 0.34]} r={0.016} finish="touch" name="bar" />
    </>
  )
}

export const demos = [defineDemo({
  id: 'cable_fly',
  name: { en: 'Cable fly', de: 'Fliegende am Kabelzug', fr: 'Écarté à la poulie', ar: 'تفتيح الصدر بالكابل' },
  phases: ['close', 'open'],
  tempo: { out: 1.5, hold: 0.45, back: 2.1, rest: 0.4 },
  view: 24,
  elevation: 8,
  bounds: [[-1.78, 0, -0.65], [1.78, 2.32, 0.7]],
  muscles: { chest: 1, front_delts: 0.6, biceps: 0.25, triceps: 0.2, abs: 0.3 },
  pose: (k) => ({
    ...body,
    arms: { hand: hand(k), axis: grip(k), palm: mixV([-0.2, -0.25, 1], [-1, -0.1, -0.15], k), elbow: mixV([0.05, -0.35, -1], [1, 0.25, -0.25], k) },
  }),
  expect: [
    { joint: 'elbow', start: [10, 45], end: [10, 45] },
    { joint: 'shoulder', start: [80, 115], end: [35, 70] },
    { joint: 'shoulder_out', start: [60, 90], end: [-35, 5] },
    { joint: 'trunk', start: [5, 25], end: [5, 25] },
  ],
  Machine,
})]
