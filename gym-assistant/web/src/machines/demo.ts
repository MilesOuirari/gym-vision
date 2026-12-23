/**
 * A machine demonstration: one movement, done on one piece of equipment.
 *
 * The machine leads. Its lever, sled or cable follows its own true path, and the hands and
 * feet are solved onto the handles and plates, so they can never drift apart. Everything is
 * written in one space: metres, x to the figure's LEFT, y up from the floor, z where it faces.
 *
 * See AUTHORING.md in this folder.
 */
import type { ComponentType } from 'react'
import type { JointName, MuscleId } from '../contracts/body'
import type { Localized } from '../contracts/catalogue'
import type { RigPose } from '../contracts/figure'
import { FOOT } from '../three/body/proportions'
import {
  type AuthoredAnimation, BODY, bendAngle, easeInOut, type FootHint, type GirdleHint, type Grip, type HandHint, reach, type RigSolve,
  solveRig, STANDING_HIP,
} from '../three/rig'
import { HAND_REACH, handAxes } from '../three/skeleton'
import {
  add, addScaled, apply, clamp, cross, DEG, distance, dot, length, mid, normalize, perpendicular, rotation, scale, sub, type V3,
} from '../three/vec'

export type { V3 }

// ---------------------------------------------------------------- how a pose is written

/** A hand on a handle. Written for the LEFT hand; the right one is its mirror image. */
export interface HandOn {
  /** Centre of the handle, where the hand closes around it. */
  hand: V3
  /** The line the handle runs along (either way round). */
  axis: V3
  /** Roughly where the palm faces: [0,0,1] when pressing forward, [0,0,-1] when pulling toward you. */
  palm: V3
  /** Which way the elbow points, seen from the shoulder. Default: down, a little out and back. */
  elbow?: V3
  /** Radius of the handle (default 0.016). */
  r?: number
  curl?: Grip
  /** Wrist bend in degrees: + brings the hand toward its palm side, − back. Default 0. */
  flex?: number
  /** Fingers from 0 open to 1 closed, for a hand that opens and closes; overrides `curl`. */
  close?: number
  /**
   * The hand bears weight flat on a surface instead of holding a handle: where the fingers point.
   * `hand` is then the point of the surface under the palm and `palm` faces the surface.
   */
  flat?: V3
  /** Set by defineDemo: a hand keeps its side of the handle through the whole rep. */
  thumb?: 1 | -1
}
/** An arm not holding the machine, by joint angles (same meaning as in the rig). */
export interface ArmFree { flex?: number; abduct?: number; rotate?: number; bend?: number; axis?: V3; palm?: V3; curl?: Grip; thumb?: 1 | -1 }

/** A foot on a floor, plate or pedal. Written for the LEFT foot. */
export interface FootOn {
  /** The point of the surface under the foot. */
  foot: V3
  /** Which part of the sole that point is under (default the middle). */
  at?: 'mid' | 'ball' | 'heel'
  /** Out of the surface, toward the foot (default straight up). */
  up?: V3
  /** Heel to toe (default forward). */
  forward?: V3
  /**
   * Heel off the surface while the ball and toes stay on it: degrees, or 'free' to let it come up by
   * itself when the shin leans further than an ankle can bend (deep lunges, stairs, pushing a sled).
   */
  heel?: number | 'free'
  /** Which way the knee points, seen from the hip. Default: forward and a little out and up. */
  knee?: V3
}
/** A leg by joint angles; `ankle` + points the toes down, 0 is a right angle to the shin. */
export interface LegFree { flex?: number; abduct?: number; rotate?: number; bend?: number; ankle?: number }

export type Arm = HandOn | ArmFree
export type Leg = FootOn | LegFree
export interface Turn { pitch?: number; roll?: number; yaw?: number }

export interface Girdle { up?: number; back?: number }

