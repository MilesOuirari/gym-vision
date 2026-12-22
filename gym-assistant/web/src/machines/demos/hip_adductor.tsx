import { defineDemo } from '../demo'
import { hipSeat } from '../shared/legs_b'

// Seated back in the seat, pads on the INSIDE of the knees, legs open at the start. Each leg support
// turns about an upright axis through the hip joint; the knees are squeezed together until the pads meet.
const { Machine, pose, bounds } = hipSeat({ way: 'in', start: 38, end: 0.5, lean: -14, stack: 1 })

export const demos = [defineDemo({
  id: 'hip_adductor',
  name: { en: 'Seated hip adduction', de: 'Hüftadduktion sitzend', fr: 'Adduction de hanche assis', ar: 'تقريب الفخذين جالسًا' },
  phases: ['close', 'open'],
  tempo: { out: 1.3, hold: 0.5, back: 2.1 },
  view: -24,
  elevation: 15,
  bounds,
  muscles: { adductors: 1 },
  pose,
  expect: [
    { joint: 'hip_out', side: 'left', start: [28, 48], end: [-5, 12] },
    { joint: 'hip_out', side: 'right', start: [28, 48], end: [-5, 12] },
    { joint: 'knee', start: [70, 95], end: [70, 95] },
    { joint: 'trunk', start: [-25, -5], end: [-25, -5] },
  ],
  Machine,
})]
