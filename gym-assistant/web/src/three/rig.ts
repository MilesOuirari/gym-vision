/**
 * The rig: turns a pose written as joint angles (RigPose) into joint positions (Pose3D).
 * Pure functions, no React and no three.js.
 *
 * ── Conventions ──────────────────────────────────────────────────────────────────────────
 * Space: x to the figure's LEFT, y up, z FORWARD (where it faces). Metres. Floor is y = 0.
 * All angles are degrees. The neutral pose is standing upright, legs straight, arms hanging.
 *
 *   root.x/y/z       pelvis moved left / up / forward from where it is when standing.
 *                    With `ground: 'feet'` (the default) y is ignored: the feet set the height.
 *   pelvis.pitch     + whole body leans FORWARD (head moves toward +z). 90 = face down.
 *   pelvis.roll      + whole body leans to its LEFT.
 *   pelvis.yaw       + whole body turns to its LEFT.
 *   spine.pitch/roll/yaw   the same three, for the chest relative to the pelvis
 *                    (+pitch = bend forward / crunch, − = arch back).
 *   head.pitch       + chin toward the chest;  head.yaw  + turn to the left.
 *   shoulder.flex    + arm raised FORWARD: 0 hanging, 90 pointing forward, 180 overhead; − = back.
 *   shoulder.abduct  + arm moved away from the body's midline, each arm to its own side.
 *                    Applied after flex: flex 0 / abduct 90 is a T; flex 90 / abduct 30 points
 *                    forward and 30° outward (a wide push-up, a chest fly opening).
 *                    Going overhead sideways (abduct past 90, as in a lat pull-down) flex tilts
 *                    the arm the opposite way: use a small NEGATIVE flex to bring it forward.
 *   shoulder.rotate  + twists the upper arm so a bent forearm swings OUTWARD (external rotation).
 *                    With the arm out to the side and the elbow bent 90, rotate 90 points the
 *                    forearm straight up (the start of a shoulder press).
 *   elbow            0 straight … 150 fully bent. The forearm closes toward the front of the arm.
 *   hip.flex         + thigh raised FORWARD; − = behind the body.
 *   hip.abduct       + thigh out to its own side (after flex: flex 90 / abduct 20 = a squat with the knees out).
 *   hip.rotate       + knee (and foot) turned OUTWARD.
 *   knee             0 straight … 150 fully bent. The shin folds backward.
 *   ankle            + toes pointed DOWN. Leave it out and the foot lies flat on the floor by
 *                    itself whenever the ankle can manage it (and rises on the toes when not).
 *
 * See data/exercises/AUTHORING.md for a worked example.
 */
import type { JointName, Pose3D } from '../contracts/body'
import type { ExerciseAnimation, HipAngles, RigPose, ShoulderAngles } from '../contracts/figure'
import { BIND, FOOT } from './body/proportions'
import { flatAnkle, soleDrop, solePoints } from './foot'
import {
  DEG, type M3, type V3, add, addScaled, apply, axisX, axisY, axisZ, clamp, cross, distance, dot, fromAxes, length, mid, mulM,
  normalize, perpendicular, rotX, rotY, rotZ, rotation, scale, sub,
} from './vec'

// ---------------------------------------------------------------- proportions (from the body mesh)

const d3 = (a: readonly number[], b: readonly number[]): number => Math.hypot(a[0] - b[0], a[1] - b[1], a[2] - b[2])
const bindHipMid = mid(BIND.hip.L, BIND.hip.R)
const bindShoulderMid = mid(BIND.shoulder.L, BIND.shoulder.R)