export interface DemoPose {
  /** The point midway between the hip joints. */
  hips: V3
  /** Whole body from the pelvis up: pitch + leans forward, − leans back (−90 lies on the back). */
  pelvis?: Turn
  /** Chest relative to the pelvis. */
  spine?: Turn
  head?: { pitch?: number; yaw?: number }
  /**
   * Shoulder blades, metres from rest: `up` + shrugs, − pulls the shoulders down; `back` + squeezes the
   * blades together, − lets them reach forward. Natural ranges: up −0.03 … 0.07, back −0.04 … 0.04.
   */
  girdle?: Girdle | { left: Girdle; right: Girdle }
  /** One entry for both (mirrored), or each its own. An own right entry is written in real coordinates. */
  arms?: Arm | { left: Arm; right: Arm }
  legs?: Leg | { left: Leg; right: Leg }
}

// ---------------------------------------------------------------- handy sizes

/** Distances from the skeleton to the skin, for putting pads where the body meets them (measured on the mesh). */
export const CONTACT = {
  /** Hip joints above a seat when sitting. */
  hipToSeat: 0.072,
  /** Hip joints in front of a back pad (buttocks touching). */
  hipToBack: 0.08,
  /** Shoulder line in front of a back pad. */
  shoulderToBack: 0.11,
  /** Hip joints behind a pad under the front of the hips. */
  hipToFront: 0.125,
  /** Shoulder line behind a pad under the chest. */
  chestToPad: 0.13,
  /** Ear line in front of a head pad. */
  headToBack: 0.095,
  /** Shin bone just above the ankle to its front / its back; add the roller's radius. */
  shinFront: 0.028,
  shinBack: 0.043,
  /** The same at mid-shin (calf side). */
  calf: 0.068,
  /** Middle of the thigh bone to its top, underside and sides. */
  thighTop: 0.112,
  thighBottom: 0.055,
  thighSide: 0.065,
  /** Knee joint to the front of the kneecap, top of a bent knee, and side. */
  kneeFront: 0.042,
  kneeTop: 0.062,
  kneeSide: 0.05,
  /** Upper arm bone to the skin at its back (triceps) and outer side. */
  upperArm: 0.058,
  upperArmSide: 0.05,
  forearm: 0.036,
  elbow: 0.035,
} as const
export { BODY, STANDING_HIP }

// ---------------------------------------------------------------- moving along true paths

/** `p` turned by `degrees` about the axis through `pivot` (right-handed: about +x, forward (+z) turns down). */
export function turned(p: V3, pivot: V3, axis: V3, degrees: number): V3 {
  return add(pivot, apply(rotation(normalize(axis), degrees * DEG), sub(p, pivot)))
}
/** A direction turned by `degrees` about an axis. */
export const turnedDir = (d: V3, axis: V3, degrees: number): V3 => apply(rotation(normalize(axis), degrees * DEG), d)
export const mixV = (a: V3, b: V3, k: number): V3 => [a[0] + (b[0] - a[0]) * k, a[1] + (b[1] - a[1]) * k, a[2] + (b[2] - a[2]) * k]
export const lerpN = (a: number, b: number, k: number): number => a + (b - a) * k
export const mirrorX = (v: V3): V3 => [-v[0], v[1], v[2]]
/** Where the left hip / shoulder joint is for a pose, useful for placing pivots: the knee of a seated leg, the elbow on a pad. */
export function jointsOf(p: DemoPose): RigSolve['joints'] { return solveDemoPose(p).joints }

// ---------------------------------------------------------------- the solver

export interface Miss { limb: string; cm: number }
export type DemoSolve = RigSolve & { misses: Miss[] }

const isHand = (a: Arm): a is HandOn => 'hand' in a
const isFoot = (l: Leg): l is FootOn => 'foot' in l
const flipArm = (a: Arm): Arm => isHand(a)
  ? { ...a, hand: mirrorX(a.hand), axis: mirrorX(a.axis), palm: mirrorX(a.palm), elbow: a.elbow && mirrorX(a.elbow), flat: a.flat && mirrorX(a.flat) }
  : { ...a, axis: a.axis && mirrorX(a.axis), palm: a.palm && mirrorX(a.palm) }
