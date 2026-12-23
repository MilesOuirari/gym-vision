import { STANDING_HIP } from '../../machines/demo'
import { track } from '../../machines/shared/functional'
import { Floor } from '../body'
import { defineMove } from '../demo'
import { ARMS_DOWN, BACK_Z, behind, FRONT } from '../shared_legs'

// The left foot never moves. The right one reaches back to its ball while the weight stays over
// the left, then both knees bend; the left leg drives back up and brings the right foot home.
// hips y, z, lean, right ball z, lift, heel
const KEYS: [number, number[]][] = [
  [0, [STANDING_HIP - 0.006, 0.25, 2, 0.388, 0, 0]],
  [0.3, [0.83, 0.25, 11, -0.12, 0.1, 30]],
  [0.58, [0.69, 0.08, 13, BACK_Z, 0, 55]],
  [1, [0.51, -0.11, 8, BACK_Z, 0, 64]],
]

export const demo = defineMove('reverse_lunge', {
  phases: ['step', 'stand'],
  tempo: { out: 1.5, hold: 0.3, back: 1.4, rest: 0.4 },
  view: 80,
  bounds: [[-0.45, 0, -0.75], [0.45, 1.85, 0.65]],
  muscles: { quads: 1, glutes: 0.9, hamstrings: 0.6, adductors: 0.4, calves: 0.35, abs: 0.25 },
  works: 'left',
  pose: (k) => {
    const [y, z, lean, bz, lift, heel] = track(KEYS, k)
    return {
      hips: [0, y, z],
      pelvis: { pitch: lean },
      head: { pitch: -lean * 0.6 },
      legs: { left: FRONT, right: behind(bz, heel, lift) },
      arms: ARMS_DOWN,
    }
  },
  expect: [
    { joint: 'knee', start: [0, 25], end: [80, 110] },
    { joint: 'knee', side: 'right', start: [0, 25], end: [80, 115] },
    { joint: 'trunk', start: [-3, 10], end: [0, 18] },
  ],
  path: false,
  Machine: () => <Floor z={-0.1} long={1.5} wide={0.7} />,
})
