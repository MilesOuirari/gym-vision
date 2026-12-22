import { Beam, Bent, Block, Both, Cushion, FloorBar, FootPlate, Handle, Pivot, Roller, Swing, Tube } from '../kit'
import { BODY, defineDemo, lerpN, STANDING_HIP, type V3 } from '../demo'
import { chestPad, shouldersOf, trunkOf } from '../shared/body'
import { ahead, at, down, flexFor, kneeOf, rollerOn, WeightArm } from '../shared/legs_b'
import { addScaled, scale } from '../../three/vec'

// Standing on one leg, trunk leaning onto the chest pad. The working thigh hangs straight down
// in the middle lane against its pad and stays there; only the knee bends.
const LANE = BODY.hipHalf // the body stands this far to its right, so that the left leg is in the middle
const STEP = 0.09
const HIPS: V3 = [-LANE, STEP + STANDING_HIP - 0.012, 0]
const PITCH = 30
const THIGH = 0
const KNEE = at(0, kneeOf(HIPS, THIGH))
const START = 10
const END = 108
const bend = (k: number): number => lerpN(START, END, k)
const turn = (k: number): number => bend(k) - START
const R = 0.05
const ALONG = 0.355
const PAD = rollerOn(KNEE, THIGH - START, 'back', ALONG, R)
const { up: trunk, front: chest } = trunkOf(PITCH)
const SHOULDER = shouldersOf(HIPS, PITCH)
const BAR: V3 = [0, SHOULDER[1] - 0.2, SHOULDER[2] + 0.36]
const X = 0.135
const crank = (k: number): V3 => at(X, addScaled(KNEE, down(THIGH - bend(k)), 0.16))
const MAST: V3 = [0, 0, 0.42]

function Machine() {
  const arm = addScaled(KNEE, down(THIGH - START), ALONG)
  const f = ahead(THIGH)
  const thighPad = addScaled(addScaled(at(0, HIPS), down(THIGH), 0.29), f, 0.098)
  const pad = chestPad(at(0, HIPS), PITCH, 0.24)
  const behind = addScaled(pad.at, chest, 0.11)
  return (
    <>
      <Cushion {...pad} size={[0.46, 0.36]} thick={0.08} name="chest pad" />
      <Beam from={[0, 0.05, MAST[2]]} to={[0, BAR[1] - 0.05, MAST[2]]} w={0.09} d={0.08} />
      <Beam from={addScaled(behind, trunk, -0.12)} to={addScaled(behind, trunk, 0.13)} w={0.12} d={0.035} face={chest} />
      <Beam from={behind} to={[0, behind[1] - 0.03, MAST[2]]} w={0.06} d={0.06} face={[0, 1, 0]} />
      {/* thigh pad of the working leg */}
      <Cushion at={thighPad} normal={scale(f, -1)} long={[0, 1, 0]} size={[0.18, 0.24]} name="thigh pad" />
      <Beam from={[0, thighPad[1], thighPad[2] + 0.08]} to={[0, thighPad[1], MAST[2]]} w={0.07} d={0.06} face={[0, 1, 0]} />
      {/* bar to hold, in front of the chest pad */}
      <Beam from={[0, BAR[1] - 0.07, MAST[2]]} to={[0, BAR[1] - 0.07, BAR[2] - 0.05]} w={0.06} d={0.05} face={[0, 1, 0]} />
      <Both>{(s) => <Bent key={s} points={[[0, BAR[1] - 0.07, BAR[2] - 0.08], [s * 0.12, BAR[1] - 0.07, BAR[2] - 0.06], [s * 0.36, BAR[1] - 0.03, BAR[2] - 0.03], [s * 0.37, BAR[1], BAR[2]]]} r={0.017} tension={0.25} />}</Both>
      <Handle from={[-0.39, BAR[1], BAR[2]]} to={[0.39, BAR[1], BAR[2]]} />
      {/* a low step on each side for the support leg */}
      <Both>{(s) => <group key={s}>
        <FootPlate at={[s * 0.235, STEP, 0.05]} normal={[0, 1, 0]} long={[0, 0, 1]} size={[0.17, 0.4]} />
        <Block at={[s * 0.235, (STEP - 0.03) / 2, 0.05]} size={[0.15, STEP - 0.03, 0.36]} finish="dark" name="step" />
        <Beam from={[0, 0.031, 0.2]} to={[s * 0.2, 0.031, 0.2]} w={0.06} d={0.05} face={[0, 1, 0]} />
      </group>}</Both>
      <FloorBar from={[0, 0.1]} to={[0, 0.8]} w={0.09} />
      <FloorBar from={[-0.36, 0.74]} to={[0.36, 0.74]} />
      <FloorBar from={[-0.36, -0.42]} to={[-0.36, 0.44]} w={0.06} />
      <FloorBar from={[0.36, -0.42]} to={[0.36, 0.44]} w={0.06} />
      <FloorBar from={[-0.4, 0.42]} to={[0.4, 0.42]} />
      {/* lever: turns in line with the knee */}
      <Bent points={[[0.02, thighPad[1] - 0.02, MAST[2] - 0.05], [0.1, thighPad[1] - 0.03, MAST[2] - 0.08], [0.108, KNEE[1], 0.2], [0.108, KNEE[1], KNEE[2]]]} r={0.02} tension={0.2} />
      <Swing pivot={KNEE} angle={turn}>
        <Pivot at={at(0.12, KNEE)} r={0.042} width={0.06} />
        <Beam from={at(X, KNEE)} to={at(X, arm)} w={0.026} d={0.05} finish="accent" />
        <Beam from={at(X, addScaled(arm, down(THIGH - START), -0.02))} to={at(X, PAD)} w={0.026} d={0.045} finish="accent" />
        <Tube from={at(X + 0.01, PAD)} to={at(-0.09, PAD)} r={0.013} finish="steel" />
        <Roller from={at(0.105, PAD)} to={at(-0.105, PAD)} r={R} />
        <Tube from={at(X - 0.02, crank(0))} to={at(X + 0.02, crank(0))} r={0.018} finish="dark" solid="ignore" />
      </Swing>
      <WeightArm from={crank} pivot={[0, 0.24, 0.36]} r={0.4} rod={0.27} peg={0.42} x={-0.42} />
      <Beam from={[0.1, 0.05, 0.36]} to={[0.1, 0.26, 0.36]} w={0.05} d={0.06} />
      <Beam from={[-0.36, 0.05, 0.36]} to={[-0.36, 0.26, 0.36]} w={0.05} d={0.06} />
    </>
  )
}