const flipLeg = (l: Leg): Leg => isFoot(l)
  ? { ...l, foot: mirrorX(l.foot), up: l.up && mirrorX(l.up), forward: l.forward && mirrorX(l.forward), knee: l.knee && mirrorX(l.knee) }
  : l
export const bothArms = (a: DemoPose['arms']): { left: Arm; right: Arm } => !a ? { left: {}, right: {} } : 'left' in a ? a : { left: a, right: flipArm(a) }
export const bothLegs = (l: DemoPose['legs']): { left: Leg; right: Leg } => !l ? { left: {}, right: {} } : 'left' in l ? l : { left: l, right: flipLeg(l) }

/** Height of the ball joint above the sole, about which the heel lifts. */
const BALL_UP = 0.02
/** How far an ankle bends (degrees) before a free heel leaves the floor. */
const ANKLE_FREE = 32
const SOLE = { mid: (FOOT.ball - FOOT.heelBack * 0.6) / 2, ball: FOOT.ball, heel: -FOOT.heelBack * 0.6 } as const

/** Height of the wrist joint over a surface the hand lies flat on. */
const FLAT_WRIST = 0.025

type Joints = Record<JointName, V3>

export function solveDemoPose(p: DemoPose): DemoSolve {
  const arms = bothArms(p.arms)
  const legs = bothLegs(p.legs)
  const armFk = (a: Arm) => (isHand(a) ? {} : { flex: a.flex, abduct: a.abduct, rotate: a.rotate })
  const legFk = (l: Leg) => (isFoot(l) ? {} : { flex: l.flex, abduct: l.abduct, rotate: l.rotate })
  const pose: RigPose = {
    root: { x: p.hips[0], y: p.hips[1] - STANDING_HIP, z: p.hips[2] },
    pelvis: p.pelvis, spine: p.spine, head: p.head,
    leftShoulder: armFk(arms.left), rightShoulder: armFk(arms.right),
    leftElbow: isHand(arms.left) ? 0 : arms.left.bend, rightElbow: isHand(arms.right) ? 0 : arms.right.bend,
    leftHip: legFk(legs.left), rightHip: legFk(legs.right),
    leftKnee: isFoot(legs.left) ? 0 : legs.left.bend, rightKnee: isFoot(legs.right) ? 0 : legs.right.bend,
  }
  const s = solveRig(pose, { ground: 'none' })
  const j = s.joints as Joints
  const misses: Miss[] = []
  let girdle: DemoSolve['hints']['girdle']
  if (p.girdle) {
    const both = 'left' in p.girdle ? p.girdle : { left: p.girdle, right: p.girdle }
    const shift = (g: Girdle, sx: number): GirdleHint => {
      const up = g.up ?? 0
      const back = g.back ?? 0
      const c = s.chest
      // squeezing the blades also draws the shoulders a little toward the spine; reaching spreads them round
      const x = -sx * (Math.abs(back) * 0.3 + Math.max(0, up) * 0.12)
      return { up, back, offset: [c[0] * x + c[3] * up - c[6] * back, c[1] * x + c[4] * up - c[7] * back, c[2] * x + c[5] * up - c[8] * back] }
    }
    girdle = { left: shift(both.left, 1), right: shift(both.right, -1) }
    for (const side of ['left', 'right'] as const) for (const n of ['shoulder', 'elbow', 'wrist'] as const) j[`${side}_${n}`] = add(j[`${side}_${n}`], girdle[side].offset)
  }
  const hand: { left?: HandHint; right?: HandHint } = {}
  const foot: { left?: FootHint; right?: FootHint } = {}
  const elbowAxis = { ...s.hints.elbowAxis }
  const kneeAxis = { ...s.hints.kneeAxis }

  for (const side of ['left', 'right'] as const) {
    const sx = side === 'left' ? 1 : -1
    const S = side === 'left' ? 'L' : 'R'
    const a = arms[side]
    const shoulder = j[`${side}_shoulder`]
    if (isHand(a)) {
      const pole = add(shoulder, normalize(a.elbow ?? [0.35 * sx, -1, -0.3]))
      const palm = normalize(a.palm)
      const off = HAND_REACH[S]
      let wrist = addScaled(a.hand, normalize(sub(a.hand, shoulder)), -BODY.grip)
      let r = reach(shoulder, pole, wrist, BODY.upperArm, BODY.forearm)
      if (a.flat) {
        wrist = addScaled(addScaled(a.hand, palm, -FLAT_WRIST), perpendicular(a.flat, palm, [0, 0, 1]), -off.fingers)
        r = reach(shoulder, pole, wrist, BODY.upperArm, BODY.forearm)
      } else for (let i = 0; i < 14; i++) {
        const h = handAxes(S, normalize(sub(r.end, r.mid)), a.axis, palm, a.flex, a.thumb)
        const next = addScaled(addScaled(addScaled(a.hand, h.fingers, -off.fingers), h.normal, -(off.normal + (a.r ?? 0.016) - 0.012)), h.across, -off.across)
        wrist = [(wrist[0] + next[0]) / 2, (wrist[1] + next[1]) / 2, (wrist[2] + next[2]) / 2]
        r = reach(shoulder, pole, wrist, BODY.upperArm, BODY.forearm)
      }
      const off2 = distance(r.end, wrist)
      if (off2 > 0.004) misses.push({ limb: `${side}_hand`, cm: Math.round(off2 * 1000) / 10 })
      j[`${side}_elbow`] = r.mid
      j[`${side}_wrist`] = r.end
      const upper = sub(r.mid, shoulder)
      const hinge = cross(upper, sub(r.end, r.mid))
      elbowAxis[side] = length(hinge) > 2e-3 ? normalize(hinge) : perpendicular(cross(upper, sub(pole, shoulder)), normalize(upper))
      hand[side] = { axis: normalize(a.axis), palm, curl: a.curl, flex: a.flex, close: a.close, thumb: a.thumb, flat: a.flat }
    } else if (a.palm) {
      hand[side] = { axis: normalize(a.axis ?? [0, 0, 1]), palm: normalize(a.palm), curl: a.curl ?? 'relaxed', thumb: a.thumb }
    }

    const l = legs[side]
    const hip = j[`${side}_hip`]
    if (isFoot(l)) {
      const up = normalize(l.up ?? [0, 1, 0])
      const forward = perpendicular(l.forward ?? [0, 0, 1], up, [0, 0, 1])
      const ball = addScaled(addScaled(l.foot, forward, FOOT.ball - SOLE[l.at ?? 'mid']), up, BALL_UP)
      /** The foot with its heel up by so many degrees, turned about the ball. */
      const lifted = (deg: number): { forward: V3; up: V3; ankle: V3 } => {
        const c = Math.cos(deg * DEG), n = Math.sin(deg * DEG)
        const f = addScaled(scale(forward, c), up, -n)
        const u = addScaled(scale(up, c), forward, n)
        return { forward: f, up: u, ankle: addScaled(addScaled(ball, u, FOOT.ankleHeight - BALL_UP), f, -FOOT.ball) }
      }
      let heel = typeof l.heel === 'number' ? l.heel : 0
      let placed = lifted(heel)
      const pole = add(hip, normalize(l.knee ?? [0.12 * sx, 0.3, 1]))
      let r = reach(hip, pole, placed.ankle, BODY.thigh, BODY.shin)
      if (l.heel === 'free') for (let i = 0; i < 12; i++) {
        const bent = Math.asin(clamp(dot(placed.forward, normalize(sub(r.mid, r.end))), -1, 1)) / DEG
        heel = clamp(heel + (bent - ANKLE_FREE) * 0.8, 0, 70)
        placed = lifted(heel)
        r = reach(hip, pole, placed.ankle, BODY.thigh, BODY.shin)
      }
      const ankle = placed.ankle
      const off = distance(r.end, ankle)
      if (off > 0.004) misses.push({ limb: `${side}_foot`, cm: Math.round(off * 1000) / 10 })
      j[`${side}_knee`] = r.mid
      j[`${side}_ankle`] = r.end
      const thigh = sub(r.mid, hip)
      const hinge = cross(thigh, sub(r.end, r.mid))
      kneeAxis[side] = length(hinge) > 2e-3 ? normalize(hinge) : perpendicular(cross(sub(pole, hip), thigh), normalize(thigh))
      foot[side] = heel > 0 ? { forward: placed.forward, up: placed.up, toes: forward } : { forward, up }
    } else {
      // A free foot: at `ankle` to the shin (default a relaxed, slightly pointed foot).
      const shinUp = normalize(sub(j[`${side}_knee`], j[`${side}_ankle`]))
      const front = normalize(cross(kneeAxis[side] as V3, shinUp))
      const an = (l.ankle ?? 15) * DEG
      foot[side] = {
        forward: normalize(add(scale(front, Math.cos(an)), scale(shinUp, -Math.sin(an)))),
        up: normalize(add(scale(shinUp, Math.cos(an)), scale(front, Math.sin(an)))),
      }
    }
  }
  return { ...s, joints: j, hints: { elbowAxis, kneeAxis, hand, foot, girdle, torso: s.hints.torso }, misses }
}

