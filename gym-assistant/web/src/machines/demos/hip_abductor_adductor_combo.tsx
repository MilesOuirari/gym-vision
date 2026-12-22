import { defineDemo } from '../demo'
import { hipSeat } from '../shared/legs_b'

// One machine for both directions: the knee pads flip about a head in front of each knee, to the
// outside for opening the legs or to the inside for closing them, and the start width is set to match.
const LEAN = -13
const apart = hipSeat({ way: 'out', combo: true, start: 2, end: 37, lean: LEAN, stack: -1 })
const together = hipSeat({ way: 'in', combo: true, start: 37, end: 2, lean: LEAN, stack: -1 })

export const demos = [
  defineDemo({
    id: 'combo_hip_abduction',
    name: { en: 'Seated hip abduction', de: 'Hüftabduktion sitzend', fr: 'Abduction de hanche assis', ar: 'إبعاد الفخذين جالسًا' },
    phases: ['open', 'close'],
    tempo: { out: 1.3, hold: 0.5, back: 2 },
    view: 26,
    elevation: 16,
    bounds: apart.bounds,
    muscles: { abductors: 1, glutes: 0.8 },
    pose: apart.pose,
    expect: [
      { joint: 'hip_out', side: 'left', start: [-5, 12], end: [28, 48] },
      { joint: 'hip_out', side: 'right', start: [-5, 12], end: [28, 48] },
      { joint: 'trunk', start: [-25, -5], end: [-25, -5] },
    ],
    Machine: apart.Machine,
  }),
  defineDemo({
    id: 'combo_hip_adduction',
    name: { en: 'Seated hip adduction', de: 'Hüftadduktion sitzend', fr: 'Adduction de hanche assis', ar: 'تقريب الفخذين جالسًا' },
    phases: ['close', 'open'],
    tempo: { out: 1.3, hold: 0.5, back: 2.1 },
    view: 26,
    elevation: 16,
    bounds: together.bounds,
    muscles: { adductors: 1 },
    pose: together.pose,
    expect: [
      { joint: 'hip_out', side: 'left', start: [28, 48], end: [-5, 12] },
      { joint: 'hip_out', side: 'right', start: [28, 48], end: [-5, 12] },
      { joint: 'trunk', start: [-25, -5], end: [-25, -5] },
    ],
    Machine: together.Machine,
  }),
]
