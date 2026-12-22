import { Beam, Block, Both, FloorBar, Pivot, Swing } from '../kit'
import { defineDemo, lerpN, STANDING_HIP, type V3 } from '../demo'
import { feetOn } from '../shared/body'
import { BentArm, Grip, Horn, onLever, pivotFor, Storage, sweep } from '../shared/push'

// Standing between the ends of a long fork hinged on a tower well behind the back. With the
// hinge at half the height of the press, the neutral handles go straight up from shoulder height.
const HIP_Y = STANDING_HIP - 0.012
const GRIP: V3 = [0.295, 1.47, 0.235]
const END: V3 = [0.295, 2.0, 0.09]
const P = pivotFor(GRIP, END, 1.32)
const PIVOT: V3 = [0, P[1], P[2]]
const AXIS: V3 = [1, 0, 0]
const BAR: V3 = [0, -0.16, 1]
const ANGLE = sweep(GRIP, PIVOT, AXIS, [0.218, HIP_Y + 0.4584, 0.05], 0.63)
const REAR = PIVOT[2]
/** A point on the straight line hinge→handles, `z` metres in front of the hinge. */
const arm = (x: number, z: number, up = 0): V3 => [x, PIVOT[1] + ((GRIP[1] - PIVOT[1]) * z) / (GRIP[2] - PIVOT[2]) + up, PIVOT[2] + z]
const REST = arm(0.42, 0.5)

function Machine() {
  return (
    <>
      {/* tower with the hinge */}
      <Both>{(s) => (
        <group key={s}>
          <FloorBar from={[s * 0.42, REAR - 0.25]} to={[s * 0.42, 0.42]} />
          <Beam from={[s * 0.3, 0.05, REAR]} to={[s * 0.3, PIVOT[1] + 0.08, REAR]} w={0.075} d={0.09} />
          <BentArm finish="frame" r={0.028} points={[[s * 0.42, 0.06, REAR + 0.62], [s * 0.4, 0.5, REAR + 0.4], [s * 0.3, 1.25, REAR + 0.02]]} />
          <Storage at={[s * 0.34, 0.55, REAR - 0.02]} dir={[s, 0, 0]} />
          {/* the stop the fork rests on, set just under the start height */}
          <Beam from={[s * 0.42, 0.05, REST[2]]} to={[s * 0.42, REST[1] - 0.11, REST[2]]} w={0.06} d={0.06} />
          <Block at={[s * 0.42, REST[1] - 0.085, REST[2]]} size={[0.08, 0.05, 0.09]} radius={0.015} finish="rubber" />
        </group>
      )}</Both>
      <FloorBar from={[-0.42, REAR]} to={[0.42, REAR]} />
      <FloorBar from={[-0.42, 0.42]} to={[0.42, 0.42]} w={0.06} h={0.03} />
      <Beam from={[-0.3, 1.0, REAR]} to={[0.3, 1.0, REAR]} w={0.06} d={0.06} face={[0, 1, 0]} />
      <Block at={[0, 0.004, 0.02]} size={[0.74, 0.008, 0.72]} radius={0.003} finish="mat" solid="ignore" />
      <Pivot at={[0.25, PIVOT[1], REAR]} r={0.06} width={0.05} />
      <Pivot at={[-0.25, PIVOT[1], REAR]} r={0.06} width={0.05} />
      <Swing pivot={PIVOT} axis={AXIS} angle={(k) => ANGLE * k}>
        <BentArm r={0.034} points={[[-0.26, PIVOT[1], REAR], [0.26, PIVOT[1], REAR]]} />
        <BentArm r={0.03} points={[arm(-0.42, 0.72), arm(0.42, 0.72)]} />
        <Both>{(s) => (
          <group key={s}>
            <BentArm r={0.032} points={[arm(s * 0.16, 0.02), arm(s * 0.2, 0.22), arm(s * 0.42, 0.44), arm(s * 0.42, 1.1), arm(s * 0.415, 1.38, 0.0), arm(s * 0.36, 1.455, -0.01), arm(s * 0.295, 1.42, -0.01)]} tension={0.4} />
            <Horn at={arm(s * 0.455, 0.88)} dir={[s, 0, 0]} />
            <Grip at={GRIP} bar={BAR} side={s} half={0.07} />
          </group>
        )}</Both>
      </Swing>
    </>
  )
}

export const demos = [defineDemo({
  id: 'viking_press',
  name: { en: 'Standing Viking press', de: 'Viking Press im Stehen', fr: 'Viking press debout', ar: 'ضغط الفايكنج واقفًا' },
  phases: ['press', 'lower'],
  view: 48,
  bounds: [[-0.72, 0, -1.5], [0.72, 2.12, 0.5]],
  muscles: { front_delts: 1, side_delts: 0.8, triceps: 0.6, chest: 0.25, upper_traps: 0.35, abs: 0.3 },
  pose: (k) => ({
    hips: [0, HIP_Y, 0.02],
    pelvis: { pitch: lerpN(-1, 3, k) },
    head: { pitch: 2 },
    legs: feetOn(0.15, 0.03, 12),
    arms: { ...onLever(GRIP, BAR, PIVOT, AXIS, ANGLE * k), palm: [-1, 0, 0], elbow: [0.4, -1, 0.45] },
  }),
  expect: [
    { joint: 'elbow', start: [100, 145], end: [5, 35] },
    { joint: 'shoulder', start: [20, 60], end: [140, 175] },
    { joint: 'trunk', start: [-6, 8], end: [-6, 8] },
    { joint: 'knee', start: [0, 25], end: [0, 25] },
  ],
  Machine,
})]
