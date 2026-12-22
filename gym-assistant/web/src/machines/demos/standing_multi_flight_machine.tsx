import { Beam, Block, Both, Cable, FloorBar, Pivot, Pulley, stackTop, Swing, Tube, WeightStack } from '../kit'
import { BODY, defineDemo, STANDING_HIP, turnedDir, type V3 } from '../demo'
import { feetOn } from '../shared/body'
import { BentArm, FLY_AXIS, flyArm, flyAt, Grip, PinDisc } from '../shared/push'

// A slim tower, a wide footplate and two arms on height-adjustable carriages. The head of each
// arm can be turned: shaft pointing forward behind the shoulder for raises, shaft upright above
// the shoulder for flies. It is the same L-shaped lever both times.
const PLATE = 0.05
const HIPS: V3 = [0, STANDING_HIP - 0.012 + PLATE, -0.025]
const SHOULDER_Y = HIPS[1] + 0.4584
const X = BODY.shoulderHalf
const R = 0.622
const LEG = 0.25 // the short leg of the lever, from the long one to the middle of the grip
const RAIL_Z = -0.46
const STACK_Z = -0.64
const H = 2.1

function Tower({ carriage, lift }: { carriage: number; lift: number }) {
  return (
    <>
      <WeightStack at={[0, STACK_Z]} height={H} width={0.22} plates={16} chosen={3} lift={(k) => lift * k} />
      <Block at={[0, PLATE / 2, 0.02]} size={[1.06, PLATE, 0.82]} radius={0.015} finish="frame" name="footplate" />
      <Block at={[0, PLATE + 0.001, 0.02]} size={[0.98, 0.006, 0.74]} radius={0.002} finish="mat" solid="ignore" />
      <Both>{(s) => (
        <group key={s}>
          <FloorBar from={[s * 0.3, STACK_Z - 0.12]} to={[s * 0.3, -0.36]} />
          <Tube from={[s * X, 0.06, RAIL_Z]} to={[s * X, H - 0.03, RAIL_Z]} r={0.022} finish="steel" />
          {Array.from({ length: 13 }, (_, i) => <Tube key={i} from={[s * X, 0.62 + i * 0.1, RAIL_Z + 0.018]} to={[s * X, 0.62 + i * 0.1, RAIL_Z + 0.0235]} r={0.007} finish="dark" solid="ignore" segments={10} />)}
          <Beam from={[s * 0.12, 0.085, RAIL_Z]} to={[s * 0.33, 0.085, RAIL_Z]} w={0.06} d={0.07} face={[0, 1, 0]} />
          <Block at={[s * X, carriage, RAIL_Z]} size={[0.085, 0.17, 0.085]} radius={0.014} finish="dark" name="carriage" />
          <Tube from={[s * (X + 0.04), carriage + 0.04, RAIL_Z]} to={[s * (X + 0.085), carriage + 0.04, RAIL_Z]} r={0.013} finish="red" solid="ignore" />
          <Pulley at={[s * 0.1, H + 0.02, RAIL_Z + 0.02]} axis={[0, 0, 1]} r={0.045} />
        </group>
      )}</Both>
      <Beam from={[-X - 0.04, H, RAIL_Z]} to={[X + 0.04, H, RAIL_Z]} w={0.07} d={0.06} face={[0, 1, 0]} />
      <Beam from={[0, H, STACK_Z]} to={[0, H, RAIL_Z]} w={0.08} d={0.06} face={[0, 1, 0]} />
      <Both>{(s) => <Cable key={s} path={() => [[0, stackTop(H), STACK_Z], [s * 0.1, H + 0.065, RAIL_Z + 0.02], [s * 0.145, H + 0.02, RAIL_Z + 0.03], [s * (X - 0.03), carriage + 0.09, RAIL_Z + 0.03]]} />}</Both>
      <Beam from={[-0.3, 0.05, STACK_Z - 0.1]} to={[0.3, 0.05, STACK_Z - 0.1]} w={0.06} d={0.05} face={[0, 1, 0]} />
    </>
  )
}

// ---- lateral raise: the shaft points forward, level with the shoulder joint
const RAISE = { low: 9, high: 85 }
const HAND_Z = 0.05
const raiseDir = (deg: number): V3 => [Math.sin((deg * Math.PI) / 180), -Math.cos((deg * Math.PI) / 180), 0]
const raiseAt = (deg: number, r: number, z: number): V3 => { const d = raiseDir(deg); return [X + d[0] * r, SHOULDER_Y + d[1] * r, z] }
function RaiseMachine() {
  const z = HAND_Z - LEG
  return (
    <>
      <Tower carriage={SHOULDER_Y} lift={0.34} />
      <Both>{(s) => {
        const m = (p: V3): V3 => [s * p[0], p[1], p[2]]
        const at = (r: number, zz: number): V3 => m(raiseAt(RAISE.low, r, zz))
        const shaft: V3 = [s * X, SHOULDER_Y, z]
        return (
          <group key={s}>
            <Tube from={[s * X, SHOULDER_Y, RAIL_Z]} to={shaft} r={0.026} />
            <PinDisc at={[shaft[0], shaft[1], z - 0.05]} axis={[0, 0, 1]} r={0.085} from={0} to={330} pin={90 + s * 50} />
            <Swing pivot={shaft} axis={[0, 0, s]} angle={(k) => (RAISE.high - RAISE.low) * k}>
              <Pivot at={shaft} axis={[0, 0, 1]} r={0.045} width={0.075} />
              <BentArm r={0.022} tension={0.35} points={[at(0.02, z), at(R - 0.06, z), at(R, z + 0.06), at(R, HAND_Z - 0.075)]} />
              <Grip at={raiseAt(RAISE.low, R, HAND_Z)} bar={[0, 0, 1]} side={s} half={0.075} />
            </Swing>
          </group>
        )
      }}</Both>
    </>
  )
}

