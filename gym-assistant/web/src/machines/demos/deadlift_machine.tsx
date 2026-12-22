import { Beam, Bent, Block, Both, FloorBar, Handle, Pivot, Plates, Swing, Tube } from '../kit'
import { DEG } from '../../three/vec'
import { defineDemo, lerpN, STANDING_HIP, turned, type V3 } from '../demo'
import { shouldersOf } from '../shared/body'

// Standing on a low platform between two long levers hinged behind, handles beside the shins at
// about knee height. Hips and knees straighten together and bring the levers up; the back keeps
// its shape and the arms stay long the whole way.
const STEP = 0.07
const P: V3 = [0.43, 0.6, -1.05]
const GRIP: V3 = [0.33, 0.445, 0.035]
const TOP = STEP + STANDING_HIP - 0.012
const ARM = 0.638 // shoulder joint to the middle of the grip: long, not locked
const HANG = Math.sqrt(ARM * ARM - (GRIP[0] - 0.218) ** 2)
const REACH = Math.hypot(GRIP[1] - P[1], GRIP[2] - P[2])
// the trunk keeps its angle a little at first: knees and hips open together
const LEAN = (k: number): number => lerpN(46, 0, k ** 1.4)
const endY = shouldersOf([0, TOP, 0], 0)[1] - HANG
const from = Math.asin((GRIP[1] - P[1]) / REACH)
const to = Math.asin((endY - P[1]) / REACH)
const angle = (k: number): number => (-(to - from) * k) / DEG
const hand = (k: number): V3 => turned(GRIP, P, [1, 0, 0], angle(k))
/** The hips are where they must be for the arms to hang long from the shoulders to the handles. */
const hips = (k: number): V3 => {
  const h = hand(k)
  const s = shouldersOf([0, 0, 0], LEAN(k))
  const z = lerpN(-0.285, -0.005, Math.sin((k * Math.PI) / 2) * 0.35 + k * 0.65)
  const dz = h[2] - (z + s[2])
  return [0, h[1] + Math.sqrt(HANG * HANG - dz * dz) - s[1], z]
}
const HORN: V3 = [0.43, 0.38, 0.5]

function Machine() {
  return (
    <>
      <Block at={[0, STEP / 2, 0.02]} size={[0.62, STEP, 0.7]} finish="frame" name="platform" />
      <Block at={[0, STEP - 0.005, 0.02]} size={[0.58, 0.01, 0.66]} finish="rubber" name="platform top" />
      <FloorBar from={[0, -1.1]} to={[0, -0.3]} w={0.09} />
      <FloorBar from={[-0.56, -1.1]} to={[0.56, -1.1]} />
      <Beam from={[-0.43, 0.42, -1.08]} to={[0.43, 0.42, -1.08]} w={0.06} d={0.06} face={[0, 1, 0]} />
      <Both>{(s) => {
        const x = s * P[0]
        const g = s * GRIP[0]
        return (
          <group key={s}>
            <Beam from={[x, 0.04, -1.1]} to={[x, P[1] - 0.06, P[2]]} w={0.08} d={0.09} />
            <Beam from={[x, 0.05, -0.62]} to={[x, 0.4, -1.04]} w={0.05} d={0.05} />
            <FloorBar from={[x, -1.1]} to={[x, 0.32]} w={0.06} />
            {[0.047, -0.047].map((d) => <Beam key={d} from={[x + d, P[1] - 0.12, P[2]]} to={[x + d, P[1] + 0.05, P[2]]} w={0.014} d={0.09} finish="dark" />)}
            {/* rests under the levers */}
            <Beam from={[x, 0.05, 0.29]} to={[x, 0.355, 0.29]} w={0.055} d={0.055} />
            <Block at={[x, 0.362, 0.29]} size={[0.08, 0.024, 0.08]} finish="rubber" />
            <Swing pivot={[x, P[1], P[2]]} angle={angle}>
              <Pivot at={[x, P[1], P[2]]} r={0.05} width={0.1} />
              <Beam from={[x, P[1], P[2]]} to={[x, HORN[1], HORN[2]]} w={0.055} d={0.07} finish="accent" />
              <Bent points={[[x - s * 0.02, 0.468, -0.12], [g + s * 0.02, GRIP[1] + 0.022, -0.115], [g, GRIP[1] + 0.012, -0.05]]} r={0.015} finish="steel" />
              <Bent points={[[x - s * 0.02, 0.425, 0.19], [g + s * 0.02, GRIP[1] - 0.022, 0.185], [g, GRIP[1] - 0.012, 0.12]]} r={0.015} finish="steel" />
              <Handle from={[g, GRIP[1] + 0.013, GRIP[2] - 0.09]} to={[g, GRIP[1] - 0.013, GRIP[2] + 0.09]} r={0.0165} />
              <Plates at={[s * (P[0] + 0.05), HORN[1], HORN[2]]} dir={[s, 0, 0]} count={3} r={0.215} />
              <Tube from={[x, HORN[1], HORN[2]]} to={[x, HORN[1] - 0.007, HORN[2] + 0.05]} r={0.036} finish="rubber" />
            </Swing>
          </group>
        )
      }}</Both>
    </>
  )
}

export const demos = [defineDemo({
  id: 'deadlift_machine',
  name: { en: 'Lever deadlift', de: 'Kreuzheben am Hebelgerät', fr: 'Soulevé de terre à leviers', ar: 'رفعة ميتة على جهاز الرافعة' },
  phases: ['lift', 'lower'],
  tempo: { out: 1.5, hold: 0.4, back: 2 },
  view: 112,
  bounds: [[-0.7, 0, -1.2], [0.7, 1.88, 0.75]],
  muscles: { glutes: 1, hamstrings: 0.85, lower_back: 0.8, quads: 0.6, upper_traps: 0.35, lats: 0.3, forearms: 0.4 },
  pose: (k) => ({
    hips: hips(k),
    pelvis: { pitch: LEAN(k) },
    head: { pitch: lerpN(-20, 2, k) },
    legs: { foot: [0.15, STEP, 0.0], forward: [0.17, 0, 1], knee: [0.22, 0.2, 1] },
    arms: { hand: hand(k), axis: [0, -0.15, 1], palm: [-1, 0, 0], elbow: [0.4, -0.5, -1] },
  }),
  expect: [
    { joint: 'knee', start: [55, 95], end: [0, 20] },
    { joint: 'hip', start: [85, 125], end: [-5, 15] },
    { joint: 'trunk', start: [35, 60], end: [-5, 10] },
    { joint: 'elbow', start: [0, 25], end: [0, 25] },
    { joint: 'spine', start: [-10, 5], end: [-10, 5] },
  ],
  Machine,
})]
