import { type HandOn, lerpN } from '../../machines/demo'
import { Beam, Both, Cushion, FloorBar, Tube } from '../../machines/kit'
import { STRAIGHT, trunkFrom } from '../body'
import { defineMove } from '../demo'

// Only the upper back stays on the bench, held down by the hands beside the head. The body from
// shoulders to toes is one rigid line that sinks from steep to nearly level; the hips never bend.
const TOP = 0.46
const RAIL = { x: 0.175, y: TOP - 0.045, z: -0.24 }
const HAND: HandOn = { hand: [RAIL.x, RAIL.y, RAIL.z], axis: [0, 0, 1], palm: [-1, 0.2, 0], elbow: [0.25, 1, -0.2], r: 0.016 }

function Bench() {
  return (
    <>
      <Cushion at={[0, TOP, 0.32]} normal={[0, 1, 0]} long={[0, 0, 1]} size={[0.28, 1.4]} thick={0.07} />
      <Beam from={[0, TOP - 0.1, -0.33]} to={[0, TOP - 0.1, 0.95]} w={0.07} d={0.05} face={[0, 1, 0]} />
      {[-0.22, 0.82].map((z) => <group key={z}>
        <Beam from={[0, 0.05, z]} to={[0, TOP - 0.11, z]} w={0.06} d={0.06} />
        <FloorBar from={[-0.27, z]} to={[0.27, z]} />
      </group>)}
      {/* a grab rail on each side of the head end */}
      <Both>{(s) => <group key={s}>
        <Tube from={[s * RAIL.x, RAIL.y, -0.36]} to={[s * RAIL.x, RAIL.y, -0.12]} r={0.016} finish="touch" solid="ignore" name="handle" />
        {[-0.345, -0.135].map((z) => <Tube key={z} from={[0, TOP - 0.1, z]} to={[s * RAIL.x, RAIL.y, z]} r={0.011} finish="steel" solid="ignore" />)}
      </group>}</Both>
    </>
  )
}

export const demo = defineMove('dragon_flag', {
  phases: ['lower', 'raise'],
  tempo: { out: 2.6, hold: 0.3, back: 1.5, rest: 0.4 },
  view: 76,
  elevation: 9,
  bounds: [[-0.4, 0, -0.5], [0.4, 1.75, 1.5]],
  muscles: { abs: 1, lats: 0.75, hip_flexors: 0.7, obliques: 0.55, glutes: 0.5, lower_back: 0.35, triceps: 0.3 },
  pose: (k) => ({
    ...trunkFrom([0, TOP + lerpN(0.148, 0.102, k), 0], lerpN(-146, -98, k), { spine: lerpN(10, 2, k), head: lerpN(58, 8, k) }),
    legs: { ...STRAIGHT, flex: 1 },
    arms: HAND,
  }),
  expect: [
    { joint: 'trunk', start: [-165, -135], end: [-108, -92] },
    { joint: 'hip', start: [-8, 10], end: [-8, 10] },
    { joint: 'knee', start: [0, 12], end: [0, 12] },
    { joint: 'spine', start: [-8, 15], end: [-8, 15] },
  ],
  Machine: Bench,
})
