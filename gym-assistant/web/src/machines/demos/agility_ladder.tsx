import { Block, Tube } from '../kit'
import { defineDemo, type DemoPose, type FootOn } from '../demo'
import { smooth } from '../shared/functional'

// "In, in, out, out": quick light steps into a square of the ladder and back out, on the balls of
// the feet, arms pumping against the legs.
const IN = 0.34
const OUT = -0.05
/** How far the foot is into the ladder and how high it is, at quarter-turns: left in, right in, left out, right out. */
function step(t: number, first: number): { z: number; y: number } {
  // each foot moves during a window of 0.3 of the cycle, centred on its moment
  const u = (((t - first + 0.15) % 1) + 1) % 1
  let z = 0
  let y = 0
  if (u < 0.3) { const a = u / 0.3; z = smooth(a); y = Math.sin(Math.PI * a) }
  else if (u < 0.5) z = 1
  else if (u < 0.8) { const a = (u - 0.5) / 0.3; z = 1 - smooth(a); y = Math.sin(Math.PI * a) }
  return { z: OUT + (IN - OUT) * z, y: 0.17 * y }
}
function pose(_: number, t: number): DemoPose {
  const l = step(t, 0)
  const r = step(t, 0.25)
  const foot = (x: number, s: { z: number; y: number }): FootOn => ({ foot: [x, s.y + 0.008, s.z], at: 'ball', forward: [0, -0.22 - s.y, 1], up: [0, 1, 0.22 + s.y], knee: [x, 0.2, 1] })
  const swing = Math.sin(t * Math.PI * 2)
  return {
    hips: [0, 0.89 + 0.012 * Math.cos(t * Math.PI * 8), (l.z + r.z) / 2 - 0.02],
    pelvis: { pitch: 10 },
    spine: { pitch: 4 },
    head: { pitch: 8 },
    legs: { left: foot(0.11, l), right: foot(-0.11, r) },
    arms: { left: { flex: 10 - 34 * swing, abduct: 9, bend: 90 }, right: { flex: 10 + 34 * swing, abduct: 9, bend: 90 } },
  }
}

const RUNG = 0.42
function Machine() {
  const rungs = [-1.33, -0.91, -0.49, -0.07, 0.35, 0.77, 1.19]
  const z0 = 0.13
  return (
    <>
      {[z0, z0 + 0.44].map((z) => <Block key={z} at={[(rungs[0] + rungs[rungs.length - 1]) / 2, 0.005, z]} size={[RUNG * 6 + 0.1, 0.008, 0.036]} radius={0.002} finish="dark" solid="ignore" />)}
      {rungs.map((x) => <Block key={x} at={[x, 0.01, z0 + 0.22]} size={[0.055, 0.012, 0.48]} radius={0.004} finish="touch" solid="ignore" />)}
      {rungs.map((x) => [z0, z0 + 0.44].map((z) => <Tube key={`${x}${z}`} from={[x, 0.008, z]} to={[x, 0.024, z]} r={0.026} finish="red" solid="ignore" />))}
    </>
  )
}

export const demos = [defineDemo({
  id: 'in_in_out_out',
  name: { en: 'In-in-out-out footwork', de: 'Rein-rein-raus-raus-Schritte', fr: 'Appuis dedans-dehors', ar: 'خطوات الدخول والخروج' },
  cycle: 1.15,
  phases: ['step'],
  view: 56,
  elevation: 24,
  bounds: [[-1.4, 0, -0.65], [1.3, 1.8, 0.85]],
  muscles: { calves: 1, quads: 0.7, hip_flexors: 0.8, glutes: 0.5 },
  pose,
  expect: [
    { joint: 'knee', side: 'left', start: [55, 100], end: [55, 100] },
    { joint: 'knee', side: 'right', start: [15, 50], end: [15, 50] },
  ],
  Machine,
})]