const hand = (dx: number): V3 => [HIPS[0] + dx, BAR[1], BAR[2]]
export const demos = [defineDemo({
  id: 'standing_leg_curl',
  name: { en: 'Standing single-leg curl', de: 'Einbeiniges Beinbeugen stehend', fr: 'Flexion d’une jambe debout', ar: 'ثني ساق واحدة واقفًا' },
  phases: ['curl', 'lower'],
  tempo: { out: 1.2, hold: 0.4, back: 2 },
  view: 104,
  bounds: [[-0.56, 0, -0.62], [0.42, 1.75, 0.86]],
  works: 'left',
  muscles: { hamstrings: 1, calves: 0.35, glutes: 0.3 },
  pose: (k) => ({
    hips: HIPS,
    pelvis: { pitch: PITCH },
    head: { pitch: -12 },
    legs: {
      left: { flex: flexFor(THIGH, PITCH), bend: bend(k), ankle: -4 },
      right: { foot: [-0.235, STEP, 0.04], forward: [-0.1, 0, 1], knee: [-0.05, 0.1, 1] },
    },
    arms: {
      left: { hand: hand(0.25), axis: [1, 0, 0], palm: [0, -1, 0.3], elbow: [0.8, -0.8, 0] },
      right: { hand: hand(-0.25), axis: [1, 0, 0], palm: [0, -1, 0.3], elbow: [-0.8, -0.8, 0] },
    },
  }),
  expect: [
    { joint: 'knee', side: 'left', start: [3, 22], end: [95, 125] },
    { joint: 'hip', side: 'left', start: [15, 40], end: [15, 40] },
    { joint: 'knee', side: 'right', start: [3, 25], end: [3, 25] },
    { joint: 'trunk', start: [20, 40], end: [20, 40] },
  ],
  Machine,
})]
