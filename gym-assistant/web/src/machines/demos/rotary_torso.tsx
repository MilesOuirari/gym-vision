import { Beam, Bent, Block, Both, Cable, Cushion, FootPlate, FloorBar, Handle, Pulley, stackTop, Swing, Tube, WeightStack } from '../kit'
import { BODY, CONTACT, defineDemo, lerpN, type V3 } from '../demo'
import { chestPad } from '../shared/body'

// The chest stays against its fixed pad and the hands on their grips. Seat, thigh pads and
// footrest are one turntable under the figure: the waist turns pelvis and legs from side to side.
const HIPS: V3 = [0, 0.62, 0]
const SIDE = 35
const yaw = (k: number): number => lerpN(SIDE, -SIDE, k)
const SOLE = HIPS[1] - BODY.shin - BODY.ankleHeight
const PAD = chestPad(HIPS, 0, 0.36)
const GRIP: V3 = [0.235, HIPS[1] + 0.32, 0.27]
const COL = 0.98 // the tower in front, beyond the sweep of the feet
const LEG_X = 0.125

function Machine() {
  const seat = HIPS[1] - CONTACT.hipToSeat
  return (
    <>
      {/* everything that turns with the legs */}
      <Swing pivot={[0, 0, 0]} axis={[0, 1, 0]} angle={yaw}>
        <Cushion at={[0, seat, 0.08]} normal={[0, 1, 0]} long={[0, 0, 1]} size={[0.4, 0.4]} thick={0.075} name="seat" />
        <Beam from={[0, seat - 0.1, -0.08]} to={[0, seat - 0.1, 0.36]} w={0.1} d={0.045} face={[0, 1, 0]} finish="accent" />
        <Tube from={[0, 0.2, 0]} to={[0, seat - 0.1, 0]} r={0.05} finish="steel" />
        <Tube from={[0, 0.235, 0]} to={[0, 0.262, 0]} r={0.15} finish="accent" segments={44} />
        <Beam from={[0, seat - 0.1, 0.33]} to={[0, seat + 0.02, 0.4]} w={0.05} d={0.05} finish="accent" />
        <Cushion at={[0, HIPS[1], 0.33]} normal={[0, 0, 1]} long={[0, 1, 0]} size={[0.07, 0.15]} thick={0.13} board={false} name="knee pad inside" />
        <Both>{(s) => <group key={s}>
          <Cushion at={[s * (LEG_X + 0.062), HIPS[1] - 0.005, 0.33]} normal={[-s, 0, 0]} long={[0, 0, 1]} size={[0.15, 0.2]} thick={0.05} name="knee pad" />
          <Bent points={[[0, seat - 0.1, 0.3], [s * 0.2, seat - 0.1, 0.32], [s * (LEG_X + 0.155), seat - 0.06, 0.33], [s * (LEG_X + 0.155), HIPS[1], 0.33]]} r={0.018} finish="accent" tension={0.3} />
        </group>}</Both>
        <Beam from={[0, seat - 0.12, 0.27]} to={[0, SOLE + 0.02, 0.47]} w={0.05} d={0.045} finish="accent" />
        <FootPlate at={[0, SOLE, 0.48]} normal={[0, 1, 0]} long={[0, 0, 1]} size={[0.42, 0.28]} />
      </Swing>
      {/* turntable base with its numbered start-angle ring */}
      <Tube from={[0, 0.03, 0]} to={[0, 0.2, 0]} r={0.085} finish="frame" segments={36} />
      <Tube from={[0, 0.196, 0]} to={[0, 0.212, 0]} r={0.2} finish="dark" segments={48} />
      {[-60, -40, -20, 0, 20, 40, 60, 120, 140, 160, 180, 200, 220, 240].map((a) => {
        const p: V3 = [Math.sin((a * Math.PI) / 180) * 0.178, 0.212, Math.cos((a * Math.PI) / 180) * 0.178]
        return <Tube key={a} from={p} to={[p[0], 0.216, p[2]]} r={0.009} finish={a === 140 ? 'red' : 'touch'} solid="ignore" segments={12} />
      })}
      <FloorBar from={[0, -0.36]} to={[0, COL + 0.12]} w={0.1} />
      <FloorBar from={[-0.32, -0.34]} to={[0.32, -0.34]} />
      <FloorBar from={[-0.36, COL + 0.1]} to={[0.36, COL + 0.1]} />
      {/* the tower, its boom, the chest pad and the grips: none of it moves */}
      <WeightStack at={[0, COL]} yaw={180} height={1.62} lift={(k) => 0.28 * k} />
      <Beam from={[0, PAD.at[1] - 0.02, COL - 0.02]} to={[0, PAD.at[1] - 0.02, PAD.at[2] + 0.1]} w={0.07} d={0.08} face={[0, 1, 0]} />
      <Beam from={[-0.17, PAD.at[1] - 0.02, COL - 0.06]} to={[0.17, PAD.at[1] - 0.02, COL - 0.06]} w={0.08} d={0.05} />
      <Cushion {...PAD} size={[0.27, 0.26]} thick={0.07} name="chest pad" />
      <Both>{(s) => <group key={s}>
        <Bent points={[[0, GRIP[1] - 0.02, PAD.at[2] + 0.13], [s * 0.17, GRIP[1] - 0.05, PAD.at[2] + 0.13], [s * GRIP[0], GRIP[1] - 0.09, GRIP[2] + 0.03], [s * GRIP[0], GRIP[1] - 0.07, GRIP[2]]]} r={0.016} finish="frame" tension={0.3} />
        <Handle from={[s * GRIP[0], GRIP[1] - 0.075, GRIP[2]]} to={[s * GRIP[0], GRIP[1] + 0.08, GRIP[2]]} r={0.017} />
      </group>}</Both>
      <Block at={[0, 1.66, COL]} size={[0.3, 0.05, 0.14]} finish="dark" />
      <Pulley at={[0, 0.25, COL - 0.12]} axis={[1, 0, 0]} r={0.05} />
      <Pulley at={[0, stackTop(1.62) + 0.02, COL - 0.05]} axis={[1, 0, 0]} r={0.045} />
      <Cable path={() => [[0.14, 0.248, 0.03], [0.02, 0.248, COL - 0.17]]} />
      <Cable path={() => [[0, 0.26, COL - 0.085], [0, stackTop(1.62) + 0.02, COL - 0.095]]} />
    </>
  )
}

