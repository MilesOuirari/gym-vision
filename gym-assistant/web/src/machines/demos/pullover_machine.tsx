import { Beam, Bent, Block, Both, Cable, Cushion, FloorBar, Handle, Pivot, Pulley, stackTop, Swing, Tube, WeightStack } from '../kit'
import { add, addScaled, DEG } from '../../three/vec'
import { BODY, CONTACT, defineDemo, lerpN, turned, turnedDir, type V3 } from '../demo'
import { backPad, seatPad, shouldersOf } from '../shared/body'

// Reclined against the pad, belt on, shoulder joints level with the machine's pivots. The upper
// arms push on the elbow pads and carry the U-shaped bar in a wide arc from behind the head to
// the lap; the bend of the elbows never changes.
const HIPS: V3 = [0, 0.57, 0]
const LEAN = -16
const S = shouldersOf(HIPS, LEAN)
const P: V3 = [0.44, S[1], S[2]]
const TURN = 142
const BEND = 48
const angle = (k: number): number => TURN * k
/** Direction in the side plane, `deg` from straight up toward the front. */
const dir = (deg: number): V3 => [0, Math.cos(deg * DEG), Math.sin(deg * DEG)]
const UPPER = dir(4) // the upper arm at the start
const FORE = dir(4 - BEND)
const OUT = 0.235 // elbows and hands stay in line with the shoulders
const ELBOW: V3 = add([OUT, S[1], S[2]], addScaled([0, 0, 0], UPPER, BODY.upperArm))
const GRIP: V3 = add(ELBOW, addScaled([0, 0, 0], FORE, BODY.forearm + 0.08))
const PRESS = dir(94) // the side of the upper arm that pushes: its back, facing the way it travels
const PAD: V3 = addScaled(addScaled(ELBOW, UPPER, -0.035), PRESS, CONTACT.upperArm - 0.012)
const STACK: readonly [number, number] = [-0.47, -0.78]
const TALL = 1.6

