import { Beam, Block, Both, Cushion, FloorBar, Handle, Tube } from '../kit'
import { defineDemo, jointsOf, lerpN, type V3 } from '../demo'
import { backPad } from '../shared/body'
import { hipsBelow, spineOf } from '../shared/core'

// The forearms carry the body and the back stays on its pad, so the chest never moves. The
// knees rise and at the top the pelvis curls up off the lower back, turning about the waist.
const HANG: V3 = [0, 1.13, 0]
const WAIST = spineOf(HANG, 0)
const tuck = (k: number): number => lerpN(0, -26, k ** 1.5)
const GRIP: V3 = [0.31, 1.318, 0.385]
const pose = (k: number) => ({
  hips: hipsBelow(WAIST, tuck(k)),
  pelvis: { pitch: tuck(k) },
  spine: { pitch: -tuck(k) },
  head: { pitch: lerpN(0, 10, k) },
  legs: { flex: lerpN(4, 94, k), bend: lerpN(10, 100, k), abduct: -1, ankle: lerpN(30, 18, k) },
  arms: { hand: GRIP, axis: [0, 1, -0.12] as V3, palm: [-1, 0, 0] as V3, elbow: [0.32, -1, -0.02] as V3, r: 0.017 },
})
const elbow = jointsOf(pose(0)).left_elbow
const PAD_Y = elbow[1] - 0.04
const PAD_Z = elbow[2] + 0.1
const UP_Z = -0.24
const X = elbow[0]

function Machine() {
  return (
    <>
      <Cushion {...backPad(HANG, 0, 0.33)} size={[0.34, 0.66]} thick={0.07} />
      <Beam from={[0, 1.18, UP_Z]} to={[0, 1.18, -0.16]} w={0.1} d={0.05} />
      <Beam from={[0, 1.62, UP_Z]} to={[0, 1.62, -0.16]} w={0.1} d={0.05} />
      <Beam from={[0, 1.1, UP_Z + 0.02]} to={[0, 1.7, UP_Z + 0.02]} w={0.07} d={0.05} />
      <Beam from={[-X, 1.18, UP_Z]} to={[X, 1.18, UP_Z]} w={0.06} d={0.06} />
      <Beam from={[-X, 1.66, UP_Z]} to={[X, 1.66, UP_Z]} w={0.06} d={0.06} />
      <Beam from={[-X, 0.34, UP_Z - 0.03]} to={[X, 0.34, UP_Z - 0.03]} w={0.06} d={0.06} />
      <Both>{(s) => <group key={s}>
        <Beam from={[s * X, 0.04, UP_Z - 0.05]} to={[s * X, 1.7, UP_Z]} w={0.07} d={0.07} />
        <Cushion at={[s * X, PAD_Y, PAD_Z]} normal={[0, 1, 0]} long={[0, 0, 1]} size={[0.13, 0.36]} thick={0.06} name="arm pad" />
        <Beam from={[s * X, PAD_Y - 0.09, UP_Z]} to={[s * X, PAD_Y - 0.09, PAD_Z + 0.25]} w={0.05} d={0.05} face={[0, 1, 0]} />
        <Beam from={[s * X, 1.0, UP_Z]} to={[s * X, PAD_Y - 0.1, PAD_Z + 0.02]} w={0.045} d={0.04} />
        <Tube from={[s * GRIP[0], PAD_Y - 0.1, GRIP[2] + 0.01]} to={[s * GRIP[0], GRIP[1] - 0.05, GRIP[2] + 0.006]} r={0.014} />
        <Handle from={[s * GRIP[0], GRIP[1] - 0.06, GRIP[2] + 0.007]} to={[s * GRIP[0], GRIP[1] + 0.08, GRIP[2] - 0.01]} r={0.017} />
        {/* dip handles on the far side of the frame */}
        <Tube from={[s * X, 1.24, UP_Z]} to={[s * (X - 0.02), 1.24, UP_Z - 0.14]} r={0.019} />
        <Handle from={[s * (X - 0.02), 1.24, UP_Z - 0.12]} to={[s * (X - 0.05), 1.24, UP_Z - 0.4]} r={0.019} />
        {/* foot pegs to climb on */}
        <Beam from={[s * X, 0.32, UP_Z - 0.03]} to={[s * X, 0.32, 0.06]} w={0.045} d={0.045} face={[0, 1, 0]} />
        <Block at={[s * (X - 0.03), 0.352, 0.0]} size={[0.13, 0.02, 0.16]} finish="touch" name="foot peg" />
        <FloorBar from={[s * X, UP_Z - 0.32]} to={[s * X, 0.42]} />
      </group>}</Both>
      <FloorBar from={[-X, UP_Z - 0.05]} to={[X, UP_Z - 0.05]} />
    </>
  )
}

export const demos = [defineDemo({
  id: 'vertical_knee_raise',
  name: { en: 'Vertical knee raise', de: 'Knieheben im Stütz', fr: 'Relevé de genoux à la chaise romaine', ar: 'رفع الركبتين على الكرسي الروماني' },
  phases: ['raise', 'lower'],
  tempo: { out: 1.3, hold: 0.45, back: 2, rest: 0.4 },
  view: 52,
  bounds: [[-0.45, 0, -0.66], [0.45, 1.98, 0.62]],
  muscles: { abs: 1, hip_flexors: 0.85, obliques: 0.45 },
  pose,
  expect: [
    { joint: 'hip', start: [-5, 15], end: [80, 110] },
    { joint: 'knee', start: [0, 20], end: [80, 115] },
    { joint: 'spine', start: [-6, 6], end: [15, 40] },
    { joint: 'elbow', start: [75, 105], end: [75, 105] },
  ],
  Machine,
})]
