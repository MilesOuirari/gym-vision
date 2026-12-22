import { Beam, Both, Cable, Cushion, FloorBar, Handle, Pivot, Pulley, stackTop, Swing, Tube, WeightStack } from '../kit'
import { CONTACT, defineDemo, lerpN, turned, type V3 } from '../demo'

// Seated upright, handles at mid-chest. The two press arms hang from a pivot above the head
// and swing forward; the hands follow their arc and come slightly together.
const HIPS: V3 = [0, 0.56, 0]
const LEAN = -8
const trunk: V3 = [0, Math.cos((LEAN * Math.PI) / 180), Math.sin((LEAN * Math.PI) / 180)]
const PIVOT: V3 = [0.3, 1.86, 0.04]
const AXIS: V3 = [1, 0.1, 0] // slightly toed in, so the handles converge
const GRIP: V3 = [0.33, 0.96, 0.275] // handle centre at the start, level with mid-chest
const ANGLE = -20.5
const angle = (k: number): number => lerpN(0, ANGLE, k)
const STACK: readonly [number, number] = [0, -0.62]

function Machine() {
  const seat = HIPS[1] - CONTACT.hipToSeat
  return (
    <>
      <Cushion at={[0, seat, 0.12]} normal={[0, 1, 0]} long={[0, 0, 1]} size={[0.4, 0.42]} />
      <Cushion at={[0, HIPS[1] + trunk[1] * 0.36 + trunk[2] * 0.09, trunk[2] * 0.36 - trunk[1] * 0.09]} normal={[0, -trunk[2], trunk[1]]} long={trunk} size={[0.3, 0.74]} />
      <Beam from={[0, 0.05, 0.1]} to={[0, seat - 0.09, 0.1]} w={0.08} d={0.09} />
      <Beam from={[0, 0.04, -0.3]} to={[0, 1.9, -0.3]} w={0.09} d={0.07} />
      <Beam from={[0, 0.72, -0.3]} to={[0, 0.72, -0.17]} w={0.06} d={0.05} face={[0, 1, 0]} />
      <Beam from={[0, 1.88, -0.32]} to={[0, 1.88, 0.04]} w={0.08} d={0.06} face={[0, 1, 0]} />
      <Beam from={[-0.34, 1.88, 0.04]} to={[0.34, 1.88, 0.04]} w={0.06} d={0.06} />
      <FloorBar from={[0, -0.62]} to={[0, 0.26]} />
      <FloorBar from={[-0.32, 0.22]} to={[0.32, 0.22]} />
      <FloorBar from={[-0.36, -0.3]} to={[0.36, -0.3]} />
      <Both>{(s) => {
        const p: V3 = [s * PIVOT[0], PIVOT[1], PIVOT[2]]
        const x = s * 0.415
        return (
          <Swing key={s} pivot={p} axis={[AXIS[0], s * AXIS[1], 0]} angle={angle}>
            <Pivot at={p} r={0.05} width={0.1} />
            <Beam from={[s * 0.33, 1.84, 0.04]} to={[x, 1.62, 0.17]} w={0.045} d={0.06} finish="accent" />
            <Beam from={[x, 1.63, 0.17]} to={[x, GRIP[1] - 0.02, GRIP[2]]} w={0.045} d={0.06} finish="accent" />
            <Tube from={[x, GRIP[1], GRIP[2]]} to={[s * 0.24, GRIP[1], GRIP[2]]} r={0.012} finish="steel" />
            <Handle from={[s * 0.39, GRIP[1], GRIP[2]]} to={[s * 0.26, GRIP[1], GRIP[2]]} />
          </Swing>
        )
      }}</Both>
      <WeightStack at={STACK} height={1.86} lift={(k) => 0.4 * k} />
      <Pulley at={[0, stackTop(1.86) + 0.02, STACK[1] + 0.05]} />
      <Cable path={() => [[0, stackTop(1.86) + 0.07, STACK[1] + 0.05], [0, 1.94, 0.04]]} />
    </>
  )
}

const at = (p: V3, k: number): V3 => turned(p, PIVOT, AXIS, angle(k))
export const demos = [defineDemo({
  id: 'chest_press',
  name: { en: 'Chest press', de: 'Brustpresse', fr: 'Développé assis', ar: 'ضغط الصدر جالسًا' },
  phases: ['push', 'return'],
  view: 52,
  bounds: [[-0.55, 0, -0.75], [0.55, 1.95, 0.75]],
  muscles: { chest: 1, front_delts: 0.6, triceps: 0.6 },
  pose: (k) => ({
    hips: HIPS,
    pelvis: { pitch: LEAN },
    head: { pitch: 6 },
    legs: { foot: [0.17, 0, 0.44], forward: [0.2, 0, 1] },
    arms: { hand: at(GRIP, k), axis: [1, 0, 0], palm: [0, -0.2, 1], elbow: [0.8, -0.62, -0.6] },
  }),
  expect: [
    { joint: 'elbow', start: [85, 125], end: [5, 35] },
    { joint: 'shoulder', start: [20, 65], end: [65, 100] },
  ],
  Machine,
})]
