import { defineDemo, mixV, type V3 } from '../demo'
import { Both, Carry, Rope, Tube } from '../kit'
import { feetOn } from '../shared/body'

// Lateral raise standing on the middle of the tube: soft elbows lead the hands out to shoulder
// height, trunk still.
const hand = (k: number): V3 => {
  const a = (8 + 76 * k) * (Math.PI / 180)
  return [0.22 + 0.62 * Math.sin(a), 1.39 - 0.62 * Math.cos(a), 0.04 + 0.1 * k]
}

function Machine() {
  return (
    <>
      <Rope finish="accent" r={0.009} count={90} points={(k) => {
        const [x, y, z] = hand(k)
        const side = (s: number): V3[] => [[s * x, y - 0.05, z], mixV([s * x, y - 0.05, z], [s * 0.19, 0.02, 0.03], 0.5), [s * 0.19, 0.022, 0.035]]
        return [...side(1), [0.09, 0.012, 0.04], [-0.09, 0.012, 0.04], ...side(-1).reverse()]
      }} />
      <Both>{(s) => (
        <Carry key={s} at={(k) => { const p = hand(k); return [s * p[0], p[1], p[2]] }} along={() => [0, 0, 1]}>
          {/* a foam grip in a plastic stirrup that joins the tube */}
          <Tube from={[0, -0.065, 0]} to={[0, 0.065, 0]} r={0.019} finish="touch" solid="ignore" />
          {[0.07, -0.07].map((y) => <Tube key={y} from={[0, y - 0.008, 0]} to={[0, y + 0.008, 0]} r={0.024} finish="dark" solid="ignore" />)}
        </Carry>
      )}</Both>
      <Both>{(s) => <Rope key={s} finish="rubber" r={0.006} count={20} points={(k) => {
        const [x, y, z] = hand(k)
        return [[s * x, y, z + 0.07], [s * x, y - 0.035, z + 0.04], [s * x, y - 0.06, z], [s * x, y - 0.035, z - 0.04], [s * x, y, z - 0.07]]
      }} />}</Both>
    </>
  )
}

export const demos = [defineDemo({
  id: 'tube_lateral_raise',
  name: { en: 'Lateral raise with tube', de: 'Seitheben mit Tube', fr: 'Élévation latérale avec tube', ar: 'رفع جانبي بالأنبوب المطاطي' },
  phases: ['raise', 'lower'],
  view: 18,
  bounds: [[-1, 0, -0.3], [1, 1.8, 0.4]],
  muscles: { side_delts: 1, front_delts: 0.7, upper_traps: 0.3 },
  pose: (k) => ({
    hips: [0, 0.93, 0],
    legs: feetOn(0.17, 0, 10),
    arms: { hand: hand(k), axis: [0, 0, 1], palm: mixV([-1, 0, 0], [0, -1, 0], k), elbow: mixV([0.5, -0.2, -1], [0.2, -0.4, -1], k), curl: 'fist' },
  }),
  expect: [
    { joint: 'shoulder', start: [0, 25], end: [70, 100] },
    { joint: 'shoulder_out', start: [0, 25], end: [60, 90] },
    { joint: 'elbow', start: [0, 35], end: [0, 35] },
  ],
  Machine,
})]
