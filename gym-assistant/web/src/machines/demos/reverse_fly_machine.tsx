import { Beam, Both, Cable, Cushion, FloorBar, Pivot, Pulley, stackTop, Swing, Tube, WeightStack } from '../kit'
import { CONTACT, defineDemo, type V3 } from '../demo'
import { chestPad } from '../shared/body'
import { BentArm, FLY_AXIS, flyArm, flyAt, Grip, shoulderOf } from '../shared/push'

// Sitting astride the seat, chest on the pad, looking at the machine. The arms hang from shafts
// above the shoulders and sweep from straight ahead out to the line of the shoulders.
const LEAN = 6
const HIPS: V3 = [0, 0.57, -0.073]
const SH = shoulderOf(HIPS, LEAN)
const SHAFT = [SH[0], SH[2]] as const
const TOP = 1.58
const R = 0.61
const HAND_Y = SH[1] - 0.03
const START = 91
const END = 2
const COLUMN = 0.33
const STACK_Z = 0.9
const STACK_H = 1.3

function Machine() {
  const pad = chestPad(HIPS, LEAN, 0.35)
  const seat = HIPS[1] - CONTACT.hipToSeat
  const at = (r: number, y: number, c = 0): V3 => flyAt(SHAFT, START, r, y, c)
  return (
    <>
      <Cushion at={[0, seat, HIPS[2] - 0.01]} normal={[0, 1, 0]} long={[0, 0, 1]} size={[0.33, 0.36]} name="seat" />
      <Beam from={[0, 0.05, HIPS[2]]} to={[0, 0.3, HIPS[2]]} w={0.085} d={0.085} />
      <Beam from={[0, 0.16, HIPS[2]]} to={[0, seat - 0.08, HIPS[2]]} w={0.062} d={0.062} finish="steel" />
      <Tube from={[0.03, 0.27, HIPS[2]]} to={[0.09, 0.27, HIPS[2]]} r={0.012} finish="red" solid="ignore" />
      <Cushion {...pad} size={[0.26, 0.4]} thick={0.08} name="chest pad" />
      <Beam from={[0, pad.at[1] + 0.08, pad.at[2] + 0.09]} to={[0, pad.at[1] + 0.08, COLUMN]} w={0.055} d={0.055} face={[0, 1, 0]} />
      <Beam from={[0, pad.at[1] - 0.1, pad.at[2] + 0.07]} to={[0, pad.at[1] - 0.1, COLUMN]} w={0.055} d={0.055} face={[0, 1, 0]} />
      {/* the column arches back over the head and carries both shafts */}
      <BentArm finish="frame" r={0.045} tension={0.35} points={[[0, 0.05, COLUMN + 0.08], [0, 0.7, COLUMN + 0.06], [0, 1.3, COLUMN], [0, TOP + 0.09, COLUMN - 0.12], [0, TOP + 0.13, SHAFT[1]]]} />
      <Beam from={[-SHAFT[0] - 0.05, TOP + 0.11, SHAFT[1]]} to={[SHAFT[0] + 0.05, TOP + 0.11, SHAFT[1]]} w={0.09} d={0.06} face={[0, 1, 0]} />
      <FloorBar from={[0, -0.36]} to={[0, STACK_Z]} w={0.08} />
      <FloorBar from={[-0.3, -0.36]} to={[0.3, -0.36]} />
      <FloorBar from={[-0.32, STACK_Z]} to={[0.32, STACK_Z]} />
      <Both>{(s) => {
        const m = (p: V3): V3 => [s * p[0], p[1], p[2]]
        const shaft: V3 = [s * SHAFT[0], TOP, SHAFT[1]]
        return (
          <Swing key={s} pivot={shaft} axis={[0, s * FLY_AXIS[1], 0]} angle={(k) => (END - START) * k}>
            <Pivot at={shaft} axis={[0, 1, 0]} r={0.055} width={0.14} />
            {/* a swan-neck arm: out behind the hand's path, then down and in to the grip */}
            <BentArm r={0.026} tension={0.4} points={[m(at(0.03, TOP - 0.02)), m(at(0.3, TOP - 0.02, -0.03)), m(at(0.5, TOP - 0.12, -0.06)), m(at(0.62, 1.32, -0.06)), m(at(R + 0.02, HAND_Y + 0.17, -0.03)), m(at(R, HAND_Y + 0.075))]} />
            <Grip at={flyAt(SHAFT, START, R, HAND_Y)} bar={[0, 1, 0]} side={s} half={0.08} />
          </Swing>
        )
      }}</Both>
      <WeightStack at={[0, STACK_Z]} height={STACK_H} plates={14} chosen={4} lift={(k) => 0.3 * k} />
      <Pulley at={[0, stackTop(STACK_H) + 0.02, STACK_Z - 0.05]} />
      <Pulley at={[0, stackTop(STACK_H) + 0.02, COLUMN + 0.06]} r={0.045} />
      <Cable path={() => [[0, stackTop(STACK_H) + 0.075, STACK_Z - 0.05], [0, stackTop(STACK_H) + 0.065, COLUMN + 0.06], [0, TOP + 0.05, COLUMN + 0.01]]} />
      <Beam from={[0, STACK_H - 0.09, STACK_Z - 0.03]} to={[0, STACK_H - 0.09, COLUMN]} w={0.06} d={0.05} face={[0, 1, 0]} />
    </>
  )
}

export const demos = [defineDemo({
  id: 'reverse_fly',
  name: { en: 'Reverse fly', de: 'Reverse Butterfly', fr: 'Écarté inversé à la machine', ar: 'التفتيح العكسي على الجهاز' },
  phases: ['open', 'return'],
  tempo: { out: 1.5, hold: 0.45, back: 2.1 },
  view: 138,
  bounds: [[-0.9, 0, -0.5], [0.9, 1.8, 1.05]],
  muscles: { rear_delts: 1, mid_back: 0.6, upper_traps: 0.25 },
  pose: (k) => ({
    hips: HIPS,
    pelvis: { pitch: LEAN },
    head: { pitch: -4 },
    legs: { foot: [0.25, 0, 0.3], forward: [0.3, 0, 1], knee: [0.42, 0.3, 1] },
    arms: flyArm(SHAFT, START + (END - START) * k, R, HAND_Y),
  }),
  expect: [
    { joint: 'shoulder_out', start: [-10, 30], end: [65, 90] },
    { joint: 'elbow', start: [15, 45], end: [15, 45] },
    { joint: 'shoulder', start: [70, 105], end: [70, 105] },
    { joint: 'trunk', start: [0, 15], end: [0, 15] },
  ],
  Machine,
})]
