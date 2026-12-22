import { Beam, Bent, Block, Both, Cushion, FloorBar, FootPlate, Handle, Plates, Shift, Tube } from '../kit'
import { CONTACT, defineDemo, lerpN, type V3 } from '../demo'

// On the back on a pad at floor level, hips under the platform, which runs straight up and
// down on two guide rods. It comes down until the knees are near the chest while the
// tailbone stays on the pad, and is pressed up to almost straight legs.
const PAD = 0.1
const HIPS: V3 = [0, PAD + CONTACT.hipToBack, 0]
const FOOT_Z = -0.055 // over the hips, so that the heels stay on the platform at the bottom
const HIGH = 1.11 // underside of the platform, legs almost straight
const LOW = 0.862
const plateY = (k: number): number => lerpN(HIGH, LOW, k)
const X = 0.44
const ROD_Z = 0
const TOP = 1.84

function Machine() {
  return (
    <>
      {/* the pad on the floor, with a head wedge */}
      <Cushion at={[0, PAD, -0.24]} normal={[0, 1, 0]} long={[0, 0, 1]} size={[0.44, 0.74]} thick={0.07} />
      <Cushion at={[0, PAD + 0.045, -0.74]} normal={[0, 1, 0.12]} long={[0, -0.12, 1]} size={[0.3, 0.24]} thick={0.075} name="head pad" />
      <Beam from={[0, 0.045, -0.92]} to={[0, 0.045, 0.32]} w={0.1} d={0.05} face={[0, 1, 0]} solid="ignore" />
      <FloorBar from={[-0.24, -0.9]} to={[0.24, -0.9]} />
      <Both>{(s) => <group key={s}>
        <FloorBar from={[s * X, -0.32]} to={[s * X, 0.62]} />
        {/* guide rod and the upright that carries it */}
        <Tube from={[s * X, 0.05, ROD_Z]} to={[s * X, TOP, ROD_Z]} r={0.022} finish="steel" />
        <Beam from={[s * X, 0.04, 0.42]} to={[s * X, TOP, ROD_Z + 0.12]} w={0.07} d={0.07} />
        <Beam from={[s * X, TOP, ROD_Z - 0.05]} to={[s * X, TOP, ROD_Z + 0.16]} w={0.07} d={0.06} face={[0, 1, 0]} />
        <Block at={[s * X, 0.06, ROD_Z]} size={[0.09, 0.06, 0.09]} finish="dark" />
        {/* safety stop on the rod, and its swivel catch */}
        <Tube from={[s * X, 0.755, ROD_Z]} to={[s * X, 0.8, ROD_Z]} r={0.042} finish="rubber" name="stop" />
        <Tube from={[s * X, 0.72, ROD_Z]} to={[s * X, 0.755, ROD_Z]} r={0.036} finish="red" name="stop" />
        {/* handles beside the hips */}
        <Bent points={[[s * X, 0.06, 0.2], [s * X, 0.2, 0.2], [s * 0.36, 0.25, 0.16], [s * 0.36, 0.25, 0.1]]} r={0.016} tension={0.3} />
        <Handle from={[s * 0.36, 0.25, 0.12]} to={[s * 0.36, 0.25, -0.06]} />
      </group>}</Both>
      <Beam from={[-X, TOP, ROD_Z + 0.08]} to={[X, TOP, ROD_Z + 0.08]} w={0.07} d={0.07} />
      <FloorBar from={[-X, 0.32]} to={[X, 0.32]} />
      <FloorBar from={[-X, 0.58]} to={[X, 0.58]} />
      <Shift by={(k) => [0, plateY(k) - HIGH, 0]}>
        <FootPlate at={[0, HIGH, FOOT_Z]} normal={[0, -1, 0]} long={[0, 0, 1]} size={[0.62, 0.42]} />
        <Beam from={[-X, HIGH + 0.07, ROD_Z]} to={[X, HIGH + 0.07, ROD_Z]} w={0.08} d={0.07} finish="accent" />
        <Both>{(s) => <group key={s}>
          <Beam from={[s * 0.2, HIGH + 0.035, FOOT_Z - 0.18]} to={[s * 0.2, HIGH + 0.035, FOOT_Z + 0.18]} w={0.04} d={0.04} face={[0, 1, 0]} finish="accent" />
          <Beam from={[s * 0.2, HIGH + 0.09, ROD_Z]} to={[s * X, HIGH + 0.28, ROD_Z]} w={0.045} d={0.045} finish="accent" />
          <Tube from={[s * X, HIGH - 0.02, ROD_Z]} to={[s * X, HIGH + 0.36, ROD_Z]} r={0.042} finish="dark" name="slide" />
          <Plates at={[s * (X + 0.06), HIGH + 0.27, ROD_Z]} dir={[s, 0, 0]} count={2} r={0.21} />
        </group>}</Both>
      </Shift>
    </>
  )
}

export const demos = [defineDemo({
  id: 'vertical_leg_press',
  name: { en: 'Vertical leg press', de: 'Vertikale Beinpresse', fr: 'Presse à cuisses verticale', ar: 'ضغط الساقين العمودي' },
  phases: ['lower', 'press'],
  tempo: { out: 2, hold: 0.25, back: 1.5, rest: 0.35 },
  view: 74,
  elevation: 12,
  bounds: [[-0.68, 0, -0.98], [0.68, 1.9, 0.7]],
  muscles: { quads: 1, glutes: 0.8, hamstrings: 0.35, calves: 0.2 },
  pose: (k) => ({
    hips: HIPS,
    pelvis: { pitch: -90 },
    head: { pitch: 6 },
    legs: { foot: [0.14, plateY(k), FOOT_Z], up: [0, -1, 0], forward: [0.14, 0, -1], knee: [0.25, 1, -1] },
    arms: { hand: [0.36, 0.25, 0.03], axis: [0, 0, 1], palm: [-0.35, -1, 0], elbow: [0.6, -0.5, -0.6] },
  }),
  expect: [
    { joint: 'knee', start: [5, 35], end: [80, 110] },
    { joint: 'hip', start: [75, 105], end: [115, 142] },
    { joint: 'ankle', start: [-20, 20], end: [-45, -20] },
    { joint: 'trunk', start: [-95, -80], end: [-95, -80] },
  ],
  Machine,
})]
