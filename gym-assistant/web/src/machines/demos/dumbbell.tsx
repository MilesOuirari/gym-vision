import { Beam, Both, Carry, DumbbellShape, FloorBar, Mat, Tube } from '../kit'
import { defineDemo, lerpN, type V3 } from '../demo'
import { DEG } from '../../three/vec'
import { feetOn } from '../shared/body'

// Standing, soft elbows. Both arms go out to the sides, a little in front of the body, until
// the hands are level with the shoulders; the trunk does not move.
const HIPS: V3 = [0, 0.93, 0]
const angle = (k: number): number => lerpN(12, 86, k) * DEG
const hand = (k: number): V3 => {
  const a = angle(k)
  const L = 0.636
  return [0.218 + L * Math.sin(a) * 0.93, 1.385 - L * Math.cos(a), 0.02 + L * Math.sin(a) * 0.36 + 0.05 * Math.cos(a)]
}
const AXIS: V3 = [-0.36, 0, 0.93]

/** A low rack behind with the next pairs up. */
function Stand() {
  return (
    <>
      <Both>{(s) => <group key={s}>
        <Beam from={[s * 0.6, 0.03, -0.72]} to={[s * 0.6, 0.55, -0.72]} />
        <FloorBar from={[s * 0.6, -0.9]} to={[s * 0.6, -0.54]} />
      </group>}</Both>
      {[-0.79, -0.65].map((z) => <Tube key={z} from={[-0.66, 0.55, z]} to={[0.66, 0.55, z]} r={0.022} />)}
      {[-0.45, -0.22, 0.22, 0.45].map((x, i) => (
        <group key={x} position={[x, 0.55 + 0.022 + 0.05 + (i % 2) * 0.008, -0.72]} rotation={[Math.PI / 2, 0, 0]}>
          <DumbbellShape head={0.052 + (i % 2) * 0.01} />
        </group>
      ))}
    </>
  )
}

function Machine() {
  return (
    <>
      <Mat at={[0, 0.02]} size={[1.0, 0.8]} />
      <Stand />
      <Both>{(s) => (
        <Carry key={s} at={(k) => { const p = hand(k); return [s * p[0], p[1], p[2]] }} along={() => [s * AXIS[0], 0, AXIS[2]]}>
          <DumbbellShape head={0.058} />
        </Carry>
      )}</Both>
    </>
  )
}

export const demos = [defineDemo({
  id: 'lateral_raise',
  name: { en: 'Dumbbell lateral raise', de: 'Seitheben mit Kurzhanteln', fr: 'Élévations latérales', ar: 'رفع جانبي بالدمبل' },
  phases: ['raise', 'lower'],
  view: 20,
  bounds: [[-1.0, 0, -0.95], [1.0, 1.8, 0.45]],
  muscles: { side_delts: 1, front_delts: 0.4, upper_traps: 0.4 },
  pose: (k) => ({
    hips: HIPS,
    pelvis: { pitch: 3 },
    head: { pitch: -2 },
    legs: feetOn(0.14, 0.0, 10),
    arms: { hand: hand(k), axis: AXIS, palm: [-Math.cos(angle(k)), -Math.sin(angle(k)), 0], elbow: [0.25, -0.5, -1] },
  }),
  expect: [
    { joint: 'shoulder', start: [0, 25], end: [75, 100] },
    { joint: 'shoulder_out', start: [0, 25], end: [50, 90] },
    { joint: 'elbow', start: [0, 35], end: [0, 35] },
  ],
  Machine,
})]
