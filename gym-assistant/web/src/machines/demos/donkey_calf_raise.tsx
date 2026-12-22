import { Beam, Block, Both, Cushion, FloorBar, Handle, Pivot, Swing, Tube } from '../kit'
import { add, addScaled, DEG } from '../../three/vec'
import { BODY, type DemoPose, defineDemo, lerpN, turned, type V3 } from '../demo'
import { ankleOf, CalfBar, Horns, legLength, meet, onCalfBar, onTrunk, solveFor, table } from '../shared/legs_a'

// Bent forward at the hips with the forearms on a pad, legs straight, the balls of the feet on
// a narrow bar. A lever rests on the pelvis; raising the heels lifts hips, pad and plates.
const BAR: V3 = [0, 0.17, 0]
const R = 0.032
const LOW = -20
const HIGH = 32
const LEG = legLength(5)
const raise = (k: number): number => lerpN(LOW, HIGH, k)
const footOn = (k: number) => onCalfBar([0.12, BAR[1], BAR[2]], R, raise(k), 5)
// The elbows stay where they are on the pad; the shoulders ride forward over them as the body rises.
const ELBOW: V3 = [0.225, 0.895, 0.455]
const upperArm = (k: number): number => lerpN(34, 14, k)
const TRUNK = 0.4591
function body(k: number): { hips: V3; pitch: number } {
  const a = upperArm(k) * DEG
  const s: V3 = [0, ELBOW[1] + BODY.upperArm * Math.cos(a), ELBOW[2] - BODY.upperArm * Math.sin(a)]
  const ankle = ankleOf(footOn(k))
  const hips = meet([0, ankle[1], ankle[2]], LEG, s, TRUNK, 1)
  const alt = meet([0, ankle[1], ankle[2]], LEG, s, TRUNK, -1)
  const h = hips[1] > alt[1] && hips[2] < s[2] ? hips : alt
  return { hips: h, pitch: Math.atan2(s[2] - h[2], s[1] - h[1]) / DEG - 3.1 }
}
const B0 = body(0)
const T = onTrunk(B0.hips, B0.pitch)
const PIVOT: V3 = [0, 1.4, 0.98]
const ALONG = 0.035
const PAD = T.p(0, ALONG, -0.083)
const turn = table((k) => {
  const b = body(k)
  const f = onTrunk(b.hips, b.pitch).front
  const off = (a: number): number => {
    const q = turned(PAD, PIVOT, [1, 0, 0], a)
    return (q[1] - b.hips[1]) * f[1] + (q[2] - b.hips[2]) * f[2] + 0.083
  }
  return solveFor(off, -4, 14)
})
const HAND: V3 = [0.15, ELBOW[1] + 0.03, ELBOW[2] + 0.335]
const PAD_TOP = ELBOW[1] - 0.034
const back: V3 = [-T.front[0], -T.front[1], -T.front[2]]
const above = addScaled(PAD, back, 0.17)
const HORN: V3 = [0, above[1] + 0.02, above[2] - 0.24]

function Machine() {
  return (
    <>
      <CalfBar at={BAR} r={R} half={0.28} />
      <Both>{(s) => <group key={s}>
        <Beam from={[s * 0.295, 0.03, 0]} to={[s * 0.295, BAR[1] + 0.045, 0]} w={0.02} d={0.12} />
        <FloorBar from={[s * 0.295, -0.42]} to={[s * 0.295, 1.12]} />
        {/* grips at the front of the forearm pad */}
        <Tube from={[s * HAND[0], PAD_TOP - 0.08, HAND[2] + 0.02]} to={[s * HAND[0], HAND[1] - 0.05, HAND[2]]} r={0.014} />
        <Handle from={[s * HAND[0], HAND[1] - 0.06, HAND[2]]} to={[s * HAND[0], HAND[1] + 0.07, HAND[2]]} />
      </group>}</Both>
      <FloorBar from={[-0.295, -0.38]} to={[0.295, -0.38]} />
      <FloorBar from={[-0.295, PIVOT[2] + 0.02]} to={[0.295, PIVOT[2] + 0.02]} />
      <FloorBar from={[-0.295, 0.6]} to={[0.295, 0.6]} />
      {/* forearm pad on its post */}
      <Cushion at={[0, PAD_TOP, ELBOW[2] + 0.08]} normal={[0, 1, 0]} long={[0, 0, 1]} size={[0.56, 0.26]} thick={0.07} name="forearm pad" />
      <Beam from={[0, 0.05, 0.6]} to={[0, PAD_TOP - 0.09, 0.6]} w={0.08} d={0.08} />
      <Beam from={[0, PAD_TOP - 0.11, ELBOW[2]]} to={[0, PAD_TOP - 0.11, PIVOT[2]]} w={0.07} d={0.05} face={[0, 1, 0]} />
      <Beam from={[-0.17, PAD_TOP - 0.1, HAND[2] + 0.02]} to={[0.17, PAD_TOP - 0.1, HAND[2] + 0.02]} w={0.04} d={0.04} />
      {/* the column the lever hinges on */}
      <Beam from={[0, 0.05, PIVOT[2] + 0.02]} to={[0, PIVOT[1] - 0.07, PIVOT[2] + 0.01]} w={0.09} d={0.1} />
      <Both>{(s) => <Beam key={s} from={[s * 0.055, PIVOT[1] - 0.16, PIVOT[2] + 0.01]} to={[s * 0.055, PIVOT[1] + 0.05, PIVOT[2]]} w={0.016} d={0.09} />}</Both>
      <Swing pivot={PIVOT} angle={turn}>
        <Pivot at={PIVOT} r={0.05} width={0.085} />
        <Beam from={PIVOT} to={HORN} w={0.06} d={0.075} face={[0, 1, 0]} finish="accent" />
        <Cushion at={PAD} normal={T.front} long={T.up} size={[0.36, 0.2]} thick={0.075} name="hip pad" />
        <Block at={addScaled(PAD, back, 0.12)} size={[0.09, 0.09, 0.09]} rot={[B0.pitch - 90, 0, 0]} finish="accent" solid="ignore" />
        <Horns at={HORN} half={0.05} count={2} r={0.2} />
      </Swing>
    </>
  )
}

export const demos = [defineDemo({
  id: 'donkey_calf_raise',
  name: { en: 'Donkey calf raise', de: 'Donkey-Wadenheben', fr: 'Extension des mollets penché (donkey)', ar: 'رفع السمانة منحنيًا (دونكي)' },
  phases: ['raise', 'lower'],
  tempo: { out: 1.2, hold: 0.7, back: 1.8, rest: 0.4 },
  view: 106,
  elevation: 9,
  bounds: [[-0.45, 0, -0.62], [0.45, 1.55, 1.15]],
  muscles: { calves: 1 },
  pose: (k): DemoPose => {
    const b = body(k)
    return {
      hips: b.hips,
      pelvis: { pitch: b.pitch },
      head: { pitch: -18 },
      legs: { ...footOn(k), knee: [0.05, 0, 1] },
      arms: { hand: HAND, axis: [0, 1, 0.1], palm: [-1, 0, 0.1], elbow: add([0.1, -1, 0], [0, 0, 0.35]) },
    }
  },
  expect: [
    { joint: 'ankle', start: [-35, -10], end: [20, 45] },
    { joint: 'knee', start: [0, 15], end: [0, 15] },
    { joint: 'hip', start: [70, 100], end: [75, 105] },
    { joint: 'trunk', start: [70, 100], end: [75, 105] },
  ],
  Machine,
})]