/** Sizes of the figure in metres. Taken from the body mesh so the drawn body never stretches. */
export const BODY = {
  ankleHeight: FOOT.ankleHeight,
  shin: d3(BIND.knee.L, BIND.ankle.L),
  thigh: d3(BIND.hip.L, BIND.knee.L),
  hipHalf: BIND.hip.L[0],
  /** Hip centre to the point in the lower back where the spine bends. */
  spineLow: 0.15,
  /** That point to the midpoint between the shoulders: up, forward. */
  spineHigh: [bindShoulderMid[1] - bindHipMid[1] - 0.15, bindShoulderMid[2] - bindHipMid[2]] as const,
  shoulderHalf: BIND.shoulder.L[0],
  upperArm: d3(BIND.shoulder.L, BIND.elbow.L),
  forearm: d3(BIND.elbow.L, BIND.wrist.L),
  /** From the wrist to the middle of a closed hand. */
  grip: 0.085,
  /** Shoulder midpoint to the base of the neck, and on to the joint under the skull. */
  neckBase: sub(BIND.neck[0], bindShoulderMid),
  headJoint: sub(BIND.head, BIND.neck[0]),
  nose: sub(BIND.nose, BIND.head),
  eye: sub(BIND.eye.L, BIND.head),
  ear: sub(BIND.ear.L, BIND.head),
  headTop: sub(BIND.headTop, BIND.head),
} as const

/** The trunk's own directions when standing straight: `up` runs from between the hips to between the shoulders. */
const TRUNK_REST: M3 = (() => {
  const x: V3 = [1, 0, 0]
  const z = normalize(cross(x, sub(bindShoulderMid, bindHipMid)))
  return fromAxes(x, cross(z, x), z)
})()

/** Height of the hip joints when standing straight. */
export const STANDING_HIP = BODY.ankleHeight + BODY.shin + BODY.thigh

/** How high a joint sits above the floor when that part of the body rests on it. */
export const REST_HEIGHT = { hands: 0.05, elbows: 0.045, shoulders: 0.1, hips: 0.1 } as const

// ---------------------------------------------------------------- authoring extras

export type Grip = 'relaxed' | 'neutral' | 'overhand' | 'underhand' | 'open' | 'fist'
export type Limb = 'left_hand' | 'right_hand' | 'left_foot' | 'right_foot'

/**
 * An ExerciseAnimation plus optional notes for the rig. They are optional and an animation
 * without them is still valid; they exist so authors do not have to do trigonometry.
 */
export interface AuthoredAnimation extends ExerciseAnimation {
  /** 'feet' (default): the figure is lowered or raised until its lowest foot is on the floor. 'none': root.y is used as written. */
  ground?: 'feet' | 'none'
  /** Which foot keeps its place on the floor: 'both' (default, the point between the ankles), 'left', 'right', or 'none' to use root.x/z as written. */
  plant?: 'both' | 'left' | 'right' | 'none'
  /** A second part of the body that rests on the floor: the whole body is tipped about the feet until it does (push-ups: 'hands', forearm plank: 'elbows', glute bridge: 'shoulders', sit-ups: 'hips'). */
  rest?: 'hands' | 'elbows' | 'shoulders' | 'hips'
  /** Height of the surface that part rests on, if not the floor (hands on a bench: 0.45). */
  restHeight?: number
  /** Hands or feet that must not slide: they are held exactly where the first keyframe puts them, bending the elbow or knee as needed. */
  pin?: ReadonlyArray<Limb>
  /**
   * How the hands hold. On a bar or a pair of handles held across the body: 'overhand'
   * (thumbs toward each other: presses, pull-downs, rows, deadlifts) or 'underhand' (thumbs
   * out: curls). 'neutral': palms toward the body with the arm hanging (hammer grip, lateral
   * raises, carrying). 'fist', 'open' (flat hand), or 'relaxed' (default).
   */
  grip?: Grip
  /** Works out the whole body for a moment of the rep; used by machine demonstrations (src/machines) instead of the keyframes. */
  solveAt?: (t: number) => RigSolve
}

/** How one hand holds a handle: used instead of `grip` when the machine says exactly where its handle is. */
export interface HandHint {
  /** The line the handle runs along. */
  axis: V3
  /** Roughly where the palm faces. */
  palm: V3
  /** How closed the fingers are (default closed). */
  curl?: Grip
  /** Wrist bend in degrees: + brings the hand toward its palm side, − back. Default 0. */
  flex?: number
  /** Fingers from 0 open to 1 closed, for a hand that opens and closes; overrides `curl`. */
  close?: number
  /** Which way along `axis` the hand sits, +1 or −1. Without it `palm` decides at each moment by itself. */
  thumb?: 1 | -1
  /** The hand holds nothing but lies flat on a surface, bearing weight: where its fingers point. `palm` faces the surface. */
  flat?: V3
}

