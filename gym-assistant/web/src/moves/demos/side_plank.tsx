import { BODY, type V3 } from '../../machines/demo'
import { DEG } from '../../three/vec'
import { breath, Floor } from '../body'
import { defineMove } from '../demo'

// On the left forearm, elbow under the shoulder, feet stacked. Hips pushed up until head, trunk
// and legs are one line; the top hand rests on the hip, shoulders and hips stay stacked.
const LEAN = 16.8
const ELBOW_Y = 0.05
const SHOULDER_Y = ELBOW_Y + BODY.upperArm
const c = Math.cos(LEAN * DEG), s = Math.sin(LEAN * DEG)
const TRUNK = BODY.spineLow + BODY.spineHigh[0]
const SHOULDER_X = 0.35
const HIPS: V3 = [SHOULDER_X + BODY.shoulderHalf * s - TRUNK * c, SHOULDER_Y + BODY.shoulderHalf * c - TRUNK * s, 0]

export const demo = defineMove('side_plank', {
  phases: ['hold'],
  cycle: 5,
  view: 18,
  elevation: 14,
  bounds: [[-1.05, 0, -0.35], [0.85, 0.85, 0.55]],
  works: 'left',
  muscles: { obliques: 1, abs: 0.7, abductors: 0.65, glutes: 0.4, side_delts: 0.4, lats: 0.25 },
  pose: (_, t) => ({
    hips: [HIPS[0], HIPS[1] + 0.003 * breath(t), 0],
    pelvis: { roll: 90 - LEAN },
    head: { pitch: 0 },
    arms: {
      left: { hand: [SHOULDER_X, 0.012, 0.37], axis: [1, 0, 0], palm: [0, -1, 0], flat: [0, 0, 1], elbow: [0, -1, -0.02], curl: 'open' },
      // flat on the top hip
      right: { hand: [HIPS[0] + 0.04, HIPS[1] + 0.165, 0], axis: [1, 0, 0], palm: [s, -c, 0], flat: [0.25, -0.1, 1], elbow: [-0.1, 1, -0.5], curl: 'open' },
    },
    legs: {
      left: { flex: 0, abduct: 0.5, bend: 2, ankle: 2 },
      right: { flex: 0, abduct: -7.5, bend: 2, ankle: 2 },
    },
  }),
  expect: [
    { joint: 'elbow', start: [78, 102], end: [78, 102] },
    { joint: 'shoulder', start: [60, 90], end: [60, 90] },
    { joint: 'hip', start: [-6, 8], end: [-6, 8] },
    { joint: 'knee', start: [0, 10], end: [0, 10] },
    { joint: 'trunk', start: [55, 90], end: [55, 90] },
  ],
  Machine: () => <group rotation={[0, Math.PI / 2, 0]}><Floor z={-0.1} /></group>,
})
