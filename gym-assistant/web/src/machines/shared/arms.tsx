/**
 * Arm machines: working out where elbows and handles are, and the parts they share.
 *
 * Curls and extensions happen in one upright plane per arm, so directions are written as an
 * elevation in that plane: 0 = straight forward, 90 = up, −90 = down, 180 = back.
 */
import type { ReactNode } from 'react'
import { HAND_REACH, handAxes } from '../../three/skeleton'
import { add, addScaled, DEG, type V3 } from '../../three/vec'
import { BODY, CONTACT, turnedDir } from '../demo'
import { Beam, Cable, Cushion, FloorBar, Pivot, Pulley, stackTop, Swing, Tube, WeightStack } from '../kit'
import { SHOULDER_HALF, shouldersOf } from './body'

/** The direction with this elevation in the plane a forearm swings in. */
export const elev = (deg: number): V3 => [0, Math.sin(deg * DEG), Math.cos(deg * DEG)]

/** The left shoulder joint of a seated or standing figure whose back is straight. */
export function leftShoulder(hips: V3, pitch: number): V3 {
  return add(shouldersOf(hips, pitch), [SHOULDER_HALF, 0, 0])
}

/** The middle of a handle held by the LEFT hand at the end of a forearm that leaves `elbow` along `fore`; `flex` bends the wrist toward the palm. */
export function handleOf(elbow: V3, fore: V3, axis: V3, palm: V3, r = 0.016, flex = 0): V3 {
  const h = handAxes('L', fore, axis, palm, flex)
  const o = HAND_REACH.L
  const wrist = addScaled(elbow, fore, BODY.forearm)
  return addScaled(addScaled(addScaled(wrist, h.fingers, o.fingers), h.normal, o.normal + r - 0.012), h.across, o.across)
}

/** An upper arm of this elevation, and what follows from it. */
export function upperArmAt(shoulder: V3, elevation: number): { dir: V3; out: V3; elbow: V3 } {
  const dir = elev(elevation)
  return { dir, out: elev(elevation + 90), elbow: addScaled(shoulder, dir, BODY.upperArm) }
}

/** The sloping pad under both upper arms. It runs from `from` to `to` metres below the shoulder joints, measured along the arms. */
export function ArmPad({ shoulder, elevation, from = 0.15, to = 0.33, width = 0.58, thick = 0.06 }: {
  shoulder: V3; elevation: number; from?: number; to?: number; width?: number; thick?: number
}) {
  const { dir, out } = upperArmAt(shoulder, elevation)
  const at = addScaled(addScaled([0, shoulder[1], shoulder[2]], dir, (from + to) / 2), out, -(CONTACT.upperArm - 0.008))
  return <Cushion at={at} normal={out} long={dir} size={[width, to - from]} thick={thick} name="arm pad" />
}

/** Seat on its adjustable post. `z` is where the post stands. */
export function SeatOnPost({ hips, z = hips[2], size = [0.36, 0.36], forward = 0.04 }: { hips: V3; z?: number; size?: readonly [number, number]; forward?: number }) {
  const top = hips[1] - CONTACT.hipToSeat
  return (
    <group>
      <Cushion at={[0, top, hips[2] + forward]} normal={[0, 1, 0]} long={[0, 0, 1]} size={size} name="seat" />
      <Beam from={[0, 0.05, z]} to={[0, top * 0.62, z]} w={0.08} d={0.08} />
      <Beam from={[0, top * 0.55, z]} to={[0, top - 0.08, z]} w={0.055} d={0.055} finish="steel" />
      <Tube from={[0.04, top * 0.55, z]} to={[0.085, top * 0.55, z]} r={0.012} finish="red" solid="ignore" />
    </group>
  )
}

/** The disc on a lever's shaft that winds up the cable, and the cable over the floor pulley to the stack at the figure's right. */
export function CamDrive({ at, r = 0.085, stack, stackHeight = 1.55, lift, chosen = 5 }: {
  /** Middle of the cam, on the shaft. */
  at: V3; r?: number; stack: readonly [number, number]; stackHeight?: number; lift: (k: number, t: number) => number; chosen?: number
}) {
  const low: V3 = [at[0], 0.14, at[2] + r - 0.04]
  const foot: V3 = [stack[0], 0.14, stack[1] + 0.06]
  return (
    <group>
      <Tube from={add(at, [-0.012, 0, 0])} to={add(at, [0.012, 0, 0])} r={r} finish="accent" segments={40} name="cam" />
      <Tube from={add(at, [-0.016, 0, 0])} to={add(at, [0.016, 0, 0])} r={r * 0.8} finish="dark" solid="ignore" segments={36} />
      <Cable path={() => [[at[0], at[1], at[2] + r], [at[0], 0.14, at[2] + r]]} />
      <Pulley at={low} r={0.04} />
      <Cable path={() => [[at[0], 0.1, at[2] + r - 0.04], [foot[0], 0.1, foot[2]]]} />
      <Pulley at={foot} r={0.04} />
      <Cable path={() => [[stack[0], 0.14, stack[1] + 0.1], [stack[0], stackTop(stackHeight), stack[1] + 0.1]]} />
      <Pulley at={[stack[0], stackTop(stackHeight), stack[1] + 0.05]} r={0.05} />
      <WeightStack at={stack} yaw={90} height={stackHeight} lift={lift} chosen={chosen} />
    </group>
  )
}