/** Where a shoulder has gone on the ribcage: the world offset, and the same as lift and pull-back in metres. */
export interface GirdleHint { offset: V3; up: number; back: number }

/** Exactly how a foot sits: on a plate, a pedal, tiptoe. */
export interface FootHint {
  /** Heel to toe. */
  forward: V3
  /** Out of the top of the foot. */
  up: V3
  /** Where the toes point when they stay flat while the heel is up (default: along the foot). */
  toes?: V3
}

/** Extra facts the rig knows that joint positions alone do not carry; the figure uses them when given. */
export interface FigureHints {
  /** Hinge of each elbow: the unit axis the forearm turns about (upper arm × forearm). */
  elbowAxis?: { left?: V3; right?: V3 }
  /** Hinge of each knee: the unit axis the shin turns about (thigh × shin). */
  kneeAxis?: { left?: V3; right?: V3 }
  grip?: Grip
  hand?: { left?: HandHint; right?: HandHint }
  foot?: { left?: FootHint; right?: FootHint }
  /** Shoulder blades moved from their resting place; the trunk itself stays where it is. */
  girdle?: { left: GirdleHint; right: GirdleHint }
  /** How each end of the trunk is turned (columns left, up from hips to shoulders, forward), when the spine is known. */
  torso?: { pelvis: M3; chest: M3 }
}

/** Everything the rig works out for one pose. */
export interface RigSolve {
  joints: Pose3D
  hints: Required<Pick<FigureHints, 'elbowAxis' | 'kneeAxis'>> & Pick<FigureHints, 'grip' | 'hand' | 'foot' | 'girdle' | 'torso'>
  /** Orientation of pelvis, chest and head: columns are left, up, forward. */
  pelvis: M3
  chest: M3
  head: M3
  /** Where the soles touch. */
  soles: { left: { heel: V3; ball: V3 }; right: { heel: V3; ball: V3 } }
}

// ---------------------------------------------------------------- forward kinematics

type Mutable<T> = { -readonly [K in keyof T]: T[K] }
type Joints = Mutable<Record<JointName, V3>>

interface Raw {
  joints: Joints
  elbowAxis: { left: V3; right: V3 }
  kneeAxis: { left: V3; right: V3 }
  pelvis: M3
  chest: M3
  head: M3
  /** Unit vector up each shin, and the authored ankle angle (radians) or null for "lie flat". */
  shinUp: { left: V3; right: V3 }
  ankle: { left: number | null; right: number | null }
}

const body3 = (a: { pitch?: number; roll?: number; yaw?: number } | undefined): M3 =>
  mulM(mulM(rotY(a?.yaw ?? 0), rotX(a?.pitch ?? 0)), rotZ(-(a?.roll ?? 0)))

// A limb turns at its root in this order: flex about the body's left-right axis, then abduct
// away from the midline, then twist about its own length.
const limb3 = (a: ShoulderAngles | HipAngles | undefined, side: 1 | -1): M3 =>
  mulM(mulM(rotX(-(a?.flex ?? 0)), rotZ(side * (a?.abduct ?? 0))), rotY(side * (a?.rotate ?? 0)))

