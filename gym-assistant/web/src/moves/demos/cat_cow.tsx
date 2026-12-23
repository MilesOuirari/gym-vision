import { lerpN } from '../../machines/demo'
import { Floor, hipsOverKnee, palmOn } from '../body'
import { defineMove } from '../demo'

// Hands and knees stay put, arms long. Cow: tail bone up, belly down, chest and eyes forward.
// Cat: tail tucked, the whole back pushed to the ceiling, head let down.
const HIPS = hipsOverKnee(-0.25, 0)
const HAND = palmOn(0.235, HIPS[2] + 0.5)

export const demo = defineMove('cat_cow', {
  phases: ['hold'],
  cycle: 6,
  view: 84,
  elevation: 8,
  bounds: [[-0.4, 0, -0.8], [0.4, 0.95, 0.7]],
  muscles: { abs: 1, lower_back: 0.8, mid_back: 0.4 },
  pose: (_, t) => {
    const k = (1 - Math.cos(2 * Math.PI * t)) / 2 // 0 cow, 1 cat
    return {
      hips: HIPS,
      pelvis: { pitch: lerpN(96, 42, k) },
      spine: { pitch: lerpN(-28, 41, k) },
      girdle: { back: lerpN(0.028, -0.035, k) },
      head: { pitch: lerpN(-54, 30, k) },
      arms: HAND,
      legs: { flex: lerpN(96, 42, k), abduct: 1, bend: 90, ankle: 60 },
    }
  },
  expect: [
    { joint: 'spine', start: [-35, -12], end: [25, 45] },
    { joint: 'hip', start: [80, 110], end: [30, 60] },
    { joint: 'elbow', start: [0, 35], end: [0, 35] },
    { joint: 'knee', start: [80, 100], end: [80, 100] },
  ],
  Machine: () => <Floor z={0.02} />,
})