export const demos = [defineDemo({
  id: 'seated_torso_rotation',
  name: { en: 'Seated torso rotation', de: 'Rumpfrotation im Sitzen', fr: 'Rotation du tronc assis', ar: 'تدوير الجذع جالسًا' },
  phases: ['twist', 'return'],
  tempo: { out: 2, hold: 0.35, back: 2.2, rest: 0.35 },
  view: 128,
  elevation: 14,
  bounds: [[-0.6, 0, -0.45], [0.6, 1.7, 1.15]],
  muscles: { obliques: 1, abs: 0.5, lower_back: 0.3 },
  pose: (k) => ({
    hips: HIPS,
    pelvis: { yaw: yaw(k) },
    spine: { yaw: -yaw(k) },
    legs: { flex: 90, bend: 90, abduct: 2, ankle: 0 },
    arms: { hand: GRIP, axis: [0, 1, 0], palm: [-0.9, 0, -0.5], elbow: [0.45, -1, -0.1], r: 0.017 },
  }),
  expect: [
    { joint: 'twist', start: [-45, -25], end: [25, 45] },
    { joint: 'trunk', start: [-4, 8], end: [-4, 8] },
    { joint: 'hip', start: [80, 100], end: [80, 100] },
    { joint: 'knee', start: [80, 100], end: [80, 100] },
  ],
  Machine,
})]
