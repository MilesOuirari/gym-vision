import { defineDemo, lerpN, type DemoPose } from '../demo'
import { Tube } from '../kit'
import { Turned } from '../shared/functional'

// Squat standing on the dome: feet either side of the centre, hips back and down, knees over the
// toes, arms forward as a counterweight.
const FOOT_Y = 0.222
function pose(k: number): DemoPose {
  return {
    hips: [0, lerpN(FOOT_Y + 0.915, FOOT_Y + 0.56, k), lerpN(0, -0.2, k)],
    pelvis: { pitch: lerpN(3, 30, k) },
    spine: { pitch: 2 },
    head: { pitch: lerpN(0, -20, k) },
    legs: { foot: [0.13, FOOT_Y, 0], forward: [0.12, 0, 1] },
    arms: { flex: lerpN(12, 98, k), abduct: 7, bend: 14 },
  }
}

const DOME: [number, number][] = [[0.305, 0], [0.298, 0.045], [0.27, 0.095], [0.22, 0.14], [0.15, 0.172], [0.08, 0.186], [0, 0.19]]

function Machine() {
  return (
    <>
      <Tube from={[0, 0.004, 0]} to={[0, 0.05, 0]} r={0.325} finish="dark" solid="ignore" segments={56} />
      <Turned at={[0, 0.048, 0]} profile={DOME} finish="accent" />
      {[0.09, 0.17, 0.24].map((r) => <Turned key={r} at={[0, 0.048, 0]} finish="steel" profile={[[r + 0.006, r < 0.1 ? 0.184 : r < 0.2 ? 0.164 : 0.126], [r - 0.006, r < 0.1 ? 0.187 : r < 0.2 ? 0.171 : 0.134]]} />)}
    </>
  )
}

export const demos = [defineDemo({
  id: 'bosu_squat',
  name: { en: 'Squat on the dome', de: 'Kniebeuge auf dem BOSU', fr: 'Squat sur BOSU', ar: 'القرفصاء على البوسو' },
  phases: ['lower', 'stand'],
  tempo: { out: 1.8, hold: 0.4, back: 1.5, rest: 0.4 },
  view: 56,
  bounds: [[-0.45, 0, -0.45], [0.45, 1.95, 0.75]],
  muscles: { quads: 1, glutes: 0.9, abs: 0.5, calves: 0.4, shins: 0.4 },
  pose,
  expect: [
    { joint: 'knee', start: [5, 35], end: [75, 115] },
    { joint: 'hip', start: [0, 25], end: [70, 110] },
  ],
  Machine,
})]
