import { Beam, Both, Cushion, FloorBar, Pivot, Roller, Swing, Tube } from '../kit'
import { CONTACT, defineDemo, type V3 } from '../demo'
import { feetOn, seatPad } from '../shared/body'
import { BentArm, Grip, Horn, onLever, PressSeat, shoulderOf, Storage, sweep } from '../shared/push'

// Two seats back to back under one pair of levers hinged at the top of a tall frame. The front
// end hangs down in front of the press seat, the rear end reaches over the pulldown seat: pushing
// the front forward and pulling the rear down turn the lever the same way and lift the same plates.
// The frame is written from the press side (z forward); for the pulldown it is turned half round.
const PIVOT: V3 = [0.32, 1.64, 0]
const LIFT = 0.55 // hip height on both seats

// ---- press side
const PRESS_HIPS: V3 = [0, LIFT, 0.42]
const PRESS_LEAN = -14
const PRESS: V3 = [0.345, 0.915, 0.595]
const PRESS_BAR: V3 = [1, 0, 0.16]
const AXIS: V3 = [1, 0.07, 0]
const PRESS_TURN = sweep(PRESS, PIVOT, AXIS, shoulderOf(PRESS_HIPS, PRESS_LEAN))

// ---- pulldown side, in the pulling figure's own directions (it faces the other way)
const PULL_HIPS: V3 = [0, LIFT, 0.585]
const PULL_LEAN = -9
const PULL: V3 = [0.445, 1.53, 0.83]
const PULL_BAR: V3 = [1, -0.2, 0]
const PULL_AXIS: V3 = [1, 0, 0]
const PULL_TURN = 32
const THIGH_PAD: V3 = [0, LIFT + CONTACT.thighTop + 0.04, PULL_HIPS[2] + 0.235]

const flip = (p: V3): V3 => [p[0], p[1], -p[2]] // the pulling figure's z to the frame's (left and right alike)

function Frame({ turn, axis }: { turn: number; axis: V3 }) {
  const top = PIVOT[1]
  const pull = flip(PULL)
  const seat = flip(seatPad(PULL_HIPS, 0.1).at)
  const roller = flip(THIGH_PAD)
  return (
    <>
      {/* frame */}
      <FloorBar from={[0, -0.86]} to={[0, 0.7]} w={0.085} />
      <FloorBar from={[-0.46, 0]} to={[0.46, 0]} />
      <FloorBar from={[-0.28, 0.64]} to={[0.28, 0.64]} />
      <FloorBar from={[-0.28, -0.81]} to={[0.28, -0.81]} />
      <Beam from={[0, 0.05, 0]} to={[0, top + 0.06, 0]} w={0.1} d={0.1} />
      <Beam from={[-0.26, top, 0]} to={[0.26, top, 0]} w={0.08} d={0.08} face={[0, 1, 0]} />
      <Both>{(s) => (
        <group key={s}>
          <BentArm finish="frame" r={0.034} tension={0.3} points={[[s * 0.42, 0.05, 0], [s * 0.4, 0.9, 0], [s * 0.3, 1.42, 0], [s * 0.23, top, 0]]} />
          <Storage at={[s * 0.43, 0.42, 0]} dir={[s, 0, 0]} r={0.17} />
        </group>
      )}</Both>
      {/* press seat */}
      <PressSeat hips={PRESS_HIPS} lean={PRESS_LEAN} seatTilt={2} post={0.52} back={0.74} column={[0, 0.86, 0]} />
      {/* pulldown seat with its thigh rollers */}
      <Cushion at={seat} normal={[0, 1, 0]} long={[0, 0, 1]} size={[0.34, 0.36]} name="seat" />
      <Beam from={[0, 0.05, seat[2]]} to={[0, 0.3, seat[2]]} w={0.085} d={0.085} />
      <Beam from={[0, 0.16, seat[2]]} to={[0, seat[1] - 0.08, seat[2]]} w={0.062} d={0.062} finish="steel" />
      <Beam from={[0, 0.34, seat[2]]} to={[0, 0.34, roller[2] - 0.1]} w={0.055} d={0.055} face={[0, 1, 0]} />
      <Beam from={[0, 0.32, roller[2] - 0.1]} to={[0, roller[1] + 0.02, roller[2] - 0.1]} w={0.05} d={0.05} finish="steel" />
      <Beam from={[0, roller[1], roller[2] - 0.12]} to={[0, roller[1], roller[2]]} w={0.045} d={0.045} face={[0, 1, 0]} />
      <Roller from={[-0.27, roller[1], roller[2]]} to={[0.27, roller[1], roller[2]]} r={0.052} name="thigh roller" />
      {/* the shared levers */}
      <Both>{(s) => {
        const p: V3 = [s * PIVOT[0], top, 0]
        const m = (q: V3): V3 => [s * q[0], q[1], q[2]]
        return (
          <Swing key={s} pivot={p} axis={[axis[0], s * axis[1], s * axis[2]]} angle={(k) => turn * k}>
            <Pivot at={p} r={0.06} width={0.13} />
            <BentArm r={0.03} points={[[s * 0.36, top, 0], [s * 0.47, top - 0.1, 0.1], [s * 0.49, 1.3, 0.33], [s * 0.48, 1.02, 0.52], [s * 0.42, PRESS[1], PRESS[2] + 0.013]]} />
            <Grip at={PRESS} bar={PRESS_BAR} side={s} />
            <BentArm r={0.03} points={[[s * 0.36, top, 0], [s * 0.5, top + 0.02, -0.12], [s * 0.53, top + 0.02, -0.45], [s * 0.56, PULL[1] + 0.03, pull[2] + 0.1], [s * 0.52, PULL[1] - 0.009, pull[2]]]} />
            <Grip at={pull} bar={[PULL_BAR[0], PULL_BAR[1], -PULL_BAR[2]]} side={s} half={0.075} />
            <Horn at={m([0.505, 1.36, 0.3])} dir={[s, 0, 0]} />
          </Swing>
        )
      }}</Both>
      <Tube from={[-0.34, top, 0]} to={[0.34, top, 0]} r={0.022} finish="steel" solid="ignore" />
    </>
  )
}

