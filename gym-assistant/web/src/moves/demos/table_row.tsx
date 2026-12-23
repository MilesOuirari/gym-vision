import { Beam, Block, Tube } from '../../machines/kit'
import { Floor } from '../body'
import { defineMove } from '../demo'
import { heelRow } from '../shared_floor'

// Under a sturdy table, hands over the end of the top, head just clear of it. The body is one
// straight line on the heels; the chest is pulled up to the edge, elbows going back past the ribs.
const TOP = 0.78
const pose = heelRow({ grip: [0, TOP - 0.018, 0], half: 0.31, low: 0.165, high: 0.57, past: 0.16 })
const WIDE = 0.55
const DEEP = 0.95

function Table() {
  return (
    <>
      <Floor z={0.15} long={2.3} />
      <Block at={[0, TOP - 0.018, DEEP / 2 + 0.01]} size={[WIDE * 2, 0.036, DEEP - 0.02]} radius={0.006} finish="wood" name="table top" />
      {/* the rounded end the hands hold */}
      <Tube from={[-WIDE, TOP - 0.018, 0.012]} to={[WIDE, TOP - 0.018, 0.012]} r={0.018} finish="wood" solid="ignore" />
      {[-1, 1].map((s) => (
        <group key={s}>
          {[0.08, DEEP - 0.07].map((z) => <Beam key={z} from={[s * (WIDE - 0.06), 0, z]} to={[s * (WIDE - 0.06), TOP - 0.036, z]} w={0.065} d={0.065} finish="wood" name="table leg" />)}
          <Beam from={[s * (WIDE - 0.06), TOP - 0.08, 0.1]} to={[s * (WIDE - 0.06), TOP - 0.08, DEEP - 0.09]} w={0.025} d={0.08} face={[0, 1, 0]} finish="wood" solid="ignore" />
        </group>
      ))}
    </>
  )
}

export const demo = defineMove('table_row', {
  phases: ['pull', 'lower'],
  tempo: { out: 1.3, hold: 0.5, back: 1.8, rest: 0.4 },
  view: 84,
  elevation: 6,
  bounds: [[-0.6, 0, -0.75], [0.6, 0.85, 1.35]],
  muscles: { mid_back: 1, lats: 0.85, biceps: 0.7, rear_delts: 0.5, forearms: 0.4, abs: 0.35, glutes: 0.35 },
  pose,
  expect: [
    { joint: 'elbow', start: [0, 35], end: [100, 142] },
    { joint: 'trunk', start: [-90, -76], end: [-76, -55] },
    { joint: 'blades_back', start: [-3, -1], end: [2, 4] },
    { joint: 'hip', start: [-6, 8], end: [-6, 8] },
    { joint: 'knee', start: [0, 12], end: [0, 12] },
  ],
  Machine: Table,
})
