import { Beam, Bent, Block, Both, Cushion, FloorBar, Handle, Pivot, Plates, Swing, Tube } from '../kit'
import { defineDemo, type DemoPose, jointsOf, lerpN, type V3 } from '../demo'
import { chestOf, SeatBase, SHOULDER_U, spineOf } from '../shared/core'
import { feetOn } from '../shared/body'
import { CONTACT } from '../demo'

// The lever turns level with the waist. Its pads hook over the shoulders and its rear end carries
// the plates: curling the chest down toward the hips lifts them. The pelvis does not move.
const HIPS: V3 = [0, 0.6, 0.02]
const LEAN = -3
const PIVOT = spineOf(HIPS, LEAN)
const curl = (k: number): number => lerpN(-3, 42, k)
const turn = (k: number): number => curl(k) - curl(0)
const chest = (k: number) => chestOf(HIPS, LEAN, curl(k))
const c0 = chest(0)
const pose = (k: number): DemoPose => {
  const c = chest(k)
  return {
    hips: HIPS,
    pelvis: { pitch: LEAN },
    spine: { pitch: curl(k) },
    head: { pitch: lerpN(0, 8, k) },
    legs: feetOn(0.15, 0.5, 8, 0.075),
    arms: { hand: c.at(0.17, 0.27, 0.285), axis: c.dir(0, 1, 0.25), palm: c.dir(-0.6, 0, -1), elbow: c.dir(0.5, -1, 0.15), r: 0.018 },
  }
}
const ankle = jointsOf(pose(0)).left_ankle
const X = 0.34
const REAR: V3 = c0.at(0, 0.02, -0.52)
const PAD_U = SHOULDER_U + 0.078

function Machine() {
  return (
    <>
      <SeatBase hips={HIPS} size={[0.38, 0.38]} rear={-0.62} front={0.72} />
      {/* the swivel under the seat, with its lock */}
      <Tube from={[0, 0.375, HIPS[2] + 0.06]} to={[0, 0.41, HIPS[2] + 0.06]} r={0.15} finish="dark" segments={40} />
      <Tube from={[0, 0.355, HIPS[2] + 0.06]} to={[0, 0.375, HIPS[2] + 0.06]} r={0.165} finish="steel" segments={40} />
      <Tube from={[0.12, 0.365, HIPS[2] + 0.17]} to={[0.21, 0.365, HIPS[2] + 0.21]} r={0.012} finish="red" solid="ignore" />
      <Block at={[0, 0.062, 0.5]} size={[0.5, 0.024, 0.3]} finish="touch" name="footrest" />
      <Both>{(s) => <group key={s}>
        <Beam from={[s * (X + 0.05), 0.03, -0.18]} to={[s * (X + 0.05), PIVOT[1] + 0.02, PIVOT[2]]} w={0.06} d={0.08} />
        <FloorBar from={[s * (X + 0.05), -0.62]} to={[s * (X + 0.05), 0.4]} />
        <Pivot at={[s * (X + 0.02), PIVOT[1], PIVOT[2]]} r={0.055} width={0.13} />
        <Beam from={[s * 0.15, ankle[1] + 0.1, ankle[2] + 0.12]} to={[s * 0.15, 0.05, 0.71]} w={0.04} d={0.04} />
        <Cushion at={[s * 0.15, ankle[1] + 0.1, ankle[2] + CONTACT.shinFront + 0.002]} normal={[0, 0, -1]} long={[0, 1, 0]} size={[0.15, 0.13]} thick={0.05} name="shin pad" />
        <Beam from={[s * (X + 0.05), 0.42, -0.08]} to={[s * 0.02, 0.36, HIPS[2] + 0.03]} w={0.05} d={0.05} />
      </group>}</Both>
      <FloorBar from={[-X - 0.05, -0.6]} to={[X + 0.05, -0.6]} />
      <Swing pivot={PIVOT} angle={turn}>
        <Both>{(s) => <group key={s}>
          <Beam from={c0.at(s * (X - 0.02), 0, 0.02)} to={[s * (X - 0.02), REAR[1], REAR[2]]} w={0.045} d={0.07} finish="accent" />
          <Bent points={[c0.at(s * (X - 0.02), 0.01, -0.12), c0.at(s * (X - 0.03), 0.3, -0.24), c0.at(s * 0.24, 0.45, -0.22), c0.at(s * 0.155, 0.468, -0.1), c0.at(s * 0.155, 0.462, 0.1), c0.at(s * 0.165, 0.42, 0.25), c0.at(s * 0.17, 0.33, 0.3)]} r={0.024} finish="accent" tension={0.4} />
          <Cushion at={c0.at(s * 0.155, PAD_U, 0.005)} normal={c0.dir(s * 0.25, -1, 0)} long={c0.dir(0, 0, 1)} size={[0.11, 0.24]} thick={0.055} name="shoulder pad" />
          <Handle from={c0.at(s * 0.17, 0.35, 0.303)} to={c0.at(s * 0.17, 0.2, 0.266)} r={0.018} />
          <Plates at={[s * (X + 0.02), REAR[1], REAR[2]]} dir={[s, 0, 0]} count={1} r={0.18} />
        </group>}</Both>
        <Beam from={[-X + 0.02, REAR[1], REAR[2] + 0.04]} to={[X - 0.02, REAR[1], REAR[2] + 0.04]} w={0.05} d={0.05} finish="accent" />
        <Tube from={c0.at(-0.27, 0.36, -0.235)} to={c0.at(0.27, 0.36, -0.235)} r={0.022} finish="accent" />
      </Swing>
    </>
  )
}

export const demos = [defineDemo({
  id: 'plate_loaded_crunch',
  name: { en: 'Plate-loaded seated crunch', de: 'Crunch im Sitzen mit Scheiben', fr: 'Crunch assis à charge libre', ar: 'طحن البطن جالسًا بالأقراص' },
  phases: ['crunch', 'return'],
  tempo: { out: 1.3, hold: 0.5, back: 2, rest: 0.35 },
  view: 62,
  bounds: [[-0.55, 0, -0.75], [0.55, 1.6, 0.82]],
  muscles: { abs: 1, obliques: 0.55, hip_flexors: 0.2 },
  pose,
  expect: [
    { joint: 'spine', start: [-8, 8], end: [32, 52] },
    { joint: 'trunk', start: [-18, 5], end: [12, 42] },
    { joint: 'hip', start: [75, 105], end: [75, 105] },
    { joint: 'elbow', start: [90, 135], end: [90, 135] },
  ],
  Machine,
})]
