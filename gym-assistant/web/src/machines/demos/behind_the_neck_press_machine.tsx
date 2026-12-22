import { Beam, Both, Handle, Pivot, Swing } from '../kit'
import { defineDemo, turned, type V3 } from '../demo'
import { feetOn } from '../shared/body'
import { Base, BentArm, pivotFor, PressSeat, RearStack, shoulderOf, sweep } from '../shared/push'

// Bolt upright, low back pad so that nothing is behind the neck. One wide bar on a yoke hinged
// behind: it starts at ear level just behind the head and rises to straight over the shoulders.
const HIPS: V3 = [0, 0.56, 0.08]
const LEAN = -1
const GRIP: V3 = [0.43, 1.235, -0.045]
const END: V3 = [0.43, 1.6, 0.06]
const P = pivotFor(GRIP, END, 0.74)
const PIVOT: V3 = [0, P[1], P[2]]
const AXIS: V3 = [1, 0, 0]
const ANGLE = sweep(GRIP, PIVOT, AXIS, shoulderOf(HIPS, LEAN), 0.625)
const COLUMN = PIVOT[2] - 0.03
const STACK_Z = COLUMN - 0.32

function Machine() {
  const mount = 0.34 // half the distance between the hinges
  return (
    <>
      <PressSeat hips={HIPS} lean={LEAN} post={0.18} back={0.44} backAlong={0.2} backWidth={0.3} column={[0, 0.78, COLUMN]} />
      <Base front={0.36} back={STACK_Z} half={0.32} halfBack={0.36} />
      <Beam from={[0, 0.04, COLUMN]} to={[0, 1.9, COLUMN]} w={0.1} d={0.09} />
      <Beam from={[0, 1.82, STACK_Z]} to={[0, 1.82, COLUMN]} w={0.07} d={0.05} face={[0, 1, 0]} />
      <Beam from={[-mount, PIVOT[1], PIVOT[2]]} to={[mount, PIVOT[1], PIVOT[2]]} w={0.075} d={0.075} face={[0, 1, 0]} />
      <Swing pivot={PIVOT} axis={AXIS} angle={(k) => ANGLE * k}>
        {/* the bar, one piece from side to side */}
        <BentArm r={0.016} finish="steel" points={[[-0.62, GRIP[1], GRIP[2]], [0.62, GRIP[1], GRIP[2]]]} />
        <Both>{(s) => (
          <group key={s}>
            <Pivot at={[s * (mount + 0.03), PIVOT[1], PIVOT[2]]} r={0.058} width={0.1} />
            <BentArm tension={0.35} points={[[s * (mount + 0.05), PIVOT[1], PIVOT[2]], [s * 0.54, PIVOT[1] - 0.03, PIVOT[2] + 0.1], [s * 0.61, PIVOT[1] - 0.16, PIVOT[2] + 0.4], [s * 0.61, GRIP[1], GRIP[2] - 0.01]]} />
            <Handle from={[s * 0.34, GRIP[1], GRIP[2]]} to={[s * 0.53, GRIP[1], GRIP[2]]} r={0.0175} />
          </group>
        )}</Both>
      </Swing>
      <RearStack z={STACK_Z} height={1.95} lift={(k) => 0.34 * k} to={[0, 1.93, COLUMN]} chosen={4} />
    </>
  )
}

export const demos = [defineDemo({
  id: 'behind_neck_press',
  name: { en: 'Machine behind-the-neck press', de: 'Nackendrücken an der Maschine', fr: 'Développé nuque à la machine', ar: 'ضغط خلف الرقبة على الجهاز' },
  phases: ['press', 'lower'],
  tempo: { out: 1.4, hold: 0.3, back: 2.1 },
  view: 46,
  bounds: [[-0.72, 0, -1.2], [0.72, 2.0, 0.72]],
  muscles: { side_delts: 1, front_delts: 0.9, triceps: 0.6, upper_traps: 0.4 },
  pose: (k) => ({
    hips: HIPS,
    pelvis: { pitch: LEAN },
    head: { pitch: 2 },
    legs: feetOn(0.18, 0.55, 13),
    arms: { hand: turned(GRIP, PIVOT, AXIS, ANGLE * k), axis: [1, 0, 0], palm: [0, 0, 1], elbow: [1, -0.95, 0.1], r: 0.0175 },
  }),
  expect: [
    { joint: 'elbow', start: [95, 130], end: [5, 35] },
    { joint: 'shoulder', start: [45, 85], end: [135, 175] },
    { joint: 'shoulder_out', start: [45, 85], end: [5, 45] },
    { joint: 'trunk', start: [-6, 6], end: [-6, 6] },
  ],
  Machine,
})]
