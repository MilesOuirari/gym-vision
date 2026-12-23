import { type ArmFree, type DemoPose, lerpN, turnedDir, type V3 } from '../../machines/demo'
import { ARM_TO_FLOOR, Floor, palmOn } from '../body'
import { defineMove } from '../demo'
import { wideLine } from './archer_push_up'

// One hand under the chest, the other behind the back, feet wide for balance. Hips and shoulders
// stay level instead of turning away from the working arm, and its elbow stays close to the body.
const HAND = palmOn(0.12, 0, { turnOut: 4, elbow: [0.5, 0.25, -1] })

/** The right arm folded behind the trunk, the back of the hand on the small of the back. */
function behindBack({ pelvis }: DemoPose): ArmFree {
  const dir = (v: V3): V3 => turnedDir(turnedDir(v, [1, 0, 0], pelvis?.pitch ?? 0), [0, 1, 0], pelvis?.yaw ?? 0)
  return { flex: -26, abduct: 28, rotate: -82, bend: 112, axis: dir([0.45, 1, 0]), palm: dir([0, 0, -1]), curl: 'relaxed' }
}

function pose(k: number): DemoPose {
  const p = wideLine(lerpN(ARM_TO_FLOOR - 0.012, 0.235, k), 0.05, { feet: 0.32, toeZ: -1.24, head: lerpN(-12, -18, k) })
  return { ...p, arms: { left: HAND, right: behindBack(p) } }
}

export const demo = defineMove('one_arm_push_up', {
  phases: ['lower', 'press'],
  tempo: { out: 2.1, hold: 0.3, back: 1.5, rest: 0.4 },
  view: 52,
  elevation: 16,
  bounds: [[-0.6, 0, -1.4], [0.6, 0.85, 0.5]],
  muscles: { chest: 1, triceps: 0.95, front_delts: 0.8, abs: 0.6, obliques: 0.6, side_delts: 0.25 },
  works: 'left',
  path: false,
  pose,
  expect: [
    { joint: 'elbow', side: 'left', start: [0, 20], end: [90, 128] },
    { joint: 'elbow', side: 'right', start: [95, 125], end: [95, 125] },
    { joint: 'hip', side: 'left', start: [-8, 20], end: [-8, 20] },
    { joint: 'twist', start: [-12, 12], end: [-12, 12] },
    { joint: 'knee', side: 'left', start: [0, 18], end: [0, 18] },
  ],
  Machine: () => <Floor z={-0.45} wide={0.9} />,
})
