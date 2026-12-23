import { Beam, FloorBar, Tube } from '../../machines/kit'
import { Floor } from '../body'
import { defineMove } from '../demo'
import { heelRow } from '../shared_floor'

// Under a bar at about hip height, overhand grip wider than the shoulders. One straight line on the
// heels; blades back first, then the lower chest comes to the bar.
const Y = 1.0
const HALF = 0.62
const pose = heelRow({ grip: [0, Y, 0], half: 0.34, low: 0.445, high: 0.82, past: 0.16 })

function LowBar() {
  return (
    <>
      <Floor z={0.15} long={2.3} />
      <Tube from={[-HALF, Y, 0]} to={[HALF, Y, 0]} r={0.016} finish="touch" name="bar" />
      {[-1, 1].map((s) => (
        <group key={s}>
          <Beam from={[s * HALF, 0, 0]} to={[s * HALF, Y + 0.04, 0]} w={0.06} d={0.06} />
          <FloorBar from={[s * HALF, -0.45]} to={[s * HALF, 0.45]} />
          {[-0.36, 0.36].map((z) => <Beam key={z} from={[s * HALF, 0.05, z]} to={[s * HALF, Y * 0.55, 0]} w={0.035} d={0.035} solid="ignore" />)}
        </group>
      ))}
    </>
  )
}

export const demo = defineMove('inverted_row', {
  phases: ['pull', 'lower'],
  tempo: { out: 1.3, hold: 0.5, back: 1.8, rest: 0.4 },
  view: 68,
  elevation: 8,
  bounds: [[-0.7, 0, -0.75], [0.7, 1.1, 1.35]],
  muscles: { mid_back: 1, lats: 0.85, biceps: 0.7, rear_delts: 0.5, forearms: 0.4, abs: 0.35, glutes: 0.35 },
  pose,
  expect: [
    { joint: 'elbow', start: [0, 35], end: [100, 142] },
    { joint: 'trunk', start: [-85, -68], end: [-64, -45] },
    { joint: 'blades_back', start: [-3, -1], end: [2, 4] },
    { joint: 'hip', start: [-6, 8], end: [-6, 8] },
    { joint: 'knee', start: [0, 12], end: [0, 12] },
  ],
  Machine: LowBar,
})