// ---- chest fly: the head turned upright and raised, the same lever hangs down
const FLY = { open: 5, closed: 101 }
const SHAFT = [X, 0] as const
const FLY_Y = SHOULDER_Y - 0.025
function FlyMachine() {
  const y = FLY_Y + LEG
  return (
    <>
      <Tower carriage={y + 0.09} lift={0.36} />
      <Both>{(s) => {
        const m = (p: V3): V3 => [s * p[0], p[1], p[2]]
        const at = (r: number, yy: number): V3 => m(flyAt(SHAFT, FLY.open, r, yy))
        const shaft: V3 = [s * X, y, 0]
        return (
          <group key={s}>
            <BentArm finish="frame" r={0.026} points={[[s * X, y + 0.09, RAIL_Z], [s * X, y + 0.09, -0.04], [s * X, y + 0.05, 0]]} />
            <PinDisc at={[shaft[0], y + 0.05, 0]} axis={[0, 1, 0]} r={0.085} from={0} to={330} pin={90 + s * 50} />
            <Swing pivot={shaft} axis={[0, s * FLY_AXIS[1], 0]} angle={(k) => (FLY.closed - FLY.open) * k}>
              <Pivot at={shaft} axis={[0, 1, 0]} r={0.045} width={0.075} />
              <BentArm r={0.022} tension={0.35} points={[at(0.02, y), at(R - 0.06, y), at(R, y - 0.06), at(R, FLY_Y + 0.075)]} />
              <Grip at={flyAt(SHAFT, FLY.open, R, FLY_Y)} bar={[0, 1, 0]} side={s} half={0.075} />
            </Swing>
          </group>
        )
      }}</Both>
    </>
  )
}

export const demos = [
  defineDemo({
    id: 'lateral_raise',
    name: { en: 'Standing lateral raise', de: 'Seitheben im Stehen', fr: 'Élévations latérales debout', ar: 'رفع جانبي واقفًا' },
    phases: ['raise', 'lower'],
    tempo: { out: 1.3, hold: 0.4, back: 1.9 },
    view: 26,
    bounds: [[-0.92, 0, -0.82], [0.92, 2.18, 0.46]],
    muscles: { side_delts: 1, front_delts: 0.45, upper_traps: 0.35 },
    pose: (k) => {
      const deg = RAISE.low + (RAISE.high - RAISE.low) * k
      const go = turnedDir(raiseDir(deg), [0, 0, 1], 90) // the way the hand is moving
      return {
        hips: HIPS,
        pelvis: { pitch: 2 },
        head: { pitch: 2 },
        legs: feetOn(0.15, -0.01, 12, PLATE),
        arms: { hand: raiseAt(deg, R, HAND_Z), axis: [0, 0, 1], palm: [-go[0], -go[1], 0], elbow: [go[0] * 0.4, go[1] * 0.4, -0.9] },
      }
    },
    expect: [
      { joint: 'shoulder', start: [0, 25], end: [75, 95] },
      { joint: 'shoulder_out', start: [0, 25], end: [70, 90] },
      { joint: 'elbow', start: [10, 35], end: [10, 35] },
      { joint: 'trunk', start: [-4, 8], end: [-4, 8] },
    ],
    Machine: RaiseMachine,
  }),
  defineDemo({
    id: 'standing_chest_fly',
    name: { en: 'Standing chest fly', de: 'Butterfly im Stehen', fr: 'Écarté debout', ar: 'تفتيح الصدر واقفًا' },
    phases: ['close', 'open'],
    tempo: { out: 1.5, hold: 0.45, back: 2 },
    view: 34,
    bounds: [[-0.92, 0, -0.82], [0.92, 2.18, 0.72]],
    muscles: { chest: 1, front_delts: 0.7, abs: 0.25 },
    pose: (k) => ({
      hips: HIPS,
      pelvis: { pitch: 1 },
      head: { pitch: 3 },
      legs: feetOn(0.16, -0.01, 12, PLATE),
      arms: flyArm(SHAFT, FLY.open + (FLY.closed - FLY.open) * k, R, FLY_Y),
    }),
    expect: [
      { joint: 'shoulder_out', start: [65, 90], end: [-20, 15] },
      { joint: 'elbow', start: [10, 40], end: [10, 40] },
      { joint: 'shoulder', start: [70, 100], end: [70, 100] },
      { joint: 'trunk', start: [-4, 8], end: [-4, 8] },
    ],
    Machine: FlyMachine,
  }),
]
