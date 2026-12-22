import { Beam, Bent, Block, Both, Cushion, Handle, Pivot, Swing, Tube } from '../kit'
import { add } from '../../three/vec'
import { CONTACT, defineDemo, type DemoPose, jointsOf, lerpN, type V3 } from '../demo'
import { feetOn } from '../shared/body'
import { chestOf, LeverStack, RollerPair, SeatBase, spineOf } from '../shared/core'

// The pelvis stays in the seat, the shins behind the rollers. The lever's axle is level with the
// waist, where the spine curls, so shoulders, elbow pads and grips all travel on one arc with it.
const HIPS: V3 = [0, 0.585, 0]
const LEAN = -6
const PIVOT = spineOf(HIPS, LEAN)
const curl = (k: number): number => lerpN(-2, 42, k)
const turn = (k: number): number => curl(k) - curl(0)
const chest = (k: number) => chestOf(HIPS, LEAN, curl(k))
const c0 = chest(0)
const FEET = feetOn(0.12, 0.45, 6, 0.07)
const pose = (k: number): DemoPose => {
  const c = chest(k)
  return {
    hips: HIPS,
    pelvis: { pitch: LEAN },
    spine: { pitch: curl(k) },
    head: { pitch: lerpN(2, 10, k) },
    legs: FEET,
    arms: { hand: c.at(0.205, 0.5, 0.17), axis: c.dir(0.05, 1, 0.1), palm: c.dir(-1, 0, -0.35), elbow: c.dir(0.25, -0.55, 1), r: 0.017 },
  }
}
const j0 = jointsOf(pose(0))
const elbow = j0.left_elbow
const ankle = j0.left_ankle
const X = 0.33

function Machine() {
  return (
    <>
      <SeatBase hips={HIPS} rear={-0.42} front={0.62} back={{ pitch: LEAN, along: 0.2, length: 0.34 }} />
      <Block at={[0, 0.056, 0.46]} size={[0.42, 0.024, 0.28]} finish="touch" name="footrest" />
      <RollerPair at={[0, ankle[1] + 0.1, ankle[2] + CONTACT.shinFront + 0.056]} r={0.052} half={0.12} length={0.19} />
      <Beam from={[0, 0.06, 0.6]} to={[0, ankle[1] + 0.1, ankle[2] + 0.084]} w={0.05} d={0.05} />
      <LeverStack pivot={PIVOT} x={-X - 0.05} stack={[-0.68, -0.14]} angle={turn} joinZ={-0.14} />
      <Beam from={[X + 0.05, 0.03, -0.14]} to={[X + 0.05, PIVOT[1], PIVOT[2]]} w={0.05} d={0.08} />
      <Beam from={[0, 0.034, -0.14]} to={[X + 0.05, 0.034, -0.14]} w={0.07} d={0.05} face={[0, 1, 0]} />
      <Swing pivot={PIVOT} angle={turn}>
        <Both>{(s) => <group key={s}>
          <Pivot at={[s * X, PIVOT[1], PIVOT[2]]} r={0.05} width={0.05} />
          <Bent points={[c0.at(s * X, 0, 0), c0.at(s * X, 0.18, -0.09), c0.at(s * X, 0.48, -0.17), c0.at(s * (X - 0.02), 0.62, -0.1), c0.at(s * 0.235, 0.645, 0.04), c0.at(s * 0.205, 0.61, 0.158), c0.at(s * 0.205, 0.55, 0.168)]} r={0.023} finish="accent" tension={0.35} />
          <Handle from={c0.at(s * 0.202, 0.43, 0.163)} to={c0.at(s * 0.208, 0.575, 0.177)} r={0.017} />
          {/* pads the backs of the upper arms push down */}
          <Cushion at={add([s * elbow[0], elbow[1], elbow[2]], c0.dir(0, -CONTACT.elbow + 0.012, -0.005))} normal={c0.dir(0, 1, -0.25)} long={c0.dir(0, 0.25, 1)} size={[0.12, 0.17]} thick={0.05} name="elbow pad" />
          <Tube from={add([s * elbow[0], elbow[1], elbow[2]], c0.dir(0, -0.085, 0))} to={c0.at(s * X, 0.02, 0.03)} r={0.018} finish="accent" />
        </group>}</Both>
        <Tube from={c0.at(-X, 0.48, -0.17)} to={c0.at(X, 0.48, -0.17)} r={0.023} finish="accent" />
      </Swing>
    </>
  )
}

export const demos = [defineDemo({
  id: 'machine_crunch',
  name: { en: 'Seated machine crunch', de: 'Crunch an der Bauchmaschine', fr: 'Crunch assis à la machine', ar: 'طحن البطن على الجهاز' },
  phases: ['crunch', 'return'],
  tempo: { out: 1.3, hold: 0.45, back: 2, rest: 0.35 },
  view: 58,
  bounds: [[-0.82, 0, -0.55], [0.48, 1.55, 0.8]],
  muscles: { abs: 1, obliques: 0.45, hip_flexors: 0.2 },
  pose,
  expect: [
    { joint: 'spine', start: [-8, 8], end: [32, 52] },
    { joint: 'trunk', start: [-20, 0], end: [10, 40] },
    { joint: 'hip', start: [75, 105], end: [75, 105] },
    { joint: 'elbow', start: [105, 140], end: [105, 140] },
  ],
  Machine,
})]
