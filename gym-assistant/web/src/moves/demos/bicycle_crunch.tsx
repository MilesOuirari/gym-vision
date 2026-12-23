import { lerpN, type LegFree } from '../../machines/demo'
import { chestOf, handsAtHead } from '../../machines/shared/core'
import { Floor } from '../body'
import { defineMove } from '../demo'

// Fingertips by the head, shoulder blades off the floor the whole time. The ribcage turns to bring
// one elbow toward the opposite knee while the other leg reaches long; then over to the other side.
const HIPS: [number, number, number] = [0, 0.105, 0]
const CURL = 43
const leg = (inward: number): LegFree => ({ flex: lerpN(28, 118, inward), abduct: lerpN(2, -4, inward), bend: lerpN(6, 108, inward), ankle: 25 })

export const demo = defineMove('bicycle_crunch', {
  phases: ['twist', 'return'],
  tempo: { out: 1.4, hold: 0.25, back: 1.4, rest: 0.25 },
  view: 58,
  elevation: 24,
  bounds: [[-0.55, 0, -0.95], [0.55, 0.85, 1.0]],
  path: false,
  muscles: { obliques: 1, abs: 0.85, hip_flexors: 0.7, quads: 0.25 },
  // k 0: right elbow to left knee; k 1: left elbow to right knee
  pose: (k) => ({
    hips: HIPS,
    pelvis: { pitch: -90 },
    spine: { pitch: CURL, yaw: lerpN(40, -40, k) },
    head: { pitch: 12 },
    arms: handsAtHead(chestOf(HIPS, -90, CURL)),
    legs: { left: leg(1 - k), right: leg(k) },
  }),
  expect: [
    { joint: 'twist', start: [25, 50], end: [-50, -25] },
    { joint: 'hip', side: 'left', start: [90, 125], end: [10, 45] },
    { joint: 'knee', side: 'left', start: [95, 130], end: [0, 20] },
    { joint: 'hip', side: 'right', start: [10, 45], end: [90, 125] },
    { joint: 'spine', start: [25, 55], end: [25, 55] },
  ],
  Machine: () => <Floor />,
})