// ---------------------------------------------------------------- what is measured

export type Measure = 'knee' | 'elbow' | 'hip' | 'shoulder' | 'shoulder_out' | 'trunk' | 'spine' | 'ankle' | 'hip_out' | 'twist' | 'wrist' | 'fingers' | 'blades_up' | 'blades_back'

/**
 * Joint angles of a solved pose, in degrees, for checking that the right joints move.
 *  knee, elbow   bend: 0 straight
 *  hip           thigh against trunk: 0 standing straight, 90 sitting
 *  shoulder      upper arm against trunk: 0 hanging at the side, 90 horizontal, 180 overhead
 *  shoulder_out  how far the upper arm points out to its own side rather than forward/down: −90 across … 90 straight out
 *  trunk         hips-to-shoulders line from vertical: + forward, − back
 *  spine         bend of the back: + rounded forward, − arched
 *  ankle         + toes pointed down, 0 right angle, − toes pulled up
 *  hip_out       thigh out to its own side from the body's midline
 *  twist         shoulders turned against the hips: + to the left
 *  wrist         hand bent toward its palm side (as given by `flex`), only for a hand on a handle
 *  blades_up, blades_back  shoulder blades lifted / squeezed together, in CENTIMETRES (as given by `girdle`)
 *  fingers       how far closed, 0 open … 100 a full grip (as given by `close`)
 */
