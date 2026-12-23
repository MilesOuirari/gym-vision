import type { V3 } from '../../machines/demo'
import { hipsUnder, BAR } from '../body'
import { defineMove } from '../demo'
import { WideBar } from '../shared_bar'

// From the hang high past the bar with the body behind it, then the chest goes over the bar and the
// elbows turn from below the hands to above them; from there it is a dip to straight arms.
const HALF = 0.27

/** Where the body is on the way: shoulders above and in front of the bar, lean, elbow direction, wrist, legs, blades. */
const KEYS = [
  { at: 0, y: -0.63, z: -0.03, pitch: -3, elbow: [0.8, -1, 0.1], wrist: 0, hip: 7, knee: 6, up: 0.032, back: 0, head: -4 },
  { at: 0.24, y: -0.33, z: -0.19, pitch: -14, elbow: [0.8, -1, 0], wrist: 0, hip: 18, knee: 8, up: 0.005, back: 0.012, head: 2 },
  { at: 0.46, y: 0.05, z: -0.215, pitch: -14, elbow: [0.5, -1, -0.5], wrist: 0, hip: 38, knee: 14, up: -0.02, back: 0.028, head: 10 },
  { at: 0.6, y: 0.19, z: -0.115, pitch: 18, elbow: [0.45, -0.1, -1], wrist: 0, hip: 56, knee: 18, up: 0.005, back: 0.024, head: 0 },
  { at: 0.7, y: 0.27, z: -0.035, pitch: 30, elbow: [0.35, 0.2, -1], wrist: -28, hip: 56, knee: 18, up: 0.012, back: 0.014, head: -10 },
  { at: 0.83, y: 0.41, z: 0.01, pitch: 27, elbow: [0.35, 0.1, -1], wrist: -55, hip: 38, knee: 12, up: 0, back: 0.006, head: -10 },
  { at: 1, y: 0.585, z: 0.035, pitch: 18, elbow: [0.35, 0, -1], wrist: -78, hip: 18, knee: 6, up: -0.02, back: 0, head: -6 },
] as const
type Key = (typeof KEYS)[number]

/** A smooth curve through the keys that never overshoots them. */
function along(k: number, of: (key: Key) => number): number {
  let i = 0
  while (i < KEYS.length - 2 && k > KEYS[i + 1].at) i++
  const slope = (n: number): number => (of(KEYS[n + 1]) - of(KEYS[n])) / (KEYS[n + 1].at - KEYS[n].at)
  const tangent = (n: number): number => {
    if (n === 0 || n === KEYS.length - 1) return 0
    const a = slope(n - 1), b = slope(n)
    return a * b <= 0 ? 0 : (2 * a * b) / (a + b)
  }
  const h = KEYS[i + 1].at - KEYS[i].at, u = (k - KEYS[i].at) / h
  const a = of(KEYS[i]), b = of(KEYS[i + 1])
  return a + (b - a) * u * u * (3 - 2 * u) + h * u * (1 - u) * ((1 - u) * tangent(i) - u * tangent(i + 1))
}

export const demo = defineMove('muscle_up', {
  phases: ['pull', 'lower'],
  tempo: { out: 2.2, hold: 0.45, back: 2.6, rest: 0.6 },
  view: 62,
  elevation: 5,
  bounds: [[-1.02, 0, -0.85], [1.02, 3.4, 0.85]],
  frame: [[-0.7, 0.25, -0.8], [0.7, 3.4, 0.8]],
  muscles: { lats: 1, chest: 0.8, triceps: 0.8, mid_back: 0.55, biceps: 0.55, front_delts: 0.55, forearms: 0.55, abs: 0.4 },
  pose: (k) => {
    const v = (name: Exclude<keyof Key, 'elbow' | 'at'>): number => along(k, (key) => key[name])
    const elbow = [0, 1, 2].map((c) => along(k, (key) => key.elbow[c])) as unknown as V3
    const pitch = v('pitch'), girdle = { up: v('up'), back: v('back') }
    return {
      hips: hipsUnder([0, BAR.y + v('y'), v('z')], pitch, 0, girdle),
      pelvis: { pitch }, girdle,
      head: { pitch: v('head') },
      arms: { hand: [HALF, BAR.y, 0], axis: [1, 0, 0], palm: [0, 0, 1], elbow, flex: v('wrist') },
      legs: { flex: v('hip'), abduct: -4, bend: v('knee'), ankle: 32 },
    }
  },
  expect: [
    { joint: 'elbow', start: [0, 30], end: [0, 16] },
    { joint: 'shoulder', start: [150, 180], end: [0, 30] },
    { joint: 'blades_up', start: [2, 5], end: [-3, 0] },
    { joint: 'trunk', start: [-12, 6], end: [5, 28] },
    { joint: 'knee', start: [0, 20], end: [0, 20] },
  ],
  Machine: WideBar,
})
