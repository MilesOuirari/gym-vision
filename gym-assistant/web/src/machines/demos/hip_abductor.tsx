import { defineDemo } from '../demo'
import { hipSeat } from '../shared/legs_b'

// Seated upright, pads on the OUTSIDE of the knees, legs together at the start. Each leg support
// turns about an upright axis through the hip joint; the knees are pushed apart, the trunk stays still.
const { Machine, pose, bounds } = hipSeat({ way: 'out', start: 1, end: 37, lean: -12, stack: -1 })

export const demos = [defineDemo({
  id: 'hip_abductor',
  name: { en: 'Seated hip abduction', de: 'Hüftabduktion sitzend', fr: 'Abduction de hanche assis', ar: 'إبعاد الفخذين جالسًا' },
  phases: ['open', 'close'],
  tempo: { out: 1.3, hold: 0.5, back: 2 },
  view: 24,
  elevation: 15,
  bounds,
  muscles: { abductors: 1, glutes: 0.8 },
  pose,
  expect: [
    { joint: 'hip_out', side: 'left', start: [-5, 12], end: [28, 48] },
    { joint: 'hip_out', side: 'right', start: [-5, 12], end: [28, 48] },
    { joint: 'knee', start: [70, 95], end: [70, 95] },
    { joint: 'trunk', start: [-22, -3], end: [-22, -3] },
  ],
  Machine,
})]
