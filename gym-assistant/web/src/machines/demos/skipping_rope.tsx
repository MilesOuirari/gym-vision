import { defineDemo, type DemoPose, type FootOn, type V3 } from '../demo'
import { Both, Carry, Rope, Tube } from '../kit'

// Small quick hops on the balls of the feet, elbows by the sides, the rope turned from the wrists:
// over the head, down in front and under the feet.
const Y = 0.91
const hop = (t: number): number => 0.065 * Math.max(0, Math.cos((t - 0.5) * Math.PI * 2)) ** 2
/** How far the hips are lifted by the hop. */
const rise = (t: number): number => 1.1 * hop(t) + 0.048 * (hop(t) / 0.065) - 0.012 * Math.max(0, Math.cos(t * Math.PI * 2))
const hand = (t: number): V3 => {
  const a = t * Math.PI * 2
  // the hands ride up with the body in the hop
  return [0.33, Y + rise(t) + 0.018 * Math.cos(a), 0.08 + 0.018 * Math.sin(a)]
}
/** The end of the handle the rope leaves from. */
const tip = (t: number, s: 1 | -1): V3 => {
  const [x, y, z] = hand(t)
  return [s * (x + 0.035), y, z + 0.02]
}

function pose(_: number, t: number): DemoPose {
  const h = hop(t)
  const air = h / 0.065
  const foot: FootOn = { foot: [0.09, h, 0.06], at: 'ball', forward: [0.08, -0.14 - 0.65 * air, 1], up: [0, 1, 0.14 + 0.65 * air] }
  return {
    hips: [0, 0.921 + rise(t), 0],
    pelvis: { pitch: 3 },
    legs: foot,
    arms: { hand: hand(t), axis: [1, -0.15, 0.4], palm: [-0.2, 0, 1], elbow: [0.35, -1, -0.5], curl: 'fist' },
  }
}

function Machine() {
  return (
    <>
      <Rope finish="red" r={0.007} count={100} points={(_, t) => {
        const a = t * Math.PI * 2
        const from = tip(t, -1)
        // long enough to just brush the floor under the feet
        const radius = from[1] - 0.012
        return Array.from({ length: 17 }, (_, i): V3 => {
          const u = i / 16
          const out = Math.sin(Math.PI * u) ** 0.4
          const x = from[0] * Math.cos(Math.PI * u)
          return [x, from[1] + radius * out * Math.cos(a), from[2] + radius * out * Math.sin(a)]
        })
      }} />
      <Both>{(s) => (
        <Carry key={s} at={(_, t) => { const p = hand(t); return [s * p[0], p[1], p[2]] }} along={() => [s, -0.15, 0.4]}>
          <Tube from={[0, -0.085, 0]} to={[0, 0.07, 0]} r={0.017} finish="dark" solid="ignore" />
          <Tube from={[0, -0.06, 0]} to={[0, 0.03, 0]} r={0.019} finish="touch" solid="ignore" />
          <Tube from={[0, 0.07, 0]} to={[0, 0.095, 0]} r={0.011} finish="steel" solid="ignore" />
        </Carry>
      )}</Both>
    </>
  )
}

export const demos = [defineDemo({
  id: 'basic_bounce',
  name: { en: 'Skipping, basic bounce', de: 'Seilspringen', fr: 'Saut à la corde', ar: 'نط الحبل' },
  cycle: 0.62,
  phases: ['jump'],
  view: 52,
  bounds: [[-0.55, 0, -0.95], [0.55, 2, 1.1]],
  muscles: { calves: 1, forearms: 0.5, quads: 0.4, shins: 0.3, side_delts: 0.2 },
  pose,
  expect: [
    { joint: 'ankle', start: [-20, 15], end: [16, 50] },
    { joint: 'knee', start: [5, 40], end: [0, 35] },
    { joint: 'elbow', start: [50, 95], end: [50, 95] },
  ],
  Machine,
})]