export function measure(s: RigSolve, m: Measure, side: 'left' | 'right' = 'left'): number {
  const j = s.joints as Joints
  const sx = side === 'left' ? 1 : -1
  const hips = mid(j.left_hip, j.right_hip)
  const g = s.hints.girdle
  const shoulders = g ? mid(sub(j.left_shoulder, g.left.offset), sub(j.right_shoulder, g.right.offset)) : mid(j.left_shoulder, j.right_shoulder)
  const down = normalize(sub(hips, shoulders))
  const thigh = normalize(sub(j[`${side}_knee`], j[`${side}_hip`]))
  const upper = normalize(sub(j[`${side}_elbow`], j[`${side}_shoulder`]))
  const angle = (a: V3, b: V3): number => Math.acos(clamp(dot(a, b), -1, 1)) / DEG
  const col = (r: RigSolve['pelvis'], c: number): V3 => [r[c * 3], r[c * 3 + 1], r[c * 3 + 2]]
  switch (m) {
    case 'knee': return bendAngle(j[`${side}_hip`], j[`${side}_knee`], j[`${side}_ankle`])
    case 'elbow': return bendAngle(j[`${side}_shoulder`], j[`${side}_elbow`], j[`${side}_wrist`])
    case 'hip': return angle(thigh, scale(col(s.pelvis, 1), -1)) * (dot(thigh, col(s.pelvis, 2)) < 0 ? -1 : 1)
    case 'shoulder': return angle(upper, down)
    case 'shoulder_out': return Math.asin(clamp(dot(upper, scale(col(s.chest, 0), sx)), -1, 1)) / DEG
    case 'trunk': {
      const u = scale(down, -1)
      return angle(u, [0, 1, 0]) * (dot(u, col(s.pelvis, 2)) >= 0 && u[2] >= 0 ? 1 : -1)
    }
    case 'spine': return Math.atan2(dot(col(s.chest, 1), col(s.pelvis, 2)), dot(col(s.chest, 1), col(s.pelvis, 1))) / DEG
    case 'hip_out': return Math.asin(clamp(dot(thigh, scale(col(s.pelvis, 0), sx)), -1, 1)) / DEG
    case 'twist': return Math.atan2(dot(col(s.chest, 2), col(s.pelvis, 0)), dot(col(s.chest, 2), col(s.pelvis, 2))) / DEG
    case 'blades_up': return (g?.[side].up ?? 0) * 100
    case 'blades_back': return (g?.[side].back ?? 0) * 100
    case 'wrist': return s.hints.hand?.[side]?.flex ?? 0
    case 'fingers': return (s.hints.hand?.[side]?.close ?? 1) * 100
    case 'ankle': {
      const f = s.hints.foot?.[side]
      const shinUp = normalize(sub(j[`${side}_knee`], j[`${side}_ankle`]))
      return f ? -Math.asin(clamp(dot(f.forward, shinUp), -1, 1)) / DEG : 0
    }
  }
}

