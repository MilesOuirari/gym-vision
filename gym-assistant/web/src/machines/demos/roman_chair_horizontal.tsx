import { Beam, Block, Both, Cushion, FloorBar, Handle, Tube } from '../kit'
import { CONTACT, defineDemo, jointsOf, lerpN, type V3 } from '../demo'
import { armsCrossed, chestOf, frame, RollerPair } from '../shared/core'

// The legs lie level: the thighs on the flat pad, the ankles held down by the rear rollers.
// The hip joints are just beyond the pad's front edge, so the trunk folds there and nowhere else.
const HIPS: V3 = [0, 0.98, 0.24]
const FOLD = 74
const legs = frame(HIPS, 90) // u runs forward along the body, f down
const pitch = (k: number): number => lerpN(90, 90 + FOLD, k)
const LEGS = (k: number) => ({ flex: pitch(k) - 90 + 4, bend: 4, abduct: 1, ankle: 28 })
const ankle = jointsOf({ hips: HIPS, pelvis: { pitch: 90 }, legs: LEGS(0) }).left_ankle
const PAD_Y = HIPS[1] - CONTACT.thighTop - 0.01
const ROLL: V3 = [0, ankle[1] + CONTACT.shinBack + 0.05 - 0.018, ankle[2] + 0.07]
const BEAM_Y = 0.6
const FRONT = -0.02 // the front post, behind the hanging trunk
const REAR = ROLL[2]

function Machine() {
  return (
    <>
      <Cushion at={legs.at(0, -0.21, HIPS[1] - PAD_Y)} normal={[0, 1, 0]} long={[0, 0, 1]} size={[0.44, 0.27]} thick={0.09} />
      <Beam from={[0, 0.05, FRONT]} to={[0, PAD_Y - 0.1, FRONT]} w={0.08} d={0.08} />
      <Beam from={[0, PAD_Y - 0.125, -0.1]} to={[0, PAD_Y - 0.125, 0.13]} w={0.2} d={0.04} face={[0, 1, 0]} />
      <Beam from={[0, BEAM_Y, FRONT]} to={[0, BEAM_Y, REAR - 0.02]} w={0.075} d={0.075} face={[0, 1, 0]} />
      <Beam from={[0, BEAM_Y, REAR + 0.02]} to={[0, BEAM_Y, REAR + 0.3]} w={0.092} d={0.092} face={[0, 1, 0]} finish="accent" />
      <Tube from={[0.045, BEAM_Y, REAR + 0.24]} to={[0.095, BEAM_Y, REAR + 0.24]} r={0.017} finish="red" solid="ignore" />
      <Beam from={[0, 0.05, REAR - 0.02]} to={[0, BEAM_Y + 0.03, REAR - 0.02]} w={0.075} d={0.075} />
      <Beam from={[0, BEAM_Y, REAR + 0.06]} to={ROLL} w={0.045} d={0.05} finish="accent" />
      <Block at={ROLL} size={[0.055, 0.055, 0.055]} finish="dark" />
      <RollerPair at={ROLL} />
      <FloorBar from={[0, REAR - 0.1]} to={[0, 0.42]} w={0.08} />
      <FloorBar from={[-0.34, 0.4]} to={[0.34, 0.4]} />
      <FloorBar from={[-0.3, REAR - 0.06]} to={[0.3, REAR - 0.06]} />
      <Beam from={[0, 0.06, 0.34]} to={[0, BEAM_Y - 0.06, FRONT + 0.03]} w={0.06} d={0.05} />
      <Block at={[0, 0.24, REAR + 0.24]} size={[0.42, 0.03, 0.2]} finish="touch" name="step" />
      <Beam from={[0, 0.04, REAR + 0.24]} to={[0, 0.23, REAR + 0.24]} w={0.06} d={0.08} />
      <Both>{(s) => <group key={s}>
        <Tube from={[s * 0.05, PAD_Y - 0.13, -0.04]} to={[s * 0.31, PAD_Y - 0.13, -0.04]} r={0.016} />
        <Handle from={[s * 0.31, PAD_Y - 0.13, -0.07]} to={[s * 0.31, PAD_Y - 0.13, 0.09]} />
      </group>}</Both>
    </>
  )
}

export const demos = [defineDemo({
  id: 'back_extension_horizontal',
  name: { en: 'Horizontal back extension', de: 'Rückenstrecken waagerecht', fr: 'Extension lombaire à l’horizontale', ar: 'تمديد الظهر الأفقي' },
  phases: ['lower', 'raise'],
  tempo: { out: 2, hold: 0.3, back: 1.7, rest: 0.6 },
  view: 68,
  bounds: [[-0.42, 0, -0.85], [0.42, 1.3, 1.1]],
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
    { joint: 'trunk', start: [80, 100], end: [150, 180] },
    { joint: 'knee', start: [0, 12], end: [0, 12] },
    { joint: 'spine', start: [-6, 8], end: [-6, 8] },
  ],
  Machine,
})]
