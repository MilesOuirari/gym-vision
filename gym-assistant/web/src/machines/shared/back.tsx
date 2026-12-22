/** Parts shared by the pulldown, row, pullover, shrug and deadlift machines. */
import type { ReactNode } from 'react'
import { addScaled, normalize, sub } from '../../three/vec'
import { type DemoSolve, type MachineDemo, solveDemoPose, type V3 } from '../demo'
import { Beam, Bent, Block, Both, Cable, Cushion, FloorBar, FootPlate, Handle, Pulley, Roller, stackTop, Tube, WeightStack } from '../kit'
import { chestPad } from './body'

/** Seat on a post, standing on the machine's spine beam at x = 0. */
export function SeatOnPost({ top, z, size = [0.36, 0.38], thick = 0.075, post = z, x = 0 }: { top: number; z: number; size?: readonly [number, number]; thick?: number; post?: number; x?: number }) {
  return (
    <group>
      <Cushion at={[x, top, z]} normal={[0, 1, 0]} long={[0, 0, 1]} size={size} thick={thick} name="seat" />
      <Block at={[x, top - thick - 0.03, z]} size={[0.16, 0.035, size[1] * 0.75]} finish="dark" />
      <Beam from={[x, 0.05, post]} to={[x, top - thick - 0.3 * 0.1, post]} w={0.075} d={0.075} />
      <Tube from={[x, top - thick - 0.2, post]} to={[x, top - thick - 0.03, post]} r={0.026} finish="steel" />
      <Tube from={[x + 0.036, top - thick - 0.21, post]} to={[x + 0.085, top - thick - 0.21, post]} r={0.012} finish="red" solid="ignore" />
    </group>
  )
}

/** The pair of rollers that hold the thighs down, on an adjustable stalk that rises between the knees from `foot`. `y` is the middle of the rollers. */
export function ThighRollers({ y, z, foot, r = 0.06, half = 0.25 }: { y: number; z: number; foot: V3; r?: number; half?: number }) {
  return (
    <group>
      <Beam from={foot} to={[0, foot[1] + (y - foot[1]) * 0.55, z]} w={0.055} d={0.055} />
      <Tube from={[0, foot[1] + (y - foot[1]) * 0.4, z]} to={[0, y, z]} r={0.019} finish="steel" />
      <Tube from={[0.028, foot[1] + (y - foot[1]) * 0.47, z]} to={[0.075, foot[1] + (y - foot[1]) * 0.47, z]} r={0.011} finish="red" solid="ignore" />
      <Block at={[0, y, z]} size={[0.05, 0.06, 0.05]} finish="dark" />
      <Both>{(s) => <Roller key={s} from={[s * 0.045, y, z]} to={[s * half, y, z]} r={r} name="thigh roller" />}</Both>
    </group>
  )
}

/** The same rollers held by an arm that slides up and down the tower's upright (z = `post`), leaving the space between the legs free for a low cable. */
export function ThighRollersOnArm({ y, z, post, r = 0.06, half = 0.25 }: { y: number; z: number; post: number; r?: number; half?: number }) {
  return (
    <group>
      <Block at={[0, y + 0.03, post]} size={[0.1, 0.16, 0.095]} finish="dark" />
      <Tube from={[0.045, y + 0.05, post]} to={[0.095, y + 0.05, post]} r={0.012} finish="red" solid="ignore" />
      <Beam from={[0, y, post]} to={[0, y, z]} w={0.045} d={0.05} face={[0, 1, 0]} />
      <Beam from={[0, y - 0.04, post - 0.04]} to={[0, y - 0.015, post - 0.2]} w={0.035} d={0.03} />
      <Both>{(s) => <Roller key={s} from={[s * 0.035, y, z]} to={[s * half, y, z]} r={r} name="thigh roller" />}</Both>
    </group>
  )
}

