import { Beam, Block, Carry, Handle, Pivot, Plates, Tube } from '../kit'
import { defineDemo, lerpN, type V3 } from '../demo'
import { feetOn } from '../shared/body'
import { squeeze } from '../shared/racks'
import { add, addScaled, normalize, scale, sub } from '../../three/vec'

// One end of a barbell sits in a tube on a swivel at floor level, so the loaded end moves on
// an arc around it. Everything below follows from that arc.
const arc = (pivot: V3, rise: number, aside: number, dir: 1 | -1, l: number): V3 => {
  const a = (rise * Math.PI) / 180
  const b = (aside * Math.PI) / 180
  return add(pivot, [Math.sin(b) * Math.cos(a) * l, Math.sin(a) * l, dir * Math.cos(b) * Math.cos(a) * l])
}

/** Swivel on a heavy base plate held down by a weight plate, and the bar in its sleeve. */
function Landmine({ pivot, end, long, plates, r }: { pivot: V3; end: (k: number) => V3; /** Swivel to the hand on the end of the bar. */ long: number; plates: number; r: number }) {
  const along = (k: number): V3 => normalize(sub(end(k), pivot))
  const [x, y, z] = pivot
  const back = z > 0 ? 1 : -1
  return (
    <>
      <Block at={[x, 0.012, z + back * 0.1]} size={[0.46, 0.02, 0.6]} radius={0.006} finish="frame" name="base plate" />
      <Tube from={[x, 0.02, z + back * 0.2]} to={[x, 0.17, z + back * 0.2]} r={0.024} finish="steel" />
      <Tube from={[x, 0.024, z + back * 0.2]} to={[x, 0.07, z + back * 0.2]} r={0.19} finish="iron" segments={44} name="plate" />
      <Tube from={[x, 0.023, z + back * 0.2]} to={[x, 0.073, z + back * 0.2]} r={0.12} finish="dark" solid="ignore" segments={40} />
      {/* upright pin the yoke turns on, and the yoke that lets the tube tip */}
      <Tube from={[x, 0.02, z]} to={[x, y - 0.035, z]} r={0.034} finish="dark" segments={28} />
      <Block at={[x, y - 0.035, z]} size={[0.12, 0.02, 0.09]} finish="accent" />
      {[1, -1].map((s) => <Block key={s} at={[x + s * 0.052, y + 0.005, z]} size={[0.014, 0.09, 0.08]} finish="accent" name="yoke" />)}
      <Pivot at={pivot} r={0.016} width={0.12} />
      <Carry at={() => pivot} along={along} front={() => [0, 1, 0]}>
        <Tube from={[0, -0.05, 0]} to={[0, 0.28, 0]} r={0.034} finish="accent" name="sleeve tube" />
        <Tube from={[0, 0.27, 0]} to={[0, long - 0.36, 0]} r={0.014} finish="steel" />
        <Tube from={[0, long - 0.39, 0]} to={[0, long - 0.36, 0]} r={0.038} finish="steel" />
        <Tube from={[0, long - 0.36, 0]} to={[0, long + 0.05, 0]} r={0.025} finish="steel" solid="ignore" />
        <Plates at={[0, long - 0.355, 0]} dir={[0, 1, 0]} count={plates} r={r} peg={false} />
        <Tube from={[0, long - 0.345 + plates * 0.041, 0]} to={[0, long - 0.315 + plates * 0.041, 0]} r={0.038} finish="accent" name="collar" />
      </Carry>
    </>
  )
}

// ---- press: standing in a short split stance, one hand on the end of the bar at the shoulder
const P: V3 = [0.12, 0.1, 1.72]
const press = (k: number): V3 => arc(P, lerpN(39, 56.5, k), lerpN(4.6, 1.5, k), -1, 1.9)
const lean = (k: number): number => lerpN(6, 13, k)
const hipsP = (k: number): V3 => [0, 0.895, lerpN(-0.03, 0.03, k)]

// ---- row: standing over the bar with the swivel behind, both hands on a V-handle under it
const Q: V3 = [0, 0.1, -1.62]
const HOOK = 1.66 // swivel to where the V-handle hangs
const R_HIPS: V3 = [0, 0.86, -0.32]
const R_PITCH = 55
const rise = (k: number): number => lerpN(12.6, 22.6, k)
const barEnd = (k: number): V3 => arc(Q, rise(k), 0, 1, 2.12)
const vAt = (k: number): V3 => {
  const p = arc(Q, rise(k), 0, 1, HOOK)
  const d = normalize(sub(p, Q))
  return addScaled(p, [0, d[2], -d[1]], 0.012)
}
const vAxis = (k: number): V3 => { const d = normalize(sub(barEnd(k), Q)); return add(scale(d, 1), [0.28, 0, 0]) }

