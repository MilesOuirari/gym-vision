import { defineDemo, jointsOf, lerpN, type DemoPose, type V3 } from '../demo'
import { add } from '../../three/vec'
import { Ball } from '../kit'
import { feetOn } from '../shared/body'

// Crunch on the ball: the lower back stays on top of it, the upper back stretches over and then
// curls up; hips and feet stay still, so the ball does too.
const R = 0.3

function pose(k: number): DemoPose {
  const body: DemoPose = {
    hips: [0, 0.635, 0],
    pelvis: { pitch: lerpN(-80, -68, k) },
    spine: { pitch: lerpN(-13, 30, k) },
    head: { pitch: lerpN(2, 8, k) },
    legs: { ...feetOn(0.19, 0.46, 10), knee: [0.2, 1, 0.5] },
  }
  // fingertips beside the head, elbows wide
  const j = jointsOf(body)
  const arm = (s: 1 | -1) => ({
    hand: add(s === 1 ? j.left_ear : j.right_ear, [s * 0.055, -0.03, -0.05]),
    axis: [0, 0.3, -1] as V3, palm: [-s, 0, 0] as V3, elbow: [s, 0, 0.1] as V3, curl: 'relaxed' as const,
  })
  return { ...body, arms: { left: arm(1), right: arm(-1) } }
}

function Machine() {
  return <Ball at={[0, R - 0.004, -0.17]} r={R} finish="accent" solid="soft" />
}

export const demos = [defineDemo({
  id: 'ball_crunch',
  name: { en: 'Crunch on the ball', de: 'Crunch auf dem Gymnastikball', fr: 'Crunch sur ballon', ar: 'تمرين البطن على الكرة' },
  phases: ['crunch', 'return'],
  path: false,
  view: 78,
  bounds: [[-0.5, 0, -0.95], [0.5, 1.25, 0.75]],
  muscles: { abs: 1, obliques: 0.4 },
  pose,
  expect: [
    { joint: 'spine', start: [-25, -3], end: [18, 45] },
    { joint: 'knee', start: [60, 100], end: [60, 100] },
    { joint: 'trunk', start: [-90, -65], end: [-55, -20] },
  ],
  Machine,
})]