function forward(pose: RigPose): Raw {
  const j = {} as Joints
  const pelvisPos: V3 = [pose.root?.x ?? 0, STANDING_HIP + (pose.root?.y ?? 0), pose.root?.z ?? 0]
  const Rp = body3(pose.pelvis)
  const Rs = mulM(Rp, body3(pose.spine))
  const pivot = add(pelvisPos, apply(Rp, [0, BODY.spineLow, 0]))
  const chestPos = add(pivot, apply(Rs, [0, BODY.spineHigh[0], BODY.spineHigh[1]]))
  // The neck takes half of the head's turn, the skull joint the other half.
  const half = mulM(rotY((pose.head?.yaw ?? 0) / 2), rotX((pose.head?.pitch ?? 0) / 2))
  const Rn = mulM(Rs, half)
  const Rh = mulM(Rn, half)
  const neckPos = add(chestPos, apply(Rs, BODY.neckBase))
  const headPos = add(neckPos, apply(Rn, BODY.headJoint))
  const mirror = (v: V3): V3 => [-v[0], v[1], v[2]]
  j.nose = add(headPos, apply(Rh, BODY.nose))
  j.left_eye = add(headPos, apply(Rh, BODY.eye))
  j.right_eye = add(headPos, apply(Rh, mirror(BODY.eye)))
  j.left_ear = add(headPos, apply(Rh, BODY.ear))
  j.right_ear = add(headPos, apply(Rh, mirror(BODY.ear)))

  const raw: Raw = {
    joints: j,
    elbowAxis: { left: [-1, 0, 0], right: [-1, 0, 0] },
    kneeAxis: { left: [1, 0, 0], right: [1, 0, 0] },
    pelvis: Rp,
    chest: Rs,
    head: Rh,
    shinUp: { left: [0, 1, 0], right: [0, 1, 0] },
    ankle: { left: null, right: null },
  }
  for (const side of [1, -1] as const) {
    const L = side === 1
    const name = L ? 'left' : 'right'
    // arm
    const shoulder = add(chestPos, apply(Rs, [side * BODY.shoulderHalf, 0, 0]))
    const Ra = mulM(Rs, limb3(L ? pose.leftShoulder : pose.rightShoulder, side))
    const elbow = add(shoulder, apply(Ra, [0, -BODY.upperArm, 0]))
    const Re = mulM(Ra, rotX(-((L ? pose.leftElbow : pose.rightElbow) ?? 0)))
    const wrist = add(elbow, apply(Re, [0, -BODY.forearm, 0]))
    j[`${name}_shoulder`] = shoulder
    j[`${name}_elbow`] = elbow
    j[`${name}_wrist`] = wrist
    raw.elbowAxis[name] = apply(Ra, [-1, 0, 0])
    // leg
    const hip = add(pelvisPos, apply(Rp, [side * BODY.hipHalf, 0, 0]))
    const Rl = mulM(Rp, limb3(L ? pose.leftHip : pose.rightHip, side))
    const knee = add(hip, apply(Rl, [0, -BODY.thigh, 0]))
    const Rk = mulM(Rl, rotX((L ? pose.leftKnee : pose.rightKnee) ?? 0))
    const ankle = add(knee, apply(Rk, [0, -BODY.shin, 0]))
    j[`${name}_hip`] = hip
    j[`${name}_knee`] = knee
    j[`${name}_ankle`] = ankle
    raw.kneeAxis[name] = axisX(Rl)
    raw.shinUp[name] = axisY(Rk)
    const a = L ? pose.leftAnkle : pose.rightAnkle
    raw.ankle[name] = a === undefined || Number.isNaN(a) ? null : a * DEG
  }
  return raw
}

function transform(raw: Raw, R: M3 | null, about: V3, shift: V3): void {
  for (const k of Object.keys(raw.joints) as JointName[]) {
    let p = raw.joints[k]
    if (R) p = add(about, apply(R, sub(p, about)))
    raw.joints[k] = add(p, shift)
  }
  if (R) {
    for (const s of ['left', 'right'] as const) {
      raw.elbowAxis[s] = apply(R, raw.elbowAxis[s])
      raw.kneeAxis[s] = apply(R, raw.kneeAxis[s])
      raw.shinUp[s] = apply(R, raw.shinUp[s])
    }
    raw.pelvis = mulM(R, raw.pelvis)
    raw.chest = mulM(R, raw.chest)
    raw.head = mulM(R, raw.head)
  }
}

const ankleAngle = (raw: Raw, s: 'left' | 'right'): number => raw.ankle[s] ?? flatAnkle(raw.shinUp[s], raw.kneeAxis[s])

function soles(raw: Raw): RigSolve['soles'] {
  const one = (s: 'left' | 'right') => solePoints(raw.joints[`${s}_ankle`], raw.shinUp[s], raw.kneeAxis[s], ankleAngle(raw, s))
  return { left: one('left'), right: one('right') }
}

/** Lowest point of either sole. */
function lowestSole(raw: Raw): number {
  let low = Infinity
  for (const s of ['left', 'right'] as const) {
    low = Math.min(low, raw.joints[`${s}_ankle`][1] + soleDrop(raw.shinUp[s], raw.kneeAxis[s], ankleAngle(raw, s)))
  }
  return low
}

