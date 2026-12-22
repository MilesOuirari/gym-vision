import { Beam, Bent, Block, Both, Cushion, FloorBar, FootPlate, Handle, Pivot, Swing, Tube } from '../kit'
import { BODY, defineDemo, lerpN, STANDING_HIP, type V3 } from '../demo'
import { chestPad, shouldersOf, trunkOf } from '../shared/body'
import { at, Cam, flexFor, KickLever, soleOf, StackLine } from '../shared/legs_b'
import { addScaled } from '../../three/vec'

// Trunk leaning on the pad, standing on the right leg. The left foot is on the plate of a lever
// that turns in line with the hip: the thigh swings from under the body to in line with the trunk.
const LANE = BODY.hipHalf // the body stands this far to its right, so that the left leg is in the middle
const STEP = 0.16
const HIPS: V3 = [-LANE, STEP + STANDING_HIP - 0.014, 0]
const PITCH = 38
const START = 38 // direction of the working thigh, forward of straight down
const END = -34
const KNEE_BEND = 62
const thigh = (k: number): number => lerpN(START, END, k)
const turn = (k: number): number => START - thigh(k)
const HIP = at(0, HIPS)
const SOLE = soleOf(HIP, START, KNEE_BEND)
const { up: trunk, front: chest } = trunkOf(PITCH)
const SHOULDER = shouldersOf(HIPS, PITCH)
const BAR: V3 = [0, SHOULDER[1] - 0.24, SHOULDER[2] + 0.33]
const MAST: V3 = [0, 0, 0.55]
const X = -0.42

function Machine() {
  const pad = chestPad(at(0, HIPS), PITCH, 0.25)
  const behind = addScaled(pad.at, chest, 0.115)
  return (
    <>
      <Cushion {...pad} size={[0.46, 0.38]} thick={0.085} name="chest pad" />
      <Beam from={addScaled(behind, trunk, -0.13)} to={addScaled(behind, trunk, 0.14)} w={0.14} d={0.035} face={chest} />
      <Beam from={[0, 0.05, MAST[2]]} to={[0, BAR[1] - 0.04, MAST[2]]} w={0.1} d={0.08} />
      <Beam from={addScaled(behind, trunk, -0.04)} to={[0, behind[1] - 0.16, MAST[2]]} w={0.07} d={0.06} face={[0, 1, 0]} />
      <Both>{(s) => <group key={s}>
        <Bent points={[[0, BAR[1] - 0.07, MAST[2]], [s * 0.14, BAR[1] - 0.06, MAST[2]], [s * 0.37, BAR[1] - 0.03, BAR[2] - 0.03], [s * 0.37, BAR[1], BAR[2]]]} r={0.018} tension={0.3} />
      </group>}</Both>
      <Handle from={[-0.39, BAR[1], BAR[2]]} to={[0.39, BAR[1], BAR[2]]} />
      {/* raised platform for the standing leg */}
      <FootPlate at={[0, STEP, 0.06]} normal={[0, 1, 0]} long={[0, 0, 1]} size={[0.66, 0.36]} />
      <Block at={[0, STEP - 0.045, 0.06]} size={[0.68, 0.035, 0.38]} finish="dark" name="platform" />
      <Both>{(s) => <Beam key={s} from={[s * 0.29, 0.03, 0.06]} to={[s * 0.29, STEP - 0.05, 0.06]} w={0.05} d={0.3} />}</Both>
      <FloorBar from={[-0.29, -0.2]} to={[-0.29, 0.6]} />
      <FloorBar from={[0.29, -0.2]} to={[0.29, 0.6]} />
      <FloorBar from={[-0.52, 0.55]} to={[0.4, 0.55]} />
      <Beam from={[0, 0.031, 0.55]} to={[0, 0.031, 0.84]} w={0.08} d={0.05} face={[0, 1, 0]} />
      {/* side column with the shaft, level with the hip joints */}
      <Beam from={[X - 0.055, 0.03, 0.02]} to={[X - 0.055, HIPS[1] + 0.05, 0.02]} w={0.06} d={0.1} />
      <FloorBar from={[X - 0.055, -0.3]} to={[X - 0.055, 0.7]} />
      <Swing pivot={HIP} angle={turn}>
        <Pivot at={at(X - 0.02, HIP)} r={0.055} width={0.1} />
        <KickLever hip={HIP} sole={SOLE} x={X} />
        <Cam at={at(X - 0.105, HIP)} r={0.1} />
        <Tube from={at(X, HIP)} to={at(X - 0.1, HIP)} r={0.02} finish="steel" solid="ignore" />
      </Swing>
      <StackLine at={[0, 0.88]} yaw={180} height={1.6} lift={(k) => 0.3 * k} path={() => [[X - 0.105, 0.1, 0.66], [X - 0.105, 0.09, -0.1], [X - 0.105, HIPS[1], -0.1]]} />
      <Block at={[X - 0.105, 0.09, 0.66]} size={[0.05, 0.12, 0.09]} finish="dark" solid="ignore" name="pulley housing" />
      <Block at={[X - 0.105, 0.08, -0.1]} size={[0.05, 0.1, 0.1]} finish="dark" solid="ignore" name="pulley housing" />
    </>
  )
}

const hand = (dx: number): V3 => [HIPS[0] + dx, BAR[1], BAR[2]]
export const demos = [defineDemo({
  id: 'glute_kickback_standing',
  name: { en: 'Standing glute kickback', de: 'Glute-Kickback stehend', fr: 'Kickback fessiers debout', ar: 'ركل خلفي للأرداف واقفًا' },
  phases: ['push', 'return'],
  tempo: { out: 1.2, hold: 0.45, back: 2 },
  view: 100,
  bounds: [[-0.62, 0, -0.98], [0.42, 1.85, 1.02]],
  works: 'left',
  muscles: { glutes: 1, hamstrings: 0.55, quads: 0.3 },
  pose: (k) => ({
    hips: HIPS,
    pelvis: { pitch: PITCH },
    head: { pitch: -14 },
    legs: {
      left: { flex: flexFor(thigh(k), PITCH), bend: KNEE_BEND, ankle: 0 },
      right: { foot: [-0.225, STEP, 0.045], forward: [-0.08, 0, 1], knee: [-0.05, 0.1, 1] },
    },
    arms: {
      left: { hand: hand(0.25), axis: [1, 0, 0], palm: [0, -1, 0.3], elbow: [0.8, -0.8, 0] },
      right: { hand: hand(-0.25), axis: [1, 0, 0], palm: [0, -1, 0.3], elbow: [-0.8, -0.8, 0] },
    },
  }),
  expect: [
    { joint: 'hip', side: 'left', start: [65, 90], end: [-8, 15] },
    { joint: 'hip', side: 'right', start: [28, 50], end: [28, 50] },
    { joint: 'knee', side: 'right', start: [3, 25], end: [3, 25] },
    { joint: 'spine', start: [-8, 8], end: [-8, 8] },
    { joint: 'trunk', start: [28, 48], end: [28, 48] },
  ],
  Machine,
})]
