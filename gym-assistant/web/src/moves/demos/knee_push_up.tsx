import { type DemoPose, lerpN } from '../../machines/demo'
import { DEG } from '../../three/vec'
import { ARM_TO_FLOOR, Floor, hipsOverKnee, kneeOn, palmOn, shoulderOf } from '../body'
import { defineMove } from '../demo'

// The push-up made shorter: the straight line runs from the head to the knees and turns about them.
// The hips stay in that line, neither pushed up nor sagging. Shins and insteps rest on the mat.
const KNEE_Z = -0.75
/** The body at a slope of `line` degrees from the knees to the shoulders. */
const sloped = (line: number): DemoPose => ({ hips: hipsOverKnee(KNEE_Z, 90 - line), pelvis: { pitch: 90 - line } })
const slopeFor = (shoulderY: number): number => {
  let line = 20
  for (let i = 0; i < 12; i++) line += (shoulderY - shoulderOf(sloped(line))[1]) / 0.88 / DEG
  return line
}
const HIGH = slopeFor(ARM_TO_FLOOR + 0.014), LOW = slopeFor(0.24)
const HAND_Z = shoulderOf(sloped(LOW))[2] - 0.06

function pose(k: number): DemoPose {
  const line = lerpN(HIGH, LOW, k)
  return {
    ...sloped(line),
    head: { pitch: lerpN(-6, -18, k) },
    legs: { ...kneeOn(90 - line, 90 - line, 66), abduct: -2 },
    arms: palmOn(0.27, HAND_Z, { turnOut: 4, elbow: [0.75, 0.2, -1] }),
  }
}

export const demo = defineMove('knee_push_up', {
  phases: ['lower', 'press'],
  tempo: { out: 1.8, hold: 0.25, back: 1.2, rest: 0.4 },
  view: 68,
  elevation: 12,
  bounds: [[-0.55, 0, -1.4], [0.55, 0.95, 0.5]],
  muscles: { chest: 1, triceps: 0.8, front_delts: 0.75, abs: 0.35, side_delts: 0.2 },
  pose,
  expect: [
    { joint: 'elbow', start: [0, 20], end: [90, 128] },
    { joint: 'hip', start: [-8, 10], end: [-8, 10] },
  ],
  Machine: () => <Floor z={-0.42} />,
})
