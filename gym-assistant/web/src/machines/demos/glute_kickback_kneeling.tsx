import { Beam, Bent, Both, Cushion, FloorBar, Handle, Pivot, Swing, Tube } from '../kit'
import { BODY, defineDemo, lerpN, type V3 } from '../demo'
import { shouldersOf } from '../shared/body'
import { at, Cam, flexFor, KickLever, soleOf, StackLine } from '../shared/legs_b'

// On all fours, right knee on its pad, forearms on the front pads. The left sole is on a plate
// whose lever turns in line with the hip; the bent leg is pressed up until the thigh is level with the trunk.
const LANE = BODY.hipHalf // the body kneels this far to its right, so that the left leg is in the middle
const KNEEL = 0.45
const HIPS: V3 = [-LANE, KNEEL + 0.052 + BODY.thigh, 0]
const PITCH = 80
const START = 6 // direction of the working thigh: just in front of straight down …
const END = -80 // … to nearly level, in line with the trunk
const KNEE_BEND = 88
const thigh = (k: number): number => lerpN(START, END, k)
const turn = (k: number): number => START - thigh(k)
const HIP = at(0, HIPS)
const SOLE = soleOf(HIP, START, KNEE_BEND)
const SHOULDER = shouldersOf(HIPS, PITCH)
const TABLE = SHOULDER[1] - 0.29 - 0.033
const PADZ = SHOULDER[2] + 0.12
const GRIP: V3 = [0.2, TABLE + 0.095, SHOULDER[2] + 0.36]
const X = -0.42
const STACK: readonly [number, number] = [-0.8, 0.3]

function Machine() {
  return (
    <>
      <Both>{(s) => <group key={s}>
        <Cushion at={[s * 0.232, KNEEL, -0.08]} normal={[0, 1, 0]} long={[0, 0, 1]} size={[0.165, 0.42]} name={s < 0 ? 'knee pad' : 'other knee pad'} />
        <Beam from={[s * 0.232, KNEEL - 0.1, 0.1]} to={[s * 0.232, KNEEL - 0.1, -0.24]} w={0.05} d={0.04} face={[0, 1, 0]} />
        <Beam from={[s * 0.232, KNEEL - 0.1, 0.06]} to={[0, KNEEL - 0.1, 0.2]} w={0.05} d={0.04} face={[0, 1, 0]} />
        <Beam from={[s * 0.232, 0.05, -0.1]} to={[s * 0.232, KNEEL - 0.09, -0.1]} w={0.055} d={0.055} />
        <Bent points={[[s * 0.06, TABLE - 0.12, PADZ + 0.06], [s * GRIP[0], TABLE - 0.11, PADZ + 0.12], [s * GRIP[0], GRIP[1] - 0.08, GRIP[2] + 0.005], [s * GRIP[0], GRIP[1] + 0.06, GRIP[2] + 0.005]]} r={0.016} tension={0.3} />
      </group>}</Both>
      <Cushion at={[0, TABLE, PADZ]} normal={[0, 1, 0]} long={[1, 0, 0]} size={[0.27, 0.68]} name="forearm pad" />
      <Handle from={[-0.37, GRIP[1], GRIP[2]]} to={[0.37, GRIP[1], GRIP[2]]} />
      <Beam from={[-0.26, TABLE - 0.1, PADZ]} to={[0.26, TABLE - 0.1, PADZ]} w={0.06} d={0.05} />
      <Beam from={[0, 0.05, 0.5]} to={[0, TABLE - 0.09, PADZ]} w={0.08} d={0.09} />
      <Beam from={[0, KNEEL - 0.1, 0.19]} to={[0, KNEEL - 0.1, 0.5]} w={0.07} d={0.06} face={[0, 1, 0]} />
      <FloorBar from={[0, 0.1]} to={[0, 0.66]} w={0.08} />
      <FloorBar from={[-0.36, 0.6]} to={[0.36, 0.6]} />
      <FloorBar from={[-0.5, -0.1]} to={[0.32, -0.1]} />
      <Beam from={[0, 0.031, 0.12]} to={[0, 0.031, -0.1]} w={0.08} d={0.05} face={[0, 1, 0]} />
      {/* side column with the shaft, level with the hip joints */}
      <Beam from={[X - 0.055, 0.03, 0]} to={[X - 0.055, HIPS[1] + 0.05, 0]} w={0.06} d={0.1} />
      <FloorBar from={[X - 0.055, -0.4]} to={[X - 0.055, 0.42]} />
      <Swing pivot={HIP} angle={turn}>
        <Pivot at={at(X - 0.02, HIP)} r={0.055} width={0.1} />
        <KickLever hip={HIP} sole={SOLE} x={X} back={0.24} />
        <Cam at={at(X - 0.105, HIP)} r={0.1} />
        <Tube from={at(X, HIP)} to={at(X - 0.1, HIP)} r={0.02} finish="steel" solid="ignore" />
      </Swing>
      <StackLine at={STACK} yaw={90} height={1.55} lift={(k) => 0.32 * k} path={() => [[X - 0.105, 0.1, -0.02], [X - 0.105, 0.1, -0.1], [X - 0.105, HIPS[1], -0.1]]} />
      <Tube from={[X - 0.055, 0.1, -0.055]} to={[X - 0.13, 0.1, -0.055]} r={0.045} finish="dark" solid="ignore" />
    </>
  )
}

const hand = (dx: number): V3 => [HIPS[0] + dx, GRIP[1], GRIP[2]]
export const demos = [defineDemo({
  id: 'glute_kickback_kneeling',
  name: { en: 'Kneeling glute kickback', de: 'Glute-Kickback kniend', fr: 'Kickback fessiers à genoux', ar: 'ركل خلفي للأرداف على الركبتين' },
  phases: ['push', 'lower'],
  tempo: { out: 1.2, hold: 0.45, back: 2 },
  view: 104,
  elevation: 11,
  bounds: [[-0.92, 0, -0.75], [0.42, 1.6, 0.98]],
  works: 'left',
  muscles: { glutes: 1, hamstrings: 0.5 },
  pose: (k) => ({
    hips: HIPS,
    pelvis: { pitch: PITCH },
    head: { pitch: -16 },
    legs: {
      left: { flex: flexFor(thigh(k), PITCH), bend: KNEE_BEND, ankle: 0 },
      right: { flex: flexFor(0, PITCH), bend: 90, ankle: 55 },
    },
    arms: {
      left: { hand: hand(0.19), axis: [1, 0, 0], palm: [0, -1, 0.1], elbow: [0.3, -1, 0.1] },
      right: { hand: hand(-0.19), axis: [1, 0, 0], palm: [0, -1, 0.1], elbow: [-0.3, -1, 0.1] },
    },
  }),
  expect: [
    { joint: 'hip', side: 'left', start: [75, 100], end: [-5, 18] },
    { joint: 'knee', side: 'left', start: [75, 100], end: [75, 100] },
    { joint: 'hip', side: 'right', start: [70, 95], end: [70, 95] },
    { joint: 'spine', start: [-8, 8], end: [-8, 8] },
  ],
  Machine,
})]