function PressMachine() { return <Frame turn={PRESS_TURN} axis={AXIS} /> }
function PullMachine() {
  // turned half round, "forward" of the frame is behind the figure: the same turn of the lever
  return <group rotation={[0, Math.PI, 0]}><Frame turn={-PULL_TURN} axis={PULL_AXIS} /></group>
}

export const demos = [
  defineDemo({
    id: 'chest_press',
    name: { en: 'Plate-loaded chest press', de: 'Brustpresse mit Scheiben', fr: 'Développé assis à charge libre', ar: 'ضغط الصدر جالسًا بالأقراص' },
    phases: ['push', 'return'],
    view: 44,
    bounds: [[-0.75, 0, -1.2], [0.75, 1.8, 1.2]],
    muscles: { chest: 1, front_delts: 0.6, triceps: 0.6 },
    pose: (k) => ({
      hips: PRESS_HIPS,
      pelvis: { pitch: PRESS_LEAN },
      head: { pitch: 6 },
      legs: feetOn(0.18, PRESS_HIPS[2] + 0.47, 12),
      arms: { ...onLever(PRESS, PRESS_BAR, PIVOT, AXIS, PRESS_TURN * k), palm: [0, -0.1, 1], elbow: [0.75, -0.75, -0.45] },
    }),
    expect: [
      { joint: 'elbow', start: [95, 130], end: [8, 35] },
      { joint: 'shoulder', start: [25, 65], end: [80, 110] },
      { joint: 'trunk', start: [-25, -8], end: [-25, -8] },
    ],
    Machine: PressMachine,
  }),
  defineDemo({
    id: 'pulldown',
    name: { en: 'Plate-loaded lat pulldown', de: 'Latzug mit Scheiben', fr: 'Tirage vertical à charge libre', ar: 'سحب أمامي للظهر بالأقراص' },
    phases: ['pull', 'return'],
    view: 116,
    bounds: [[-0.75, 0, -1.2], [0.75, 1.8, 1.2]],
    muscles: { lats: 1, biceps: 0.55, mid_back: 0.55, rear_delts: 0.35, forearms: 0.3 },
    pose: (k) => ({
      hips: PULL_HIPS,
      pelvis: { pitch: PULL_LEAN },
      head: { pitch: 2 },
      legs: feetOn(0.17, PULL_HIPS[2] + 0.43, 10),
      arms: { ...onLever(PULL, PULL_BAR, [PIVOT[0], PIVOT[1], 0], PULL_AXIS, PULL_TURN * k), palm: [0, 0, 1], elbow: [0.8, -1, -0.15] },
    }),
    expect: [
      { joint: 'elbow', start: [5, 35], end: [100, 140] },
      { joint: 'shoulder', start: [125, 170], end: [25, 65] },
      { joint: 'trunk', start: [-16, 0], end: [-16, 0] },
    ],
    Machine: PullMachine,
  }),
]