const REST_JOINTS = {
  hands: ['left_wrist', 'right_wrist'],
  elbows: ['left_elbow', 'right_elbow'],
  shoulders: ['left_shoulder', 'right_shoulder'],
  hips: ['left_hip', 'right_hip'],
} as const satisfies Record<string, readonly [JointName, JointName]>

export interface SolveOptions {
  ground?: 'feet' | 'none'
  rest?: AuthoredAnimation['rest']
  restHeight?: number
  /** Move the figure sideways/forward so this point ends at this x, z. */
  plantAt?: { point: 'both' | 'left' | 'right'; x: number; z: number }
  /** Hold these wrists/ankles at these places. */
  pinAt?: Partial<Record<Limb, V3>>
  grip?: Grip
}

const plantPoint = (j: Joints, point: 'both' | 'left' | 'right'): V3 =>
  point === 'both' ? mid(j.left_ankle, j.right_ankle) : j[`${point}_ankle`]

/** Places the end of a two-bone limb at `target`, keeping the middle joint on the side it was. */
export function reach(rootPos: V3, midPos: V3, target: V3, l1: number, l2: number): { mid: V3; end: V3 } {
  const to = sub(target, rootPos)
  const dist = clamp(length(to), Math.abs(l1 - l2) + 1e-4, l1 + l2 - 1e-4)
  const dir = normalize(to)
  const along = (l1 * l1 - l2 * l2 + dist * dist) / (2 * dist)
  const out = Math.sqrt(Math.max(0, l1 * l1 - along * along))
  const pole = perpendicular(sub(midPos, rootPos), dir, [0, 0, 1])
  return { mid: add(addScaled(rootPos, dir, along), scale(pole, out)), end: addScaled(rootPos, dir, dist) }
}

/** Solves one pose: angles to positions, on the floor. */
export function solveRig(pose: RigPose, options: SolveOptions = {}): RigSolve {
  const raw = forward(pose)
  const grounded = (options.ground ?? 'feet') === 'feet'
  const settle = (): void => {
    if (grounded) transform(raw, null, [0, 0, 0], [0, -lowestSole(raw), 0])
  }
  settle()
  if (options.rest) {
    // Tip the whole body about its feet until the resting part reaches its surface.
    const [a, b] = REST_JOINTS[options.rest]
    const want = REST_HEIGHT[options.rest] + (options.restHeight ?? 0)
    for (let i = 0; i < 4; i++) {
      const s = soles(raw)
      const feet = mid(mid(s.left.heel, s.left.ball), mid(s.right.heel, s.right.ball))
      const pivot: V3 = [feet[0], grounded ? 0 : feet[1], feet[2]]
      const part = mid(raw.joints[a], raw.joints[b])
      const to = sub(part, pivot)
      const flat = Math.hypot(to[0], to[2])
      const dist = length(to)
      if (dist < 1e-4) break
      const now = Math.atan2(to[1], flat)
      const then = Math.asin(clamp((want - pivot[1]) / dist, -1, 1))
      const u: V3 = flat > 1e-5 ? [to[0] / flat, 0, to[2] / flat] : [0, 0, 1]
      transform(raw, rotation(normalize(cross(u, [0, 1, 0])), then - now), pivot, [0, 0, 0])
      settle()
    }
  }
  if (options.plantAt) {
    const p = plantPoint(raw.joints, options.plantAt.point)
    transform(raw, null, [0, 0, 0], [options.plantAt.x - p[0], 0, options.plantAt.z - p[2]])
  }
  if (options.pinAt) {
    for (const limb of Object.keys(options.pinAt) as Limb[]) {
      const target = options.pinAt[limb]
      if (!target) continue
      const s = limb.startsWith('left') ? 'left' : 'right'
      if (limb.endsWith('hand')) {
        const r = reach(raw.joints[`${s}_shoulder`], raw.joints[`${s}_elbow`], target, BODY.upperArm, BODY.forearm)
        const upper = sub(r.mid, raw.joints[`${s}_shoulder`])
        const fore = sub(r.end, r.mid)
        const hinge = cross(upper, fore)
        raw.elbowAxis[s] = length(hinge) > 1e-3 ? normalize(hinge) : perpendicular(raw.elbowAxis[s], normalize(upper))
        raw.joints[`${s}_elbow`] = r.mid
        raw.joints[`${s}_wrist`] = r.end
      } else {
        const r = reach(raw.joints[`${s}_hip`], raw.joints[`${s}_knee`], target, BODY.thigh, BODY.shin)
        const upper = sub(r.mid, raw.joints[`${s}_hip`])
        const lower = sub(r.end, r.mid)
        const hinge = cross(upper, lower)
        raw.kneeAxis[s] = length(hinge) > 1e-3 ? normalize(hinge) : perpendicular(raw.kneeAxis[s], normalize(upper))
        raw.shinUp[s] = normalize(scale(lower, -1))
        raw.joints[`${s}_knee`] = r.mid
        raw.joints[`${s}_ankle`] = r.end
      }
    }
  }
  return {
    joints: raw.joints,
    hints: { elbowAxis: raw.elbowAxis, kneeAxis: raw.kneeAxis, grip: options.grip, torso: { pelvis: mulM(raw.pelvis, TRUNK_REST), chest: mulM(raw.chest, TRUNK_REST) } },
    pelvis: raw.pelvis,
    chest: raw.chest,
    head: raw.head,
    soles: soles(raw),
  }
}

