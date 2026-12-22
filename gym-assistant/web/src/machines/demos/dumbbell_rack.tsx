import { Beam, Block, Carry, DumbbellShape, FloorBar } from '../kit'
import { defineDemo, lerpN, type V3 } from '../demo'
import { Bench } from '../shared/gear'
import { mixV } from '../demo'

// A one-arm row beside the rack the dumbbell came from: right knee and right hand on the bench,
// left foot on the floor, back flat. Only the left arm moves, pulling the dumbbell to the hip.
const HIPS: V3 = [0, 0.92, -0.2]
const PITCH = 73
const DOWN: V3 = [0.23, 0.392, 0.31]
const UP: V3 = [0.29, 0.75, 0.05]
const hand = (k: number): V3 => {
  const p = mixV(DOWN, UP, k)
  return [p[0], p[1], p[2]]
}
const PALM_Y = 0.452
const RACK_X = -0.95

/** Two sloped tiers of numbered saddles, with the pairs ordered light to heavy. */
function Rack() {
  return (
    <group>
      {[-0.95, 0.75].map((z) => (
        <group key={z}>
          <Beam from={[RACK_X - 0.16, 0.03, z]} to={[RACK_X - 0.16, 0.92, z]} w={0.07} d={0.07} />
          <Beam from={[RACK_X + 0.16, 0.03, z]} to={[RACK_X - 0.14, 0.5, z]} w={0.06} d={0.06} />
          <FloorBar from={[RACK_X - 0.28, z]} to={[RACK_X + 0.25, z]} />
        </group>
      ))}
      {[0.47, 0.83].map((y) => (
        <group key={y}>
          {[-0.13, 0.11].map((x) => <Beam key={x} from={[RACK_X + x, y - x * 0.25, -0.98]} to={[RACK_X + x, y - x * 0.25, 0.78]} w={0.045} d={0.045} />)}
          {Array.from({ length: 8 }, (_, i) => {
            const z = -0.82 + i * 0.205
            const head = (y > 0.6 ? 0.042 : 0.054) + Math.floor(i / 2) * 0.005
            const missing = y > 0.6 && i === 5
            return (
              <group key={i}>
                <Block at={[RACK_X + 0.135, y - 0.075, z]} size={[0.008, 0.035, 0.07]} finish="touch" solid="ignore" />
                {!missing && (
                  <group position={[RACK_X, y + head + 0.012, z]} rotation={[0, 0, Math.PI / 2 - 0.245]}>
                    <DumbbellShape head={head} />
                  </group>
                )}
              </group>
            )
          })}
        </group>
      ))}
    </group>
  )
}

function Machine() {
  return (
    <>
      <Rack />
      <group position={[-0.17, 0, 0]}><Bench hinge={[0, 0.45, -0.05]} back={0.85} seat={0.56} width={0.27} /></group>
      <Carry at={hand} along={() => [0, 0, 1]}><DumbbellShape head={0.062} /></Carry>
    </>
  )
}

export const demos = [defineDemo({
  id: 'one_arm_row',
  name: { en: 'One-arm dumbbell row beside the rack', de: 'Einarmiges Rudern neben dem Hantelständer', fr: 'Rowing un bras à côté du rack', ar: 'تجديف بذراع واحدة بجانب حامل الدمبل' },
  phases: ['row', 'lower'],
  works: 'left',
  view: 68,
  elevation: 13,
  bounds: [[-1.25, 0, -1.05], [0.55, 1.35, 0.9]],
  muscles: { lats: 1, mid_back: 1, biceps: 0.6, rear_delts: 0.5 },
  pose: (k) => ({
    hips: HIPS,
    pelvis: { pitch: PITCH },
    head: { pitch: -25 },
    girdle: { left: { back: lerpN(-0.02, 0.03, k) }, right: {} },
    legs: { left: { foot: [0.31, 0, -0.2], forward: [0.12, 0, 1] }, right: { flex: 68, abduct: 3, bend: 93, ankle: 55 } },
    arms: {
      left: { hand: hand(k), axis: [0, 0, 1], palm: [-1, 0, 0], elbow: [lerpN(0.25, -0.02, k), lerpN(0, 0.8, k), -1] },
      right: { hand: [-0.2, PALM_Y, 0.4], axis: [1, 0, 0.2], palm: [0, -1, 0], elbow: [-0.7, 0, -0.7], r: 0.004, close: 0.15 },
    },
  }),
  expect: [
    { joint: 'elbow', start: [0, 35], end: [75, 120] },
    { joint: 'shoulder', start: [55, 95], end: [0, 30] },
    { joint: 'blades_back', start: [-3, -1], end: [2, 4] },
    { joint: 'trunk', start: [60, 85], end: [60, 85] },
    { joint: 'elbow', side: 'right', start: [0, 45], end: [0, 45] },
  ],
  Machine,
})]