/** A chest pad on a horizontal arm that reaches it from the upright in front (`post` = z of the upright). */
export function ChestPadOnArm({ hips, pitch, along = 0.36, size = [0.27, 0.36], post, armY }: { hips: V3; pitch: number; along?: number; size?: readonly [number, number]; post: number; armY?: number }) {
  const p = chestPad(hips, pitch, along)
  const back = addScaled(p.at, p.normal, -0.085)
  const y = armY ?? back[1]
  return (
    <group>
      <Cushion {...p} size={size} thick={0.07} name="chest pad" />
      <Block at={addScaled(p.at, p.normal, -0.088)} size={[0.1, 0.16, 0.02]} rot={[pitch, 0, 0]} finish="dark" />
      <Beam from={back} to={[0, y, post]} w={0.055} d={0.055} face={[0, 1, 0]} />
      <Tube from={addScaled(back, normalize(sub([0, y, post], back)), 0.0)} to={[0, y, post]} r={0.02} finish="steel" solid="ignore" />
    </group>
  )
}

/** The long straight bar with drooping ends that hangs from a pulldown pulley, middle at `at`. */
export function PulldownBar({ at, grip, half = 0.58 }: { at: V3; grip: number; half?: number }) {
  const [x, y, z] = at
  return (
    <group>
      <Bent points={[[x - half, y - 0.1, z - 0.02], [x - half + 0.09, y - 0.012, z], [x - half + 0.18, y, z], [x, y, z], [x + half - 0.18, y, z], [x + half - 0.09, y - 0.012, z], [x + half, y - 0.1, z - 0.02]]} r={0.0135} finish="steel" tension={0.3} />
      <Both>{(s) => <group key={s}>
        <Handle from={[x + s * (grip - 0.09), y, z]} to={[x + s * (grip + 0.075), y, z]} />
        <Tube from={[x + s * half, y - 0.1, z - 0.02]} to={[x + s * (half + 0.006), y - 0.107, z - 0.022]} r={0.02} finish="rubber" />
      </group>}</Both>
      <Block at={[x, y + 0.028, z]} size={[0.035, 0.06, 0.03]} finish="dark" />
      <Tube from={[x, y + 0.05, z]} to={[x, y + 0.1, z]} r={0.007} finish="steel" />
    </group>
  )
}

/**
 * Tower of a cable pulldown: stack at the front (z = `stack`), a boom over the seat with the
 * high pulley above z = `line`, a spine on the floor. The figure sits at z ≈ 0 facing the tower.
 */
export function PulldownTower({ line, stack = 0.86, height = 2.2, lift, back = -0.32, children }: {
  line: number; stack?: number; height?: number; lift: (k: number, t: number) => number; back?: number; children?: ReactNode
}) {
  const post = stack - 0.18
  const boom = height + 0.03
  return (
    <group>
      <WeightStack at={[0, stack]} yaw={180} height={height} plates={16} chosen={7} lift={lift} />
      <Beam from={[0, 0.05, post]} to={[0, boom, post]} w={0.08} d={0.07} />
      <Beam from={[0, boom + 0.02, stack + 0.04]} to={[0, boom + 0.02, line - 0.02]} w={0.07} d={0.08} face={[0, 1, 0]} />
      <Beam from={[0, height - 0.42, post]} to={[0, boom - 0.01, post - 0.34]} w={0.05} d={0.05} />
      <Pulley at={[0, boom - 0.075, line + 0.055]} />
      <Both>{(s) => <Beam key={s} from={[s * 0.022, boom, line + 0.055]} to={[s * 0.022, boom - 0.1, line + 0.055]} w={0.008} d={0.05} finish="dark" />}</Both>
      <Pulley at={[0, boom - 0.075, stack - 0.05]} r={0.05} />
      <FloorBar from={[0, back]} to={[0, stack]} />
      <FloorBar from={[-0.3, back]} to={[0.3, back]} />
      <FloorBar from={[-0.36, stack]} to={[0.36, stack]} />
      {children}
    </group>
  )
}
/** The way the cable of a PulldownTower runs, ending at `end(k)`. */
export function HighCable({ line, stack = 0.86, height = 2.2, end }: { line: number; stack?: number; height?: number; end: (k: number, t: number) => V3 }) {
  const y = height + 0.03 - 0.075
  return <Cable path={(k, t) => [[0, stackTop(height), stack], [0, y + 0.05, stack - 0.05], [0, y + 0.055, line + 0.055], [0, y, line], end(k, t)]} />
}