/** Joint positions for one pose, standing on the floor. */
export function poseToJoints(pose: RigPose, options?: SolveOptions): Pose3D {
  return solveRig(pose, options).joints
}

// ---------------------------------------------------------------- poses as lists of numbers

/** Every number in a RigPose, in a fixed order. Ankles may be NaN, meaning "lie flat by itself". */
const CHANNELS = 29
const A_LEFT = 27
const A_RIGHT = 28

function flatten(p: RigPose): Float64Array {
  const o = new Float64Array(CHANNELS)
  let i = 0
  const put = (v: number | undefined): void => { o[i++] = v ?? 0 }
  put(p.root?.x); put(p.root?.y); put(p.root?.z)
  put(p.pelvis?.pitch); put(p.pelvis?.roll); put(p.pelvis?.yaw)
  put(p.spine?.pitch); put(p.spine?.roll); put(p.spine?.yaw)
  put(p.head?.pitch); put(p.head?.yaw)
  for (const s of [p.leftShoulder, p.rightShoulder]) { put(s?.flex); put(s?.abduct); put(s?.rotate) }
  put(p.leftElbow); put(p.rightElbow)
  for (const h of [p.leftHip, p.rightHip]) { put(h?.flex); put(h?.abduct); put(h?.rotate) }
  put(p.leftKnee); put(p.rightKnee)
  o[A_LEFT] = p.leftAnkle ?? NaN
  o[A_RIGHT] = p.rightAnkle ?? NaN
  return o
}

function unflatten(o: ArrayLike<number>): RigPose {
  const pose: Mutable<RigPose> = {
    root: { x: o[0], y: o[1], z: o[2] },
    pelvis: { pitch: o[3], roll: o[4], yaw: o[5] },
    spine: { pitch: o[6], roll: o[7], yaw: o[8] },
    head: { pitch: o[9], yaw: o[10] },
    leftShoulder: { flex: o[11], abduct: o[12], rotate: o[13] },
    rightShoulder: { flex: o[14], abduct: o[15], rotate: o[16] },
    leftElbow: o[17],
    rightElbow: o[18],
    leftHip: { flex: o[19], abduct: o[20], rotate: o[21] },
    rightHip: { flex: o[22], abduct: o[23], rotate: o[24] },
    leftKnee: o[25],
    rightKnee: o[26],
  }
  if (!Number.isNaN(o[A_LEFT])) pose.leftAnkle = o[A_LEFT]
  if (!Number.isNaN(o[A_RIGHT])) pose.rightAnkle = o[A_RIGHT]
  return pose
}

/** Smooth start and stop: 0 → 0, 1 → 1, no speed at either end. */
export const easeInOut = (t: number): number => {
  const x = clamp(t, 0, 1)
  return x * x * (3 - 2 * x)
}

