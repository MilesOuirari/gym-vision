import { Beam, Bent, Block, Both, Cushion, FloorBar, Handle, Plates, Swing, Tube } from '../kit'
import { add, addScaled, distance, normalize, sub } from '../../three/vec'
import { reach } from '../../three/rig'
import { BODY, CONTACT, defineDemo, type DemoPose, jointsOf, lerpN, type V3 } from '../demo'
import { trunkOf } from '../shared/body'
import { frame, hipsBelow } from '../shared/core'

// The forearms rest on fixed pads, so the chest stays where it is. The knees ride a carriage up
// the curved rails: the pelvis curls under and the thighs fold until the knees are near the chest.
const LEAN = 44 // of the chest, all the way
const WAIST: V3 = [0, 1.02, 0]
const HIP = BODY.spineLow // waist to hips
const kneeFrom = (pelvis: number, flex: number): V3 => addScaled(hipsBelow(WAIST, pelvis), trunkOf(pelvis - flex).up, -BODY.thigh)
// The rails: the arc from the first to the last place of the knees, turning by SWEEP on the way.
const K0 = kneeFrom(36, 30)
const K1 = kneeFrom(2, 102)
const SWEEP = 84
const chord = distance(K0, K1)
const R = chord / 2 / Math.sin(((SWEEP / 2) * Math.PI) / 180)
const slope = (Math.atan2(K1[1] - K0[1], K1[2] - K0[2]) * 180) / Math.PI
const RISE0 = slope - SWEEP / 2 // how steeply the rails climb at the start
const C: V3 = addScaled(K0, [0, Math.cos((RISE0 * Math.PI) / 180), -Math.sin((RISE0 * Math.PI) / 180)], R)
/** A point `out` metres outside the knees' arc, where the rails climb at `a` degrees. */
const onArc = (a: number, out = 0, x = 0): V3 => [x, C[1] - (R + out) * Math.cos((a * Math.PI) / 180), C[2] + (R + out) * Math.sin((a * Math.PI) / 180)]
/** How steep the rails are where the knees are at k. */
const climb = (k: number): number => RISE0 + SWEEP * k
/** The pelvis hangs from the still chest and has to keep the thigh's length to the knee: that leaves one place for the hips, behind the waist. */
const hipsAt = (k: number): V3 => reach(WAIST, add(WAIST, [0, -0.4, -1]), onArc(climb(k)), HIP, BODY.thigh).mid
const pitchOf = (v: V3): number => (Math.atan2(v[2], v[1]) * 180) / Math.PI
const SHIN = 84 // the shins' pitch on the carriage where the rails are level
const chest = frame(WAIST, LEAN)
const shoulder = chest.at(BODY.shoulderHalf, 0.308, 0.025)
const GRIP: V3 = [0.285, shoulder[1] - 0.272, shoulder[2] + 0.31]
const pose = (k: number): DemoPose => {
  const hips = hipsAt(k)
  const a = climb(k)
  const thigh = pitchOf(normalize(sub(hips, onArc(a))))
  const pelvis = pitchOf(sub(WAIST, hips))
  return {
    hips,
    pelvis: { pitch: pelvis },
    spine: { pitch: LEAN - pelvis },
    head: { pitch: lerpN(-22, -10, k) },
    legs: { flex: pelvis - thigh, bend: SHIN - a - thigh, abduct: 0, ankle: 38 },
    arms: { hand: GRIP, axis: [0, 1, -0.15], palm: [-1, 0, 0], elbow: [0.3, -1, 0], r: 0.017 },
  }
}
const j0 = jointsOf(pose(0))
const elbow = j0.left_elbow
const PAD_Y = elbow[1] - 0.045
const A0 = climb(0)
const shin = frame(j0.left_knee, SHIN - A0)
const RAIL = 0.17 // the rails run this far below the knees
const RX = 0.195 // wide enough for the feet to trail between them
const MID = RISE0 + 40 // where the rails are held up from below
const rail = (s: number): V3[] => [-10, 2, 14, 26, 38, 50, 62, 74, 84, 92].map((d) => onArc(RISE0 + d, RAIL, s * RX))
const TOP = onArc(RISE0 + 92, RAIL)
const LOW = onArc(RISE0 - 10, RAIL)
const COL = TOP[2] + 0.2

const PEG = shin.at(0, -0.1, 0.22)