/** The joint must be within these degrees at the start and at the turning point of the rep. */
export interface Expect {
  joint: Measure
  side?: 'left' | 'right'
  /** [least, most] at the start. */
  start: readonly [number, number]
  /** [least, most] at the turning point (for a cycle: at t = 0.5). */
  end: readonly [number, number]
}

// ---------------------------------------------------------------- the demonstration

/** What the two halves of a rep are called on screen (translated in i18n). */
export type PhaseWord =
  | 'push' | 'pull' | 'press' | 'curl' | 'raise' | 'lower' | 'return' | 'extend' | 'open' | 'close' | 'drive' | 'twist'
  | 'crunch' | 'stand' | 'step' | 'row' | 'swing' | 'throw' | 'catch' | 'hold' | 'slam' | 'climb' | 'run' | 'walk' | 'pedal'
  | 'jump' | 'roll' | 'punch' | 'squeeze' | 'release' | 'sit' | 'lift' | 'glide' | 'balance' | 'load' | 'reach'

export interface DemoSpec {
  /** Unique within the equipment, e.g. 'chest_press'. */
  id: string
  /** Name of the movement shown. */
  name: Localized
  /** Seconds for the working half, the pause, the way back, and the pause before the next rep. Slow and controlled is right for strength. */
  tempo?: { out: number; hold?: number; back: number; rest?: number }
  /** Instead of `tempo`: a continuous cycle (cycling, running) of this many seconds; `k` is then the same as `t`. */
  cycle?: number
  /** What the working half and the way back are called. A cycle uses only the first. */
  phases: readonly [PhaseWord, PhaseWord] | readonly [PhaseWord]
  /** Where the camera starts: 0 front, 90 the figure's left side, 180 behind. */
  view: number
  /** Camera height angle, degrees (default 9). */
  elevation?: number
  /** The room machine and body take, metres: lowest corner and highest corner. Everything must stay in view. */
  bounds: readonly [V3, V3]
  /** What the camera frames instead of `bounds`, for work done by a small part of the body (a hand gripper). */
  frame?: readonly [V3, V3]
  /** How hard each muscle works, 0..1; the main movers 1. */
  muscles: Readonly<Partial<Record<MuscleId, number>>>
  /** For one-sided exercises: only this side's muscles light up fully. */
  works?: 'left' | 'right'
  /** The body at k (0 start … 1 turning point) and t (0..1 of the whole rep). */
  pose: (k: number, t: number) => DemoPose
  /** The joints that must move, and between which angles. Written from how the exercise is taught, not from what the pose gives. */
  expect: readonly Expect[]
  /** false: do not draw the path of the hands or feet, where it would only clutter (default true). */
  path?: boolean
  /** The equipment, drawn with the parts in kit.tsx. */
  Machine: ComponentType
}