/** Two bearings in line with the elbows, held by a bracket that passes under the arm pad. */
export function ElbowBearings({ elbow, x = 0.36, post }: { elbow: V3; x?: number; /** The top of the post that carries the pad. */ post: V3 }) {
  const y = post[1] - 0.02
  return (
    <group>
      <Beam from={[-x, y, post[2]]} to={[x, y, post[2]]} w={0.055} d={0.055} face={[0, 1, 0]} />
      {[1, -1].map((s) => (
        <group key={s}>
          <Beam from={[s * x, y - 0.02, post[2]]} to={[s * x, elbow[1], elbow[2]]} w={0.035} d={0.055} />
          <Pivot at={[s * x, elbow[1], elbow[2]]} r={0.042} width={0.06} />
        </group>
      ))}
    </group>
  )
}

/** A small T-shaped base with two cross feet. */
export function LongBase({ back, front, halfBack = 0.26, halfFront = 0.32, children }: { back: number; front: number; halfBack?: number; halfFront?: number; children?: ReactNode }) {
  return (
    <group>
      <FloorBar from={[0, back]} to={[0, front]} />
      <FloorBar from={[-halfBack, back]} to={[halfBack, back]} />
      <FloorBar from={[-halfFront, front]} to={[halfFront, front]} />
      {children}
    </group>
  )
}


/** How the hand holds the lever: palms up on a cross-bar, palms down on it, or facing each other on upright grips. */
export type Hold = 'under' | 'over' | 'neutral'

/**
 * A rep in which only the elbows move: upper arms resting at `slope`, elbow bend from `start`
 * to `end`. The handle turns about the elbow, so give `turn` to <Swing pivot={elbow}>.
 */
export function elbowRep({ shoulder, slope, start, end, hold, tilt = 0, handleX }: {
  shoulder: V3; slope: number; start: number; end: number; hold: Hold
  /** Degrees the grip is turned in from flat (EZ bar). */
  tilt?: number
  /** How far from the middle the handle is, if not straight in front of the elbow. */
  handleX?: number
}) {
  const { dir, out, elbow } = upperArmAt(shoulder, slope)
  const bend = (k: number): number => start + (end - start) * k
  let inward = 0
  const grip = (b: number): { hand: V3; axis: V3; palm: V3 } => {
    const e = slope + b
    const side = elev(e + 90)
    const c = Math.cos(tilt * DEG), s = Math.sin(tilt * DEG)
    const axis: V3 = hold === 'neutral' ? side : [c, side[1] * s, side[2] * s]
    const palm: V3 = hold === 'neutral' ? [-1, 0, 0] : hold === 'under' ? [-s, side[1] * c, side[2] * c] : [0, -side[1], -side[2]]
    const f = elev(e)
    const fore: V3 = [Math.sin(inward), f[1] * Math.cos(inward), f[2] * Math.cos(inward)]
    return { hand: handleOf(elbow, fore, axis, palm), axis, palm }
  }
  if (handleX !== undefined) for (let i = 0; i < 12; i++) inward += (handleX - grip(start).hand[0]) / 0.34
  return {
    elbow, dir, out,
    /** Elevation of the forearm at the start. */
    fore: slope + start,
    /** Handle centre at the start. */
    grip: grip(start).hand,
    turn: (k: number): number => start - bend(k),
    arms: (k: number) => ({ ...grip(bend(k)), elbow: dir }),
  }
}

/** Sideways: `x` for the left or right copy of a point worked out for the left arm. */
export const at = (x: number, p: V3): V3 => [x, p[1], p[2]]

/**
 * Raising the arms sideways: everything turns about a line through the shoulder joint that
 * points where the chest faces. `away` is how far (degrees) the arm is from hanging.
 */
export function raiseAt(shoulder: V3, front: V3, away: number): { /** along the arm */ along: V3; /** outward, at right angles to it */ out: V3; /** a point `a` along the arm, `o` outward, `f` forward */ p: (a: number, o?: number, f?: number) => V3 } {
  const turn = (d: V3): V3 => turnedDir(d, front, away)
  const hang: V3 = [0, -front[2], front[1]]
  const along = turn(hang)
  const out = turn([1, 0, 0])
  return { along, out, p: (a, o = 0, f = 0) => addScaled(addScaled(addScaled(shoulder, along, a), out, o), front, f) }
}

/** The cams on the two raising shafts and their cables: over a pulley at the top of the middle column and back to a stack behind. */
export function RaiseCams({ shaft, r = 0.07, top, stackZ, angle }: { /** The back end of the left shaft. */ shaft: V3; r?: number; /** Height of the pulley in the middle; also the height of the cable on the stack. */ top: number; stackZ: number; angle: (k: number) => number }) {
  const z = shaft[2]
  return (
    <group>
      {[1, -1].map((s) => (
        <group key={s}>
          <Tube from={[s * shaft[0], shaft[1], z + 0.05]} to={[s * shaft[0], shaft[1], z - 0.02]} r={0.018} finish="steel" solid="ignore" />
          <Swing pivot={[s * shaft[0], shaft[1], z]} axis={[0, 0, 1]} angle={(k) => s * angle(k)}>
            <Tube from={[s * shaft[0], shaft[1], z - 0.012]} to={[s * shaft[0], shaft[1], z + 0.012]} r={r} finish="accent" segments={36} name="cam" />
            <Tube from={[s * (shaft[0] + r * 0.55), shaft[1], z - 0.016]} to={[s * (shaft[0] + r * 0.55), shaft[1], z + 0.016]} r={0.011} finish="steel" solid="ignore" />
          </Swing>
          <Cable path={() => [[s * (shaft[0] - r * 0.7), shaft[1] + r * 0.7, z], [s * 0.035, top + 0.03, z]]} />
          <Pulley at={[s * 0.03, top, z]} axis={[0, 0, 1]} r={0.032} />
        </group>
      ))}
      <Cable path={() => [[0, top, z], [0, top, stackZ + 0.03]]} />
      <Pulley at={[0, top - 0.04, stackZ + 0.03]} r={0.04} />
    </group>
  )
}