function Machine() {
  return (
    <>
      <Both>{(s) => <group key={s}>
        <Bent points={rail(s)} r={0.021} finish="steel" tension={0.5} segments={90} />
        <Beam from={[s * RX, 0.05, LOW[2] + 0.02]} to={[s * RX, LOW[1] - 0.01, LOW[2] + 0.02]} w={0.045} d={0.05} />
        <Beam from={[s * RX, TOP[1], TOP[2]]} to={[s * RX, TOP[1], COL]} w={0.045} d={0.045} face={[0, 1, 0]} />
        {/* forearm pads and grips on the front column */}
        <Cushion at={[s * elbow[0], PAD_Y, elbow[2] + 0.09]} normal={[0, 1, 0]} long={[0, 0, 1]} size={[0.13, 0.32]} thick={0.055} name="arm pad" />
        <Beam from={[s * elbow[0], PAD_Y - 0.085, elbow[2] - 0.04]} to={[s * elbow[0], PAD_Y - 0.085, COL]} w={0.05} d={0.05} face={[0, 1, 0]} />
        <Tube from={[s * GRIP[0], PAD_Y - 0.08, GRIP[2] + 0.02]} to={[s * GRIP[0], GRIP[1] - 0.05, GRIP[2] + 0.008]} r={0.015} />
        <Handle from={[s * GRIP[0], GRIP[1] - 0.06, GRIP[2] + 0.009]} to={[s * GRIP[0], GRIP[1] + 0.08, GRIP[2] - 0.012]} r={0.017} />
        <Beam from={[s * 0.24, 0.05, COL + 0.12]} to={[s * 0.24, TOP[1] + 0.03, COL]} w={0.06} d={0.07} />
        <Beam from={[s * 0.24, 0.06, LOW[2] + 0.1]} to={[s * 0.24, 0.06, COL + 0.18]} w={0.06} d={0.05} face={[0, 1, 0]} />
      </group>}</Both>
      <Beam from={[-elbow[0] - 0.02, PAD_Y - 0.085, COL]} to={[elbow[0] + 0.02, PAD_Y - 0.085, COL]} w={0.06} d={0.06} />
      <Beam from={[-0.26, TOP[1], COL]} to={[0.26, TOP[1], COL]} w={0.05} d={0.05} />
      <Beam from={[-0.24, 0.42, COL + 0.074]} to={[0.24, 0.42, COL + 0.074]} w={0.05} d={0.05} />
      <Beam from={onArc(MID, RAIL + 0.15, -RX - 0.02)} to={onArc(MID, RAIL + 0.15, RX + 0.02)} w={0.045} d={0.045} />
      <Both>{(s) => <Tube key={s} from={onArc(MID, RAIL, s * RX)} to={onArc(MID, RAIL + 0.14, s * RX)} r={0.016} />}</Both>
      <Beam from={[0, 0.06, onArc(MID, RAIL)[2] + 0.1]} to={onArc(MID, RAIL + 0.16)} w={0.05} d={0.06} />
      <Beam from={[-0.24, 0.06, onArc(MID, RAIL)[2] + 0.1]} to={[0.24, 0.06, onArc(MID, RAIL)[2] + 0.1]} w={0.05} d={0.05} />
      <FloorBar from={[-0.36, LOW[2] + 0.02]} to={[0.36, LOW[2] + 0.02]} />
      <FloorBar from={[-0.36, COL + 0.16]} to={[0.36, COL + 0.16]} />
      {/* the carriage */}
      <Swing pivot={C} angle={(k) => -(climb(k) - A0)}>
        <Cushion at={shin.at(-j0.left_knee[0], -0.1, CONTACT.kneeFront + 0.006)} normal={shin.back} long={shin.up} size={[0.36, 0.34]} thick={0.06} name="knee pad" />
        <Beam from={shin.at(-j0.left_knee[0], -0.21, 0.135)} to={shin.at(-j0.left_knee[0], 0.03, 0.135)} w={0.15} d={0.03} face={shin.front} finish="accent" />
        <Both>{(s) => <group key={s}>
          {[-0.17, -0.01].map((u) => <Tube key={u} from={[s * (RX - 0.028), shin.at(0, u, RAIL - 0.022)[1], shin.at(0, u, RAIL - 0.022)[2]]} to={[s * (RX + 0.028), shin.at(0, u, RAIL - 0.022)[1], shin.at(0, u, RAIL - 0.022)[2]]} r={0.026} finish="dark" solid="ignore" />)}
          <Plates at={[s * 0.045, PEG[1], PEG[2]]} dir={[s, 0, 0]} count={1} r={0.085} thick={0.028} />
          <Beam from={shin.at(s * 0.0 - j0.left_knee[0], -0.09, 0.135)} to={shin.at(s * RX - j0.left_knee[0], -0.09, 0.145)} w={0.2} d={0.022} face={shin.front} finish="accent" />
        </group>}</Both>
        <Block at={shin.at(-j0.left_knee[0], -0.1, 0.19)} size={[0.05, 0.12, 0.06]} rot={[SHIN - A0 - 90, 0, 0]} finish="accent" />
      </Swing>
    </>
  )
}

export const demos = [defineDemo({
  id: 'kneeling_knee_tuck',
  name: { en: 'Kneeling knee tuck', de: 'Knieanziehen im Knien', fr: 'Relevé de genoux sur rails', ar: 'سحب الركبتين من وضع الركوع' },
  phases: ['pull', 'lower'],
  tempo: { out: 1.5, hold: 0.45, back: 2.1, rest: 0.35 },
  view: 82,
  bounds: [[-0.42, 0, -0.85], [0.42, 1.6, 1.02]],
  muscles: { abs: 1, obliques: 0.45, hip_flexors: 0.6 },
  pose,
  expect: [
    { joint: 'hip', start: [5, 35], end: [90, 122] },
    { joint: 'spine', start: [0, 15], end: [32, 55] },
    { joint: 'trunk', start: [30, 55], end: [10, 45] },
    { joint: 'elbow', start: [65, 105], end: [65, 105] },
  ],
  Machine,
})]
