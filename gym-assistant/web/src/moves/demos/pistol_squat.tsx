import { lerpN, type FootOn } from '../../machines/demo'
import { Floor } from '../body'
import { defineMove } from '../demo'
import { thumb } from '../shared_legs'

// All the way down on the left leg, heel flat, knee far over the toes. The right leg stays straight
// in front and off the floor; arms and chest reach forward to keep the weight over the foot.
const stance: FootOn = { foot: [0.05, 0, 0.05], forward: [0.14, 0, 1], knee: [0.2, 0.3, 1] }

export const demo = defineMove('pistol_squat', {
  phases: ['lower', 'stand'],
  tempo: { out: 2.2, hold: 0.3, back: 1.6, rest: 0.4 },
  view: 78,
  bounds: [[-0.45, 0, -0.55], [0.45, 1.8, 1.05]],
  muscles: { quads: 1, glutes: 0.9, hip_flexors: 0.8, hamstrings: 0.45, adductors: 0.4, calves: 0.45, abs: 0.5 },
  works: 'left',
  pose: (k) => ({
    hips: [0.03, lerpN(0.932, 0.26, k), lerpN(0.0, -0.14, Math.sin((k * Math.PI) / 2))],
    pelvis: { pitch: lerpN(2, 30, k) },
    spine: { pitch: lerpN(0, 18, k) },
    head: { pitch: lerpN(0, -30, k) },
    legs: { left: stance, right: { flex: lerpN(40, 121, k), bend: lerpN(6, 4, k), abduct: 0, ankle: 5 } },
    arms: { flex: lerpN(30, 128, k), abduct: 0, bend: 6, axis: thumb(lerpN(36, 134, k) - lerpN(2, 48, k)), palm: [-1, 0, 0] },
  }),
  expect: [
    { joint: 'knee', start: [0, 25], end: [135, 157] },
    { joint: 'knee', side: 'right', start: [0, 18], end: [0, 18] },
    { joint: 'hip', start: [-5, 20], end: [120, 150] },
    { joint: 'trunk', start: [-4, 10], end: [30, 55] },
  ],
  path: false,
  Machine: () => <Floor z={0.15} long={1.2} wide={0.7} />,
})