/** A pose part-way between two poses (t = 0 gives `a`, t = 1 gives `b`), angle by angle. */
export function interpolatePose(a: RigPose, b: RigPose, t: number): RigPose {
  const fa = flatten(a)
  const fb = flatten(b)
  const o = new Float64Array(CHANNELS)
  for (let i = 0; i < CHANNELS; i++) {
    const x = fa[i]
    const y = fb[i]
    o[i] = Number.isNaN(x) || Number.isNaN(y) ? (t < 0.5 ? x : y) : x + (y - x) * t
  }
  return unflatten(o)
}

// ---------------------------------------------------------------- animations

interface Prepared {
  times: Float64Array
  values: Float64Array[]
  /** Slope of every channel at every keyframe, for a curve that never overshoots a keyframe. */
  slopes: Float64Array[]
  options: SolveOptions
  profile?: RepProfile
}

const prepared = new WeakMap<ExerciseAnimation, Prepared>()

function prepare(animation: ExerciseAnimation): Prepared {
  const hit = prepared.get(animation)
  if (hit) return hit
  const a = animation as AuthoredAnimation
  const frames = [...animation.keyframes].sort((p, q) => p.t - q.t)
  if (frames.length === 0) throw new Error(`animation ${animation.id} has no keyframes`)
  const times = Float64Array.from(frames.map((k) => k.t))
  const values = frames.map((k) => flatten(k.pose))
  // An ankle given in some keyframes only: fill the others with the angle that lies flat there.
  for (const [channel, side] of [[A_LEFT, 'left'], [A_RIGHT, 'right']] as const) {
    const given = values.filter((v) => !Number.isNaN(v[channel])).length
    if (given > 0 && given < values.length) {
      values.forEach((v, i) => {
        if (!Number.isNaN(v[channel])) return
        const raw = forward(frames[i].pose)
        v[channel] = flatAnkle(raw.shinUp[side], raw.kneeAxis[side]) / DEG
      })
    }
  }
  const n = values.length
  const loops = n > 1
  const slopes = values.map(() => new Float64Array(CHANNELS))
  if (n > 1) {
    for (let c = 0; c < CHANNELS; c++) {
      const h = (i: number): number => times[i + 1] - times[i]
      const d = (i: number): number => (values[i + 1][c] - values[i][c]) / Math.max(h(i), 1e-6)
      const tangent = (before: number, after: number): number => {
        const d0 = d(before)
        const d1 = d(after)
        if (!(d0 * d1 > 0)) return 0
        const w1 = 2 * h(after) + h(before)
        const w2 = h(after) + 2 * h(before)
        return (w1 + w2) / (w1 / d0 + w2 / d1)
      }
      for (let i = 1; i < n - 1; i++) slopes[i][c] = tangent(i - 1, i)
      // The rep loops, so the first and last keyframes share the slope across the seam.
      const seam = loops ? tangent(n - 2, 0) : 0
      slopes[0][c] = seam
      slopes[n - 1][c] = seam
    }
  }
  const options: SolveOptions = { ground: a.ground ?? 'feet', rest: a.rest, restHeight: a.restHeight, grip: a.grip }
  const out: Prepared = { times, values, slopes, options }
  prepared.set(animation, out)

  // Where the planted foot and the pinned hands/feet are in the first pose.
  const first = solveRig(frames[0].pose, options)
  const plant = a.plant ?? 'both'
  if (plant !== 'none') {
    const p = plantPoint(first.joints as Joints, plant)
    options.plantAt = { point: plant, x: p[0], z: p[2] }
  }
  if (a.pin?.length) {
    const pins: Partial<Record<Limb, V3>> = {}
    for (const limb of a.pin) {
      const s: 'left' | 'right' = limb.startsWith('left') ? 'left' : 'right'
      pins[limb] = (limb.endsWith('hand') ? first.joints[`${s}_wrist`] : first.joints[`${s}_ankle`]) as V3
    }
    options.pinAt = pins
  }
  return out
}

const wrap = (t: number): number => {
  const x = t - Math.floor(t)
  return x === 0 && t > 0 ? 1 : x
}

