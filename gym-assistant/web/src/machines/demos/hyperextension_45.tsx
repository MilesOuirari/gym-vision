import { Beam, Block, Both, Cushion, FloorBar, FootPlate, Handle, Pivot, Tube } from '../kit'
import { CONTACT, defineDemo, jointsOf, lerpN, type V3 } from '../demo'
import { armsCrossed, chestOf, frame, RollerPair } from '../shared/core'

// The legs stay on one 45° line, held between the thigh pads and the ankle rollers. The trunk
// folds about the hip joints, just above the pads' top edge, and comes back up to that same line.
const HIPS: V3 = [0, 0.93, 0.2]
const LINE = 45
const FOLD = 72
const legs = frame(HIPS, LINE) // u runs up the body, f out of its front (down and forward)
const pitch = (k: number): number => lerpN(LINE, LINE + FOLD, k)
const LEGS = (k: number) => ({ flex: pitch(k) - LINE + 4, bend: 5, abduct: 1, ankle: -2 })
const ankle = jointsOf({ hips: HIPS, pelvis: { pitch: LINE }, legs: LEGS(0) }).left_ankle
const A = -((HIPS[1] - ankle[1]) * legs.up[1] + (HIPS[2] - ankle[2]) * legs.up[2]) // ankle's place along the line
const PLATE = legs.at(0, A - 0.075, 0.07)
const ROLL = legs.at(0, A + 0.075, -(CONTACT.shinBack + 0.05) + 0.018)
const PAD_F = CONTACT.thighTop + 0.012
// the slanted main beam runs parallel to the legs, below them
const BEAM_F = PAD_F + 0.17
const low = legs.at(0, A - 0.1, BEAM_F)
const high = legs.at(0, -0.2, BEAM_F)

function Machine() {
  return (
    <>
      <Both>{(s) => <group key={s}>
        <Cushion at={legs.at(s * 0.115, -0.2, PAD_F)} normal={legs.back} long={legs.up} size={[0.19, 0.27]} thick={0.085} />
        <Tube from={legs.at(s * 0.115, -0.2, PAD_F + 0.09)} to={legs.at(0, -0.2, BEAM_F - 0.02)} r={0.02} />
        <Bar s={s} />
      </group>}</Both>
      <Beam from={low} to={high} w={0.075} d={0.075} face={legs.front} />
      <Beam from={legs.at(0, -0.42, BEAM_F - 0.075)} to={legs.at(0, -0.14, BEAM_F - 0.075)} w={0.055} d={0.055} face={legs.front} finish="accent" />
      <Tube from={legs.at(0.035, -0.45, BEAM_F)} to={legs.at(0.085, -0.45, BEAM_F)} r={0.017} finish="red" solid="ignore" />
      <Beam from={[0, 0.05, 0.5]} to={high} w={0.075} d={0.075} />
      <Beam from={[0, 0.05, low[2] - 0.03]} to={low} w={0.075} d={0.075} />
      <FloorBar from={[0, low[2] - 0.12]} to={[0, 0.62]} w={0.08} />
      <FloorBar from={[-0.34, 0.6]} to={[0.34, 0.6]} />
      <FloorBar from={[-0.3, low[2] - 0.1]} to={[0.3, low[2] - 0.1]} />
      <FootPlate at={PLATE} normal={legs.up} long={legs.front} size={[0.46, 0.31]} />
      <Beam from={legs.at(0, A - 0.11, -0.08)} to={legs.at(0, A - 0.11, BEAM_F)} w={0.07} d={0.045} face={legs.up} />
      <Beam from={legs.at(0, A - 0.1, -0.11)} to={legs.at(0, A + 0.075, ROLLF)} w={0.045} d={0.045} />
      <RollerPair at={ROLL} />
      <Block at={legs.at(0, A + 0.075, ROLLF)} size={[0.06, 0.06, 0.06]} rot={[45, 0, 0]} finish="dark" />
      <Pivot at={high} r={0.04} width={0.1} />
    </>
  )
}
const ROLLF = -(CONTACT.shinBack + 0.032)
function Bar({ s }: { s: number }) {
  return (
    <>
      <Tube from={legs.at(s * 0.03, -0.34, BEAM_F - 0.05)} to={legs.at(s * 0.3, -0.34, BEAM_F - 0.05)} r={0.016} />
      <Handle from={legs.at(s * 0.3, -0.37, BEAM_F - 0.05)} to={legs.at(s * 0.3, -0.22, BEAM_F - 0.05)} />
    </>
  )
}

export const demos = [defineDemo({
  id: 'back_extension_45',
  name: { en: '45-degree back extension', de: 'Rückenstrecken 45 Grad', fr: 'Extension lombaire à 45°', ar: 'تمديد الظهر بزاوية 45 درجة' },
  phases: ['lower', 'raise'],
  tempo: { out: 2, hold: 0.3, back: 1.7, rest: 0.5 },
  view: 72,
  bounds: [[-0.42, 0, -0.75], [0.42, 1.6, 0.95]],
  muscles: { lower_back: 1, glutes: 0.9, hamstrings: 0.75, mid_back: 0.25 },
  pose: (k) => ({
    hips: HIPS,
    pelvis: { pitch: pitch(k) },
    spine: { pitch: 2 },
    head: { pitch: -4 },
    legs: LEGS(k),
    arms: armsCrossed(chestOf(HIPS, pitch(k), 2)),
  }),
  expect: [
    { joint: 'hip', start: [-5, 12], end: [65, 90] },
    { joint: 'trunk', start: [35, 55], end: [105, 130] },
    { joint: 'knee', start: [0, 12], end: [0, 12] },
    { joint: 'spine', start: [-6, 8], end: [-6, 8] },
  ],
  Machine,
})]