export interface MachineDemo extends DemoSpec {
  animation: AuthoredAnimation
  /** Where in the movement the rep is at time t: 0 start … 1 turning point (a cycle: t itself). */
  drive: (t: number) => number
  solve: (t: number) => DemoSolve
  /** t of the turning point. */
  peakT: number
}

export function defineDemo(spec: DemoSpec): MachineDemo {
  const { out = 1.3, hold = 0.35, back = 1.9, rest = 0.35 } = spec.tempo ?? {}
  const total = spec.cycle ?? out + hold + back + rest
  const drive = spec.cycle
    ? (t: number): number => t - Math.floor(t)
    : (t: number): number => {
      const s = (t - Math.floor(t)) * total
      if (s < out) return easeInOut(s / out)
      if (s < out + hold) return 1
      if (s < out + hold + back) return 1 - easeInOut((s - out - hold) / back)
      return 0
    }
  // A hand does not turn round on its handle in the middle of a rep: which way it sits is decided
  // once, by how well each way agrees with `palm` over the whole rep.
  let sits: { left?: 1 | -1; right?: 1 | -1 } | null = null
  const settle = (): NonNullable<typeof sits> => {
    const sum = { left: 0, right: 0 }
    for (let i = 0; i < 16; i++) {
      const s = solveDemoPose(spec.pose(drive(i / 16), i / 16))
      for (const side of ['left', 'right'] as const) {
        const h = s.hints.hand?.[side]
        if (!h || h.flat) continue
        const fore = normalize(sub(s.joints[`${side}_wrist`] as V3, s.joints[`${side}_elbow`] as V3))
        sum[side] += dot(handAxes(side === 'left' ? 'L' : 'R', fore, h.axis, h.palm, 0, 1).normal, h.palm)
      }
    }
    return { left: sum.left >= 0 ? 1 : -1, right: sum.right >= 0 ? 1 : -1 }
  }
  const poseAt = (t: number): DemoPose => {
    const pose = spec.pose(drive(t), t - Math.floor(t))
    if (!pose.arms) return pose
    sits ??= settle()
    const arms = bothArms(pose.arms)
    return { ...pose, arms: { left: { ...arms.left, thumb: sits.left }, right: { ...arms.right, thumb: sits.right } } }
  }
  let lastT = NaN
  let last: DemoSolve | null = null
  const solve = (t: number): DemoSolve => {
    if (last && t === lastT) return last
    last = solveDemoPose(poseAt(t))
    lastT = t
    return last
  }
  const animation: AuthoredAnimation = {
    id: spec.id,
    durationMs: total * 1000,
    viewAngle: spec.view,
    keyframes: [{ t: 0, pose: {} }, { t: 1, pose: {} }],
    muscles: spec.muscles,
    solveAt: solve,
  }
  const peakT = spec.cycle ? 0.5 : (out + hold / 2) / total
  return { ...spec, animation, drive, solve, peakT }
}

/** Two legs (or arms) half a turn apart, for pedalling, stepping and running. */
export const opposite = (t: number): number => (t + 0.5) % 1