/** The rig pose at time t (0..1, wraps) of the rep: a smooth curve through the keyframes. */
export function sampleRigPose(animation: ExerciseAnimation, t: number): RigPose {
  const p = prepare(animation)
  const n = p.times.length
  if (n === 1) return unflatten(p.values[0])
  const x = clamp(wrap(t), p.times[0], p.times[n - 1])
  let i = 0
  while (i < n - 2 && x > p.times[i + 1]) i++
  const h = Math.max(p.times[i + 1] - p.times[i], 1e-6)
  const s = (x - p.times[i]) / h
  const s2 = s * s
  const s3 = s2 * s
  const h00 = 2 * s3 - 3 * s2 + 1
  const h10 = s3 - 2 * s2 + s
  const h01 = -2 * s3 + 3 * s2
  const h11 = s3 - s2
  const o = new Float64Array(CHANNELS)
  for (let c = 0; c < CHANNELS; c++) {
    o[c] = h00 * p.values[i][c] + h10 * h * p.slopes[i][c] + h01 * p.values[i + 1][c] + h11 * h * p.slopes[i + 1][c]
  }
  return unflatten(o)
}

/** Everything the rig knows about the figure at time t of the rep. */
export function sampleRig(animation: ExerciseAnimation, t: number): RigSolve {
  const own = (animation as AuthoredAnimation).solveAt
  if (own) return own(wrap(t))
  return solveRig(sampleRigPose(animation, t), prepare(animation).options)
}

/** Joint positions at time t (0..1, wraps around) of the rep. */
export function samplePose(animation: ExerciseAnimation, t: number): Pose3D {
  return sampleRig(animation, t).joints
}

// ---------------------------------------------------------------- the shape of a rep

export interface RepProfile {
  /** When the body is furthest from where the rep starts: the bottom of a squat, the top of a curl. */
  peakT: number
  /** How far the body travels, metres (average over the joints at the peak). */
  travel: number
  /** True for holds such as a plank, where nothing really moves. */
  hold: boolean
  /** Effort through the rep, 0..1, highest around the peak. */
  effort: (t: number) => number
}

const LIMB_JOINTS: JointName[] = [
  'left_shoulder', 'right_shoulder', 'left_elbow', 'right_elbow', 'left_wrist', 'right_wrist',
  'left_hip', 'right_hip', 'left_knee', 'right_knee', 'left_ankle', 'right_ankle', 'nose',
]

export function repProfile(animation: ExerciseAnimation): RepProfile {
  const p = prepare(animation)
  if (p.profile) return p.profile
  const N = 60
  const start = samplePose(animation, 0)
  const far = new Float64Array(N + 1)
  let peak = 0
  for (let i = 0; i <= N; i++) {
    const pose = samplePose(animation, i / N)
    let sum = 0
    for (const j of LIMB_JOINTS) sum += distance(pose[j], start[j])
    far[i] = sum / LIMB_JOINTS.length
    if (far[i] > far[peak]) peak = i
  }
  const travel = far[peak]
  const hold = travel < 0.03
  const effort = (t: number): number => {
    const x = wrap(t) * N
    const i = Math.min(N - 1, Math.floor(x))
    if (hold) return 0.85 + 0.15 * Math.sin(wrap(t) * Math.PI * 2)
    return (far[i] + (far[i + 1] - far[i]) * (x - i)) / travel
  }
  p.profile = { peakT: peak / N, travel, hold, effort }
  return p.profile
}

// ---------------------------------------------------------------- measuring a pose

/** Bend of a hinge joint in degrees from three joint positions: 0 is straight. */
export function bendAngle(a: V3, b: V3, c: V3): number {
  const u = normalize(sub(a, b))
  const v = normalize(sub(c, b))
  return 180 - Math.acos(clamp(dot(u, v), -1, 1)) / DEG
}

/** Where a closed hand holds something: a little beyond the wrist, along the forearm. */
export function gripPoint(joints: Pose3D, side: 'left' | 'right'): V3 {
  const wrist = joints[`${side}_wrist`]
  const dir = normalize(sub(wrist, joints[`${side}_elbow`]))
  return addScaled(wrist, dir, BODY.grip)
}

export { axisX, axisY, axisZ }