export const demos = [defineDemo({
  id: 'landmine_press',
  name: { en: 'Landmine press', de: 'Landmine-Drücken', fr: 'Développé landmine', ar: 'ضغط اللاندماين' },
  phases: ['press', 'lower'],
  tempo: { out: 1.2, hold: 0.3, back: 1.7, rest: 0.35 },
  view: 62,
  bounds: [[-0.55, 0, -0.6], [0.6, 2, 2.2]],
  works: 'left',
  muscles: { front_delts: 1, chest: 0.6, triceps: 0.6, abs: 0.4, obliques: 0.35 },
  pose: (k) => ({
    hips: hipsP(k), pelvis: { pitch: lean(k) }, head: { pitch: -4 },
    legs: {
      left: { foot: [0.13, 0, -0.16], forward: [0.3, 0, 1], knee: [0.2, 0, 1] },
      right: { foot: [-0.13, 0, 0.21], forward: [-0.1, 0, 1], knee: [-0.1, 0, 1] },
    },
    arms: {
      left: { hand: press(k), axis: sub(P, press(k)), palm: [-1, 0.1, 0.25], elbow: [lerpN(0.35, 0.5, k), -1, lerpN(0.1, -0.1, k)], r: 0.025 },
      right: { flex: -4, abduct: 14, bend: 22 },
    },
  }),
  expect: [
    { joint: 'elbow', start: [110, 150], end: [5, 35] },
    { joint: 'shoulder', start: [5, 45], end: [110, 145] },
    { joint: 'trunk', start: [0, 15], end: [8, 25] },
  ],
  Machine: () => <Landmine pivot={P} end={press} long={1.9} plates={2} r={0.17} />,
}), defineDemo({
  id: 'landmine_row',
  name: { en: 'Landmine row', de: 'Landmine-Rudern', fr: 'Rowing landmine', ar: 'تجديف اللاندماين' },
  phases: ['row', 'lower'],
  tempo: { out: 1.2, hold: 0.35, back: 1.8, rest: 0.35 },
  view: 118,
  bounds: [[-0.55, 0, -2.1], [0.55, 1.5, 0.75]],
  muscles: { mid_back: 1, lats: 0.9, rear_delts: 0.5, biceps: 0.5, lower_back: 0.4 },
  pose: (k) => {
    const h = vAt(k)
    const a = vAxis(k)
    return {
      hips: R_HIPS, pelvis: { pitch: R_PITCH }, head: { pitch: -18 }, girdle: squeeze(k),
      legs: { ...feetOn(0.25, -0.1, 14), knee: [0.25, 0.2, 1] },
      arms: { hand: [0.075, h[1], h[2]], axis: a, palm: [-1, 0, 0.28], elbow: [0.45, 0.2, -1] },
    }
  },
  expect: [
    { joint: 'blades_back', start: [-3, -1], end: [2, 4] },
    { joint: 'elbow', start: [0, 30], end: [75, 115] },
    { joint: 'shoulder', start: [35, 65], end: [-1, 35] },
    { joint: 'trunk', start: [40, 60], end: [40, 60] },
    { joint: 'knee', start: [15, 50], end: [15, 50] },
  ],
  Machine: () => (
    <>
      <Landmine pivot={Q} end={barEnd} long={2.12} plates={3} r={0.14} />
      <Carry at={(k) => arc(Q, rise(k), 0, 1, HOOK)} along={(k) => normalize(sub(barEnd(k), Q))} front={() => [0, 1, 0]}>
        {/* V-handle: goes under the bar and up to a grip on either side of it */}
        <Tube from={[-0.03, 0, -0.024]} to={[0.03, 0, -0.024]} r={0.012} finish="steel" />
        {[1, -1].map((s) => (
          <group key={s}>
            <Beam from={[s * 0.02, 0, -0.024]} to={[s * 0.055, -0.065, 0.012]} w={0.014} d={0.016} finish="steel" solid="ignore" />
            <Beam from={[s * 0.02, 0, -0.024]} to={[s * 0.092, 0.065, 0.012]} w={0.014} d={0.016} finish="steel" solid="ignore" />
            <Handle from={[s * 0.055, -0.068, 0.012]} to={[s * 0.095, 0.068, 0.012]} />
          </group>
        ))}
      </Carry>
    </>
  ),
})]