/** A slanted plate for each foot on a bracket: `at` is the left surface point under the foot, `normal` toward the sole. */
export function FootPlates({ at, normal, post, size = [0.15, 0.3] }: { at: V3; normal: V3; post: number; size?: readonly [number, number] }) {
  const n = normalize(normal)
  const long: V3 = [0, n[2] < 0 ? -n[2] : n[2], n[1]]
  return (
    <group>
      <Both>{(s) => <group key={s}>
        <FootPlate at={[s * at[0], at[1], at[2]]} normal={n} long={long} size={size} />
        <Beam from={addScaled([s * at[0], at[1], at[2]], n, -0.03)} to={[s * at[0], at[1] - 0.04, post]} w={0.05} d={0.05} face={[0, 1, 0]} />
      </group>}</Both>
      <Beam from={[-at[0] - 0.03, at[1] - 0.04, post]} to={[at[0] + 0.03, at[1] - 0.04, post]} w={0.06} d={0.06} face={[0, 1, 0]} />
    </group>
  )
}

/** The close double handle ("V") of a low row: two parallel grips `half` from the middle, drawn around the origin; the cable pulls along −Y (local), the grips stand along local Z. */
export function VHandle({ half = 0.055, reach = 0.12 }: { half?: number; reach?: number }) {
  return (
    <group>
      <Both>{(s) => <group key={s}>
        <Handle from={[s * half, 0, -0.06]} to={[s * half, 0, 0.06]} />
        <Bent points={[[s * half, 0, 0.062], [s * half * 0.95, -0.03, 0.055], [0, -reach, 0]]} r={0.0075} finish="steel" tension={0.3} />
        <Bent points={[[s * half, 0, -0.062], [s * half * 0.95, -0.03, -0.055], [0, -reach, 0]]} r={0.0075} finish="steel" tension={0.3} />
      </group>}</Both>
      <Tube from={[0, -reach - 0.012, -0.014]} to={[0, -reach - 0.012, 0.014]} r={0.018} finish="steel" />
    </group>
  )
}

/**
 * Shoulders lifted toward the ears by `lift(k)` metres. The rig has no movable shoulder girdle,
 * so the trunk above the waist is solved that much higher (with its arms on the handles) while
 * hips, legs and head keep their place; the neck shortens and the shoulders rise beside it.
 */
export function shrugging(lift: (k: number) => number, demo: MachineDemo): MachineDemo {
  const solve = (t: number): DemoSolve => {
    const k = demo.drive(t)
    const pose = demo.pose(k, t - Math.floor(t))
    const still = solveDemoPose(pose)
    const up = solveDemoPose({ ...pose, hips: [pose.hips[0], pose.hips[1] + lift(k), pose.hips[2]] })
    const joints = { ...still.joints }
    for (const j of ['left_shoulder', 'right_shoulder', 'left_elbow', 'right_elbow', 'left_wrist', 'right_wrist'] as const) joints[j] = up.joints[j]
    return {
      ...still,
      joints,
      hints: { ...still.hints, elbowAxis: up.hints.elbowAxis, hand: up.hints.hand },
      misses: [...up.misses.filter((m) => m.limb.endsWith('hand')), ...still.misses.filter((m) => m.limb.endsWith('foot'))],
    }
  }
  return { ...demo, solve, animation: { ...demo.animation, solveAt: solve } }
}
