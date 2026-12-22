import { Beam, Bent, Block, Both, FloorBar, FootPlate, Handle, Pivot, Roller, Swing, Tube } from '../kit'
import { BODY, defineDemo, type DemoPose, lerpN, STANDING_HIP, turned, type V3 } from '../demo'
import { ahead, Cam, down, flexFor, StackLine } from '../shared/legs_b'
import { add, addScaled, DEG, normalize, sub } from '../../three/vec'

// A tower with one roller on an arm that turns level with the hip joint. The way you stand decides
// the exercise: side-on to the tower the thigh swings back or forward, facing it the thigh swings out.
const STEP = 0.12
const HIP_Y = STEP + STANDING_HIP - 0.003
const LANE = 0.57 // tower to the middle of the working leg, along the pivot shaft
const RAIL_X = 0.39
const RAIL_Y = 1.12
const R = 0.05
const ALONG = 0.31 // hip to roller: just above the knee
const DISC = 0.14

/** The tower with its rails and platform, standing at the origin, shaft pointing along +z. */
function Tower() {
  return (
    <>
      <StackLine at={[0, 0]} yaw={0} height={1.8} plates={16} lift={(k) => 0.24 * k} path={() => [[0.09, 0.12, 0.17], [0.09, HIP_Y, 0.335]]} />
      <Beam from={[0, 0.04, 0.27]} to={[0, 1.32, 0.27]} w={0.1} d={0.07} />
      <Beam from={[0, 1.3, 0.27]} to={[0, 1.72, 0.05]} w={0.08} d={0.05} />
      <Tube from={[0, HIP_Y, 0.26]} to={[0, HIP_Y, 0.42]} r={0.03} finish="steel" solid="ignore" />
      <Both>{(s) => <group key={s}>
        <Bent points={[[s * 0.13, 1.0, 0.02], [s * 0.3, 1.02, 0.06], [s * RAIL_X, RAIL_Y, 0.2], [s * RAIL_X, RAIL_Y, 0.96]]} r={0.021} tension={0.25} />
        <Bent points={[[s * 0.13, 0.62, 0.02], [s * 0.32, 0.64, 0.06], [s * RAIL_X, 0.74, 0.22], [s * RAIL_X, RAIL_Y, 0.6]]} r={0.018} tension={0.25} />
        <Handle from={[s * RAIL_X, RAIL_Y, 0.24]} to={[s * RAIL_X, RAIL_Y, 0.97]} r={0.022} />
        <FloorBar from={[s * 0.27, -0.08]} to={[s * 0.27, 1.06]} />
        {/* the platform hangs on two posts and is pinned at the right height */}
        <Tube from={[s * 0.27, 0.04, 0.5]} to={[s * 0.27, STEP - 0.03, 0.5]} r={0.03} finish="steel" />
        <Tube from={[s * 0.27, 0.04, 0.94]} to={[s * 0.27, STEP - 0.03, 0.94]} r={0.03} finish="steel" />
      </group>}</Both>
      <FootPlate at={[0, STEP, 0.72]} normal={[0, 1, 0]} long={[0, 0, 1]} size={[0.66, 0.62]} />
      <Block at={[0, STEP - 0.042, 0.72]} size={[0.68, 0.03, 0.64]} finish="dark" name="platform" />
      <Tube from={[0.33, STEP - 0.04, 0.82]} to={[0.39, STEP - 0.04, 0.82]} r={0.014} finish="red" solid="ignore" />
      <Beam from={[-0.27, 0.031, 0.27]} to={[0.27, 0.031, 0.27]} w={0.07} d={0.05} face={[0, 1, 0]} />
      <FloorBar from={[-0.34, 1.02]} to={[0.34, 1.02]} />
    </>
  )
}