function Machine() {
  const seat = seatPad(HIPS, 0.1)
  return (
    <>
      <Cushion {...seat} normal={[0, 1, -0.06]} size={[0.38, 0.42]} name="seat" />
      <Cushion {...backPad(HIPS, LEAN, 0.27)} size={[0.32, 0.5]} name="back pad" />
      <Beam from={[0, 0.05, 0.12]} to={[0, seat.at[1] - 0.09, 0.12]} w={0.1} d={0.1} />
      <Beam from={[0, 0.05, -0.5]} to={[0, S[1] - 0.12, -0.42]} w={0.08} d={0.08} />
      <Beam from={[0, 0.72, -0.45]} to={[0, 0.76, -0.24]} w={0.06} d={0.05} face={[0, 1, 0]} />
      <Beam from={[0, seat.at[1] - 0.11, 0.2]} to={[0, seat.at[1] - 0.11, -0.46]} w={0.07} d={0.05} face={[0, 1, 0]} />
      <FloorBar from={[0, -0.78]} to={[0, 0.62]} w={0.08} />
      <FloorBar from={[-0.36, 0.2]} to={[0.36, 0.2]} />
      <FloorBar from={[-0.62, -0.5]} to={[0.5, -0.5]} />
      {/* side arms that carry the pivots at shoulder height */}
      <Beam from={[-0.52, S[1] - 0.16, -0.43]} to={[0.52, S[1] - 0.16, -0.43]} w={0.07} d={0.07} />
      <Both>{(s) => <group key={s}>
        <Bent points={[[s * 0.52, S[1] - 0.16, -0.43], [s * 0.52, S[1] - 0.12, -0.3], [s * 0.52, S[1], S[2]]]} r={0.032} tension={0.3} />
        <Tube from={[s * 0.52, S[1], S[2]]} to={[s * 0.4, S[1], S[2]]} r={0.024} finish="steel" solid="ignore" />
      </group>}</Both>
      {/* belt across the hips */}
      <Bent points={[[-0.2, 0.48, -0.06], [-0.2, 0.585, 0.0], [-0.115, 0.675, 0.085], [0, 0.69, 0.105], [0.115, 0.675, 0.085], [0.2, 0.585, 0.0], [0.2, 0.48, -0.06]]} r={0.013} finish="mat" tension={0.5} />
      <Block at={[0, 0.692, 0.112]} size={[0.06, 0.045, 0.02]} rot={[-40, 0, 0]} finish="steel" solid="ignore" />
      {/* foot lever that brings the bar forward for getting in and out */}
      <Beam from={[0, 0.07, 0.6]} to={[0, 0.2, 0.66]} w={0.04} d={0.04} finish="dark" />
      <Tube from={[-0.13, 0.2, 0.66]} to={[0.13, 0.2, 0.66]} r={0.02} finish="touch" />
      <Swing pivot={P} angle={angle}>
        <Both>{(s) => <group key={s}>
          <Pivot at={[s * P[0], P[1], P[2]]} r={0.06} width={0.07} />
          <Bent points={[[s * P[0], P[1], P[2]], [s * P[0], ELBOW[1] + 0.02, ELBOW[2] - 0.02], [s * P[0], GRIP[1] - 0.08, GRIP[2] + 0.075], [s * (P[0] - 0.05), GRIP[1], GRIP[2]], [s * 0.3, GRIP[1], GRIP[2]]]} r={0.026} finish="accent" tension={0.35} />
          <Cushion at={[s * PAD[0], PAD[1], PAD[2]]} normal={addScaled([0, 0, 0], PRESS, -1)} long={UPPER} size={[0.13, 0.17]} thick={0.055} name="elbow pad" />
          <Beam from={[s * P[0], PAD[1] - 0.01, ELBOW[2] - 0.01]} to={[s * (PAD[0] + 0.03), PAD[1] - 0.01, PAD[2] + 0.075]} w={0.035} d={0.03} finish="accent" />
          <Handle from={[s * 0.31, GRIP[1], GRIP[2]]} to={[s * 0.13, GRIP[1], GRIP[2]]} />
        </group>}</Both>
        <Tube from={[-0.31, GRIP[1], GRIP[2]]} to={[0.31, GRIP[1], GRIP[2]]} r={0.014} finish="steel" />
        <Tube from={[-0.56, P[1], P[2]]} to={[-0.535, P[1], P[2]]} r={0.13} finish="dark" segments={40} name="cam" />
      </Swing>
      <WeightStack at={STACK} height={TALL} plates={15} chosen={5} lift={(k) => 0.32 * k} />
      <Pulley at={[STACK[0] - 0.077, stackTop(TALL) + 0.02, STACK[1] + 0.05]} r={0.045} />
      <Cable path={() => [[STACK[0] - 0.077, stackTop(TALL) + 0.02, STACK[1] + 0.095], [-0.547, 0.13, STACK[1] + 0.14], [-0.547, 0.13, STACK[1] + 0.23], [-0.547, S[1] - 0.03, S[2] - 0.125]]} />
      <Pulley at={[-0.547, 0.13, STACK[1] + 0.185]} r={0.045} />
    </>
  )
}

export const demos = [defineDemo({
  id: 'pullover_machine',
  name: { en: 'Machine pullover', de: 'Überzüge an der Maschine', fr: 'Pull-over à la machine', ar: 'بولوفر على الجهاز' },
  phases: ['pull', 'return'],
  tempo: { out: 1.6, hold: 0.4, back: 2.2 },
  view: 98,
  bounds: [[-0.66, 0, -0.9], [0.56, 1.72, 0.75]],
  muscles: { lats: 1, mid_back: 0.35, triceps: 0.3, rear_delts: 0.3, chest: 0.2, abs: 0.2 },
  pose: (k) => ({
    hips: HIPS,
    pelvis: { pitch: LEAN },
    girdle: { up: lerpN(0.02, -0.015, k) },
    head: { pitch: 10 },
    legs: { foot: [0.17, 0, 0.42], forward: [0.17, 0, 1] },
    arms: {
      hand: turned(GRIP, P, [1, 0, 0], angle(k)), axis: [1, 0, 0],
      // the palm looks the way the bar is pushed
      palm: turnedDir(dir(94 - BEND), [1, 0, 0], angle(k)),
      elbow: turnedDir(PRESS, [1, 0, 0], angle(k)),
    },
  }),
  expect: [
    { joint: 'shoulder', start: [140, 175], end: [10, 45] },
    { joint: 'elbow', start: [35, 65], end: [35, 65] },
    { joint: 'blades_up', start: [0.5, 4], end: [-4, 0] },
    { joint: 'trunk', start: [-22, -5], end: [-22, -5] },
  ],
  Machine,
})]
