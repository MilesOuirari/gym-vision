import { Beam, Block, Both, Cushion, FloorBar, Handle, Pivot, Tube } from '../kit'
import { add } from '../../three/vec'
import { easeInOut } from '../../three/rig'
import { defineDemo, lerpN, type V3 } from '../demo'
import { chestOf, declineHook, handsAtHead, RollerPair } from '../shared/core'
import { HeldDumbbells } from '../shared/gear'

// The bench hangs on one rung of its ladder: hooked in higher, it slopes more. Knees over the
// upper rollers, shins under the lower ones, head at the low end.
const HIPS: V3 = [0, 0.6, 0.1]
const hook = declineHook(HIPS, 16, -134)
const { board, surface: S, upper: UPPER, lower: LOWER } = hook
const LADDER_Z = 0.4
const RUNGS = [0.2, 0.28, 0.36, 0.44, 0.52, 0.6]

function Machine() {
  const f = S - 0.105 // the beam under the pad
  const hinge = board.at(0, 0.7, f)
  const t = (LADDER_Z - 0.045 - hinge[2]) / (board.at(0, 0, f)[2] - hinge[2])
  const y = hinge[1] + (board.at(0, 0, f)[1] - hinge[1]) * t // where the beam meets the ladder
  return (
    <>
      <Cushion at={board.at(0, 0.36, S)} normal={board.front} long={board.up} size={[0.27, 1.06]} thick={0.07} />
      <Beam from={hinge} to={[0, y, LADDER_Z - 0.045]} w={0.07} d={0.05} face={board.front} />
      <Beam from={[0, 0.04, hinge[2]]} to={hinge} w={0.1} d={0.07} />
      <Pivot at={hinge} r={0.036} width={0.14} />
      {/* the ladder, with the bench resting on one of its rungs */}
      <Both>{(s) => <group key={s}>
        <Beam from={[s * 0.115, 0.03, LADDER_Z]} to={[s * 0.115, 0.68, LADDER_Z]} w={0.035} d={0.06} />
        <Handle from={[s * 0.135, 0.52, LADDER_Z]} to={[s * 0.255, 0.52, LADDER_Z]} />
      </group>}</Both>
      {RUNGS.map((r) => <Tube key={r} from={[-0.115, r, LADDER_Z]} to={[0.115, r, LADDER_Z]} r={0.011} finish="steel" />)}
      <Beam from={[-0.13, 0.69, LADDER_Z]} to={[0.13, 0.69, LADDER_Z]} w={0.06} d={0.04} face={[0, 1, 0]} />
      <Block at={[0, y + 0.0, LADDER_Z - 0.03]} size={[0.13, 0.06, 0.05]} finish="accent" name="hook" />
      <Tube from={[0.06, y, LADDER_Z - 0.03]} to={[0.1, y, LADDER_Z - 0.03]} r={0.016} finish="red" solid="ignore" />
      <Beam from={[0, y - 0.01, LADDER_Z - 0.03]} to={UPPER} w={0.05} d={0.05} finish="accent" />
      <Beam from={UPPER} to={[0, LOWER[1], LOWER[2]]} w={0.045} d={0.045} finish="accent" solid="ignore" />
      <RollerPair at={UPPER} half={0.12} length={0.19} r={0.055} />
      <RollerPair at={LOWER} half={0.12} length={0.18} r={0.055} />
      <Block at={add(UPPER, [0, 0, 0])} size={[0.055, 0.06, 0.06]} finish="dark" />
      <FloorBar from={[0, hinge[2] - 0.06]} to={[0, 0.72]} w={0.08} />
      <FloorBar from={[-0.28, 0.7]} to={[0.28, 0.7]} />
      <FloorBar from={[-0.26, hinge[2]]} to={[0.26, hinge[2]]} />
      <Beam from={[0, 0.06, 0.68]} to={[0, 0.5, LADDER_Z + 0.03]} w={0.05} d={0.05} />
    </>
  )
}

const curl = (k: number): number => lerpN(2, 42, easeInOut(Math.min(1, k * 1.1)))
const pelvis = (k: number): number => lerpN(hook.lie, hook.lie + 14, k * k)

// Dumbbell press: from above the shoulders down to beside the lower chest, forearms upright.
const SHOULDERS = board.at(0, 0.4584, 0.025)
const BELL: V3 = [1, 0, 0.18]
const bell = (k: number): V3 => [lerpN(0.235, 0.465, Math.sin((k * Math.PI) / 2)), SHOULDERS[1] + lerpN(0.632, 0.27, k), SHOULDERS[2] + lerpN(0.03, 0.12, k)]

export const demos = [
  defineDemo({
    id: 'decline_crunch',
    name: { en: 'Decline crunch', de: 'Crunch auf der Negativbank', fr: 'Crunch sur banc décliné', ar: 'طحن البطن على مقعد مائل' },
    phases: ['crunch', 'lower'],
    tempo: { out: 1.4, hold: 0.4, back: 2, rest: 0.4 },
    view: 70,
    bounds: [[-0.42, 0, -0.95], [0.42, 1.2, 0.9]],
    muscles: { abs: 1, obliques: 0.4, hip_flexors: 0.35 },
    pose: (k) => ({
      hips: HIPS,
      pelvis: { pitch: pelvis(k) },
      spine: { pitch: curl(k) },
      head: { pitch: 8 },
      legs: hook.legs(pelvis(k)),
      arms: handsAtHead(chestOf(HIPS, pelvis(k), curl(k))),
    }),
    expect: [
      { joint: 'spine', start: [-4, 10], end: [32, 52] },
      { joint: 'trunk', start: [-112, -92], end: [-82, -48] },
      { joint: 'hip', start: [12, 45], end: [25, 60] },
      { joint: 'knee', start: [80, 110], end: [80, 110] },
    ],
    Machine,
  }),
  defineDemo({
    id: 'decline_dumbbell_press',
    name: { en: 'Decline dumbbell press', de: 'Kurzhanteldrücken auf der Negativbank', fr: 'Développé décliné aux haltères', ar: 'ضغط الصدر المائل لأسفل بالدمبل' },
    phases: ['lower', 'press'],
    tempo: { out: 2, hold: 0.25, back: 1.3, rest: 0.4 },
    view: 66,
    bounds: [[-0.55, 0, -0.95], [0.55, 1.35, 0.9]],
    muscles: { chest: 1, triceps: 0.6, front_delts: 0.45 },
    pose: (k) => ({
      hips: HIPS,
      pelvis: { pitch: hook.lie },
      spine: { pitch: 1 },
      head: { pitch: 4 },
      legs: hook.legs(hook.lie),
      arms: { hand: bell(k), axis: BELL, palm: [0, 1, 0.1], elbow: [1, -0.75, 0.55] },
    }),
    expect: [
      { joint: 'elbow', start: [5, 35], end: [80, 115] },
      { joint: 'shoulder_out', start: [-15, 15], end: [35, 70] },
      { joint: 'trunk', start: [-112, -92], end: [-112, -92] },
      { joint: 'knee', start: [80, 110], end: [80, 110] },
    ],
    Machine: () => <><Machine /><HeldDumbbells at={bell} axis={() => BELL} head={0.07} headLength={0.09} /></>,
  }),
]