/** The turning arm in world space: `hip` is the joint it lines up with, `shaft` the direction from the tower to the user. */
function HipArm({ hip, shaft, roller, angle, axis }: { hip: V3; shaft: V3; roller: V3; angle: (k: number) => number; axis: V3 }) {
  const on = (p: V3, d: number): V3 => addScaled(p, shaft, d) // d = 0 is the middle of the working leg
  const hub = on(hip, 0.41 - LANE)
  const end = on(roller, 0.41 - LANE)
  const d = normalize(sub(end, hub))
  const half = addScaled(hub, d, 0.2)
  return (
    <Swing pivot={hip} axis={axis} angle={angle}>
      <Pivot at={on(hub, 0.012)} axis={shaft} r={0.05} width={0.07} />
      <Tube from={on(hub, -0.034)} to={on(hub, -0.022)} r={DISC} finish="steel" solid="ignore" segments={48} />
      {Array.from({ length: 16 }, (_, i) => {
        const p = turned(addScaled(hub, d, DISC - 0.02), hub, shaft, i * 22.5)
        return <Tube key={i} from={on(p, -0.036)} to={on(p, -0.0205)} r={0.009} finish="dark" solid="ignore" segments={12} />
      })}
      <Cam at={on(hub, -0.07)} axis={shaft} r={0.09} />
      <Beam from={hub} to={half} w={0.05} d={0.04} face={shaft} finish="accent" />
      <Tube from={addScaled(hub, d, 0.1)} to={end} r={0.016} finish="steel" />
      <Tube from={on(addScaled(hub, d, DISC - 0.02), -0.01)} to={on(addScaled(hub, d, DISC - 0.02), 0.06)} r={0.012} finish="red" solid="ignore" />
      <Tube from={on(end, -0.02)} to={on(end, 0.05)} r={0.022} finish="accent" />
      <Roller from={on(roller, -0.115)} to={on(roller, 0.085)} r={R} />
    </Swing>
  )
}

// ---- side-on to the tower (it stands on the figure's right): the right thigh swings back or forward
const PITCH = 5
const SIDE_HIPS: V3 = [0, HIP_Y, 0]
const RIGHT: V3 = [-BODY.hipHalf, HIP_Y, 0]
const KNEE_SOFT = 24
function sideways(from: number, to: number, pad: 'behind' | 'front') {
  const thigh = (k: number): number => lerpN(from, to, k)
  const roller = addScaled(addScaled(RIGHT, down(from), ALONG), ahead(from), pad === 'behind' ? -(0.058 + R) : 0.088 + R)
  const Machine = () => (
    <>
      <group position={[RIGHT[0] - LANE, 0, 0]} rotation={[0, 90 * DEG, 0]}><Tower /></group>
      <HipArm hip={RIGHT} shaft={[1, 0, 0]} roller={roller} axis={[1, 0, 0]} angle={(k) => from - thigh(k)} />
    </>
  )
  const pose = (k: number): DemoPose => ({
    hips: SIDE_HIPS,
    pelvis: { pitch: PITCH },
    head: { pitch: -2 },
    legs: {
      left: { foot: [0.125, STEP, 0.045], forward: [0.08, 0, 1], knee: [0.05, 0.1, 1] },
      right: { flex: flexFor(thigh(k), PITCH), bend: KNEE_SOFT, ankle: -6 },
    },
    arms: { hand: [0.2, RAIL_Y, RAIL_X], axis: [1, 0, 0], palm: [0, -1, 0.35], elbow: [0.5, -1, -0.5] },
  })
  return { Machine, pose }
}
const back = sideways(46, -14, 'behind')
const lift = sideways(-6, 58, 'front')
const SIDE_BOUNDS: readonly [V3, V3] = [[-0.86, 0, -0.75], [0.52, 1.88, 0.8]]

// ---- facing the tower: the left thigh swings out to the side
const LEFT: V3 = [BODY.hipHalf, HIP_Y, 0]
const OUT0 = 5
const OUT1 = 38
const outward = (k: number): number => lerpN(OUT0, OUT1, k)
const a0 = OUT0 * DEG
const OUT_ROLLER: V3 = add(LEFT, [Math.sin(a0) * ALONG + Math.cos(a0) * (0.05 + R), -Math.cos(a0) * ALONG + Math.sin(a0) * (0.05 + R), 0])
function FacingMachine() {
  return (
    <>
      <group position={[LEFT[0], 0, LANE]} rotation={[0, 180 * DEG, 0]}><Tower /></group>
      <HipArm hip={LEFT} shaft={[0, 0, -1]} roller={OUT_ROLLER} axis={[0, 0, 1]} angle={(k) => outward(k) - OUT0} />
    </>
  )
}

const support = { joint: 'knee', side: 'left', start: [0, 18], end: [0, 18] } as const
export const demos = [
  defineDemo({
    id: 'multi_hip_extension',
    name: { en: 'Standing hip extension', de: 'Hüftstreckung stehend', fr: 'Extension de hanche debout', ar: 'مدّ الورك واقفًا' },
    phases: ['push', 'return'],
    tempo: { out: 1.3, hold: 0.45, back: 2 },
    view: 148,
    elevation: 10,
    bounds: SIDE_BOUNDS,
    works: 'right',
    muscles: { glutes: 1, hamstrings: 0.6 },
    pose: back.pose,
    expect: [
      { joint: 'hip', side: 'right', start: [38, 62], end: [-22, 0] },
      { joint: 'knee', side: 'right', start: [10, 32], end: [10, 32] },
      { joint: 'trunk', start: [-3, 15], end: [-3, 15] },
      support,
    ],
    Machine: back.Machine,
  }),
  defineDemo({
    id: 'multi_hip_abduction',
    name: { en: 'Standing hip abduction', de: 'Hüftabduktion stehend', fr: 'Abduction de hanche debout', ar: 'إبعاد الفخذ واقفًا' },
    phases: ['open', 'return'],
    tempo: { out: 1.3, hold: 0.45, back: 2 },
    view: 152,
    elevation: 10,
    bounds: [[-0.42, 0, -0.55], [0.85, 1.88, 0.78]],
    works: 'left',
    muscles: { abductors: 1, glutes: 0.6 },
    pose: (k) => ({
      hips: [0, HIP_Y, 0],
      pelvis: { pitch: 3 },
      head: { pitch: 0 },
      legs: {
        left: { flex: 9, abduct: outward(k), bend: 20, ankle: -6 },
        right: { foot: [-0.12, STEP, 0.045], forward: [-0.08, 0, 1], knee: [-0.05, 0.1, 1] },
      },
      arms: {
        left: { hand: [LEFT[0] + RAIL_X, RAIL_Y, 0.25], axis: [0, 0, 1], palm: [-0.2, -1, 0.2], elbow: [0.25, -0.8, -0.7], r: 0.022 },
        right: { hand: [LEFT[0] - RAIL_X, RAIL_Y, 0.25], axis: [0, 0, 1], palm: [0.2, -1, 0.2], elbow: [-0.25, -0.8, -0.7], r: 0.022 },
      },
    }),
    expect: [
      { joint: 'hip_out', side: 'left', start: [0, 14], end: [28, 48] },
      { joint: 'hip_out', side: 'right', start: [-8, 10], end: [-8, 10] },
      { joint: 'trunk', start: [-5, 12], end: [-5, 12] },
      { joint: 'knee', side: 'right', start: [0, 18], end: [0, 18] },
    ],
    Machine: FacingMachine,
  }),
  defineDemo({
    id: 'multi_hip_flexion',
    name: { en: 'Standing hip flexion', de: 'Hüftbeugung stehend', fr: 'Flexion de hanche debout', ar: 'ثني الورك واقفًا' },
    phases: ['raise', 'lower'],
    tempo: { out: 1.3, hold: 0.4, back: 2 },
    view: 24,
    elevation: 10,
    bounds: SIDE_BOUNDS,
    works: 'right',
    muscles: { hip_flexors: 1, quads: 0.4, abs: 0.35 },
    pose: lift.pose,
    expect: [
      { joint: 'hip', side: 'right', start: [-15, 8], end: [48, 72] },
      { joint: 'knee', side: 'right', start: [10, 32], end: [10, 32] },
      { joint: 'trunk', start: [-3, 15], end: [-3, 15] },
      support,
    ],
    Machine: lift.Machine,
  }),
]
