/**
 * Poses the body mesh from joint positions. The 17 joints say where the limbs are; this
 * works out how each of the body's 67 bones must turn to put the skin there: limb bones aim
 * from joint to joint, the spine and neck bend smoothly between hips, shoulders and head,
 * the shoulder and hip follow the limb part of the way, feet find the floor, fingers curl.
 *
 * No three.js here: the result is a plain array of 4×4 matrices (column-major), one per bone,
 * that take a point of the rest-pose skin to where it belongs.
 */
import type { Pose3D } from '../contracts/body'
import { BODY_META } from './body/bodyData'
import { BIND } from './body/proportions'
import { footOnFloor } from './foot'
import type { FigureHints, Grip } from './rig'
import {
  DEG, type M3, type V3, add, addScaled, apply, arcBetween, clamp, cross, distance, dot, fromAxes, length, lerp, mid,
  mulM, normalize, perpendicular, rotation, scale, slerpM, smoothstep, stretchAlong, sub, transpose,
} from './vec'

export const BONE_NAMES: readonly string[] = BODY_META.bones
export const BONE_COUNT = BONE_NAMES.length
const BONE = Object.fromEntries(BONE_NAMES.map((n, i) => [n, i])) as Record<string, number>

/** A bone's move from the rest pose: p' = R·p + t. `rot` is R without any stretch. */
interface Move { R: M3; rot: M3; t: V3 }

const moveAbout = (rot: M3, anchorBind: V3, anchorNow: V3, stretch?: M3): Move => {
  const R = stretch ? mulM(rot, stretch) : rot
  return { R, rot, t: sub(anchorNow, apply(R, anchorBind)) }
}
const moved = (m: Move, p: V3): V3 => add(apply(m.R, p), m.t)

// ---------------------------------------------------------------- frames from joints

interface Torso { pelvis: M3; chest: M3; hipMid: V3; shoulderMid: V3 }

function torsoFrames(p: Pose3D, girdle?: FigureHints['girdle'], bent?: FigureHints['torso']): Torso {
  // the ribcage is where the shoulders would be with the shoulder blades at rest
  const ls = girdle ? sub(p.left_shoulder, girdle.left.offset) : (p.left_shoulder as V3)
  const rs = girdle ? sub(p.right_shoulder, girdle.right.offset) : (p.right_shoulder as V3)
  const hipMid = mid(p.left_hip, p.right_hip)
  const shoulderMid = mid(ls, rs)
  const up = sub(shoulderMid, hipMid)
  const frame = (l: V3, r: V3): M3 => {
    const x = normalize(sub(l, r), [1, 0, 0])
    const z = normalize(cross(x, up), [0, 0, 1])
    return fromAxes(x, cross(z, x), z)
  }
  return {
    // four joints cannot show a rounded back: a movement that knows its spine says how each end of it is turned
    pelvis: bent?.pelvis ?? frame(p.left_hip as V3, p.right_hip as V3),
    chest: bent?.chest ?? frame(ls, rs),
    hipMid,
    shoulderMid,
  }
}

function headFrame(p: Pose3D, chest: M3): { R: M3; o: V3 } {
  const o = mid(p.left_ear, p.right_ear)
  const across = sub(p.left_ear, p.right_ear)
  const x = length(across) > 0.03 ? normalize(across) : ([chest[0], chest[1], chest[2]] as V3)
  const z = perpendicular(sub(p.nose, o), x, [chest[6], chest[7], chest[8]])
  return { R: fromAxes(x, cross(z, x), z), o }
}

/** Hinge of the elbow: from the bend when there is one, else from how arms normally hang. */
function elbowHinge(upper: V3, fore: V3, chest: M3, hint: V3 | undefined): V3 {
  if (hint) return perpendicular(hint, upper)
  const c = cross(upper, fore)
  const bend = length(c)
  const u = apply(transpose(chest), upper)
  const toward = apply(chest, [0, u[2], Math.abs(u[0]) - u[1]])
  const rest = normalize(cross(upper, toward), [-chest[0], -chest[1], -chest[2]])
  const w = smoothstep(0.1, 0.35, bend)
  if (w <= 0) return rest
  return normalize(lerp(rest, scale(c, 1 / bend), w), rest)
}

/** Hinge of the knee: from the bend when there is one, else knees face where the pelvis faces. */
function kneeHinge(thigh: V3, shin: V3, pelvis: M3, hint: V3 | undefined): V3 {
  if (hint) return perpendicular(hint, thigh)
  const c = cross(thigh, shin)
  const bend = length(c)
  const u = apply(transpose(pelvis), thigh)
  const toward = apply(pelvis, [0, -u[2], u[1] - Math.abs(u[0])])
  const rest = normalize(cross(thigh, toward), [pelvis[0], pelvis[1], pelvis[2]])
  const w = smoothstep(0.1, 0.35, bend)
  if (w <= 0) return rest
  return normalize(lerp(rest, scale(c, 1 / bend), w), rest)
}

const boneFrame = (axis: V3, hinge: V3): M3 => {
  const x = perpendicular(hinge, axis)
  return fromAxes(x, axis, cross(x, axis))
}

// ---------------------------------------------------------------- hands

const CURL: Record<Grip, number> = { relaxed: 0.16, neutral: 1, overhand: 1, underhand: 1, open: 0.02, fist: 1.2 }
/** Which way the palm faces around the forearm, degrees: 0 toward the biceps, 90 inward, 180 away. */
const PALM: Record<Grip, number> = { relaxed: 100, neutral: 90, overhand: 172, underhand: 8, open: 172, fist: 150 }

interface HandBind {
  /** Out of the palm, along the fingers, across the knuckles (index → little finger). */
  normal: V3
  fingers: V3
  across: V3
  palm: V3
  handed: number
  /** Angle of the palm around the forearm in the rest pose. */
  palmAngle: number
  /** Cache of finger moves by curl. */
  curls: Map<number, Move[]>
}

/** Degrees the thumb turns out of the palm when the hand lies flat, and the whole hand tips back so that its fingers touch. */
const THUMB_UP = 34
const FLAT_TIP = 7

function fingerMoves(side: 'L' | 'R', hand: HandBind, curl: number, flat = false): Move[] {
  const key = Math.round(curl * 50) + (flat ? 1000 : 0)
  const hit = hand.curls.get(key)
  if (hit) return hit
  const out: Move[] = []
  const fingers = BIND.fingers[side]
  for (let f = 0; f < 5; f++) {
    const j = fingers[f] as unknown as V3[]
    const dir = normalize(sub(j[1], j[0]))
    let toward = hand.normal
    let angles = [78, 92, 62]
    if (f === 0) {
      // The thumb closes across the palm toward the index finger.
      const index = fingers[1] as unknown as V3[]
      toward = normalize(add(scale(hand.normal, 0.5), normalize(sub(index[1], j[1]))))
      angles = [22, 30, 42]
    }
    const axis = normalize(cross(dir, toward))
    let R: M3 = [1, 0, 0, 0, 1, 0, 0, 0, 1]
    let t: V3 = [0, 0, 0]
    for (let k = 0; k < 3; k++) {
      let local = rotation(axis, angles[k] * curl * DEG)
      if (flat && k === 0) {
        // On a surface the fingers fan out a little and the thumb lies beside the hand, not under it.
        const lift = f === 0 ? THUMB_UP : 0
        const away = (sign: 1 | -1): V3 => apply(rotation(hand.fingers, sign * lift * DEG), dir)
        local = mulM(rotation(hand.fingers, (dot(away(1), hand.normal) < dot(away(-1), hand.normal) ? 1 : -1) * lift * DEG), local)
      }
      // previous ∘ (rotate about joint k)
      const tk = sub(j[k], apply(local, j[k]))
      t = add(apply(R, tk), t)
      R = mulM(R, local)
      out.push({ R, rot: R, t })
    }
  }
  hand.curls.set(key, out)
  return out
}

function bindHand(side: 'L' | 'R'): HandBind {
  const f = BIND.fingers[side] as unknown as V3[][]
  const wrist = BIND.wrist[side] as V3
  const across = normalize(sub(f[4][0], f[1][0]))
  const along = normalize(sub(f[2][0], wrist))
  // Fingers rest slightly curled; the way they curl is the palm side.
  const v1 = sub(f[2][1], f[2][0])
  const v2 = sub(f[2][3], f[2][2])
  const curlSide = sub(v2, scale(v1, dot(v2, v1) / dot(v1, v1)))
  let normal = normalize(cross(across, along))
  if (dot(normal, curlSide) < 0) normal = scale(normal, -1)
  const fingers = perpendicular(along, normal)
  const acrossFlat = normalize(cross(fingers, normal))
  const knuckles = dot(acrossFlat, across) < 0 ? scale(acrossFlat, -1) : acrossFlat
  // +1 or −1: which way round (across, normal, fingers) goes for this hand
  const handed = dot(normal, cross(knuckles, fingers)) > 0 ? 1 : -1
  const palm = addScaled(lerp(wrist, mid(f[2][0], f[3][0]), 0.72), normal, 0.012)
  // palm angle in the forearm's own frame
  const upper = normalize(sub(BIND.elbow[side], BIND.shoulder[side]))
  const fore = normalize(sub(wrist, BIND.elbow[side]))
  const hinge = normalize(cross(upper, fore))
  const frame = boneFrame(fore, hinge)
  const m = side === 'L' ? 1 : -1
  const palmAngle = Math.atan2(dot(normal, [frame[0], frame[1], frame[2]]) * m, dot(normal, [frame[6], frame[7], frame[8]])) / DEG
  return { normal, fingers, across: knuckles, handed, palm, palmAngle, curls: new Map() }
}

export interface HandGrip {
  /** Middle of the palm, a finger's thickness out of it. */
  palm: V3
  /** Out of the palm. */
  normal: V3
  /** Along the fingers. */
  fingers: V3
  /** Across the knuckles: the direction of a bar held in the hand. */
  across: V3
}

// ---------------------------------------------------------------- the solver

interface Frames {
  torso: Torso
  head: { R: M3; o: V3 }
  arm: Record<'L' | 'R', { upper: M3; fore: M3; upperDir: V3; foreDir: V3 }>
  leg: Record<'L' | 'R', { thigh: M3; shin: M3; thighDir: V3; shinDir: V3; foot: M3; toes: V3; footForward: V3 }>
}

const SIDES = [['L', 'left', 1], ['R', 'right', -1]] as const

function frames(p: Pose3D, hints: FigureHints | undefined): Frames {
  const torso = torsoFrames(p, hints?.girdle, hints?.torso)
  const out = { torso, head: headFrame(p, torso.chest), arm: {}, leg: {} } as Frames
  for (const [S, name] of SIDES) {
    const upperDir = normalize(sub(p[`${name}_elbow`], p[`${name}_shoulder`]), [0, -1, 0])
    const foreDir = normalize(sub(p[`${name}_wrist`], p[`${name}_elbow`]), upperDir)
    const eh = elbowHinge(upperDir, foreDir, torso.chest, hints?.elbowAxis?.[name])
    out.arm[S] = { upper: boneFrame(upperDir, eh), fore: boneFrame(foreDir, eh), upperDir, foreDir }

    const thighDir = normalize(sub(p[`${name}_knee`], p[`${name}_hip`]), [0, -1, 0])
    const shinDir = normalize(sub(p[`${name}_ankle`], p[`${name}_knee`]), thighDir)
    const kh = kneeHinge(thighDir, shinDir, torso.pelvis, hints?.kneeAxis?.[name])
    const shin = boneFrame(shinDir, kh)
    const given = hints?.foot?.[name]
    const foot = given
      ? { ...given, toes: given.toes ?? given.forward }
      : footOnFloor(p[`${name}_ankle`] as V3, scale(shinDir, -1), [shin[0], shin[1], shin[2]])
    out.leg[S] = {
      thigh: boneFrame(thighDir, kh),
      shin,
      thighDir,
      shinDir,
      foot: fromAxes(cross(foot.up, foot.forward), foot.up, foot.forward),
      toes: foot.toes,
      footForward: foot.forward,
    }
  }
  return out
}

/** The joints of the rest pose, as a pose. */
export const BIND_POSE: Pose3D = {
  nose: BIND.nose,
  left_eye: BIND.eye.L, right_eye: BIND.eye.R,
  left_ear: BIND.ear.L, right_ear: BIND.ear.R,
  left_shoulder: BIND.shoulder.L, right_shoulder: BIND.shoulder.R,
  left_elbow: BIND.elbow.L, right_elbow: BIND.elbow.R,
  left_wrist: BIND.wrist.L, right_wrist: BIND.wrist.R,
  left_hip: BIND.hip.L, right_hip: BIND.hip.R,
  left_knee: BIND.knee.L, right_knee: BIND.knee.R,
  left_ankle: BIND.ankle.L, right_ankle: BIND.ankle.R,
}

const bind = frames(BIND_POSE, undefined)
const bindInv = {
  pelvis: transpose(bind.torso.pelvis),
  chest: transpose(bind.torso.chest),
  head: transpose(bind.head.R),
}
const bindHands = { L: bindHand('L'), R: bindHand('R') }
/** From the wrist to the middle of what the closed hand holds, along the hand's own directions. */
export const HAND_REACH = {
  L: palmOffset('L'),
  R: palmOffset('R'),
}
function palmOffset(S: 'L' | 'R'): { fingers: number; normal: number; across: number } {
  const h = bindHands[S]
  const d = sub(h.palm, BIND.wrist[S] as V3)
  return { fingers: dot(d, h.fingers), normal: dot(d, h.normal), across: dot(d, h.across) }
}

/** How a hand sits on a handle running along `axis`, its palm facing `palm`, at the end of a forearm. */
export function handAxes(S: 'L' | 'R', foreDir: V3, axis: V3, palm: V3, flex = 0, thumb?: 1 | -1): { across: V3; normal: V3; fingers: V3 } {
  let line = normalize(axis)
  let reachOut = foreDir
  if (thumb) {
    // A handle nearly in line with the forearm leaves the way the fingers point open; the palm settles
    // it, or the hand would spin as the forearm swings past the handle.
    const open = smoothstep(0.62, 0.2, length(cross(foreDir, line)))
    if (open > 0) reachOut = addScaled(foreDir, perpendicular(scale(cross(palm, line), thumb * bindHands[S].handed), line, foreDir), open * 0.7)
  }
  let fingers = perpendicular(reachOut, line, palm)
  // A wrist gives about 38° sideways; past that a hand holds the bar diagonally across the palm.
  const give = Math.cos(0.66)
  if (dot(foreDir, fingers) < give) {
    const side = perpendicular(fingers, foreDir, palm)
    fingers = normalize(add(scale(foreDir, give), scale(side, Math.sin(0.66))))
    line = perpendicular(line, fingers, line)
  }
  const normal = scale(cross(line, fingers), bindHands[S].handed)
  const flat = (thumb ?? dot(normal, palm)) >= 0 ? { across: line, normal, fingers } : { across: scale(line, -1), normal: scale(normal, -1), fingers }
  if (!flex) return flat
  const c = Math.cos(flex * DEG)
  const s = Math.sin(flex * DEG)
  return {
    across: flat.across,
    fingers: add(scale(flat.fingers, c), scale(flat.normal, s)),
    normal: add(scale(flat.normal, c), scale(flat.fingers, -s)),
  }
}

/** A hand lying flat on a surface, whatever the forearm does: the palm faces it, the fingers point along `to`. */
export function flatAxes(S: 'L' | 'R', palm: V3, to: V3): { across: V3; normal: V3; fingers: V3 } {
  const down = normalize(palm)
  const ahead = perpendicular(to, down, [0, 0, 1])
  const c = Math.cos(FLAT_TIP * DEG), n = Math.sin(FLAT_TIP * DEG)
  const fingers = addScaled(scale(ahead, c), down, -n)
  const normal = addScaled(scale(down, c), ahead, n)
  return { across: scale(cross(fingers, normal), bindHands[S].handed), normal, fingers }
}

const NECK_LENGTH = distance(BIND.head, BIND.neck[0])
const SPINE_BLEND = [0.12, 0.38, 0.7] // spine04, spine03, spine02: how far from pelvis toward chest
const NECK_BLEND = [0.2, 0.5, 0.8]

const blendMove = (a: Move, b: Move, f: number, anchor: V3): Move =>
  moveAbout(slerpM(a.rot, b.rot, f), anchor, lerp(moved(a, anchor), moved(b, anchor), f))

export interface SkinResult {
  /** BONE_COUNT × 16 numbers. */
  matrices: Float32Array
  hands: { left: HandGrip; right: HandGrip }
  /** Top of the head and the lowest point, for framing. */
}

/** Works out every bone for a pose. Writes into `out` (BONE_COUNT × 16) and returns how the hands ended up. */
export function solveSkin(pose: Pose3D, hints: FigureHints | undefined, out: Float32Array): { left: HandGrip; right: HandGrip } {
  const f = frames(pose, hints)
  const put = (name: string, m: Move): void => {
    const o = BONE[name] * 16
    const R = m.R
    out[o] = R[0]; out[o + 1] = R[1]; out[o + 2] = R[2]; out[o + 3] = 0
    out[o + 4] = R[3]; out[o + 5] = R[4]; out[o + 6] = R[5]; out[o + 7] = 0
    out[o + 8] = R[6]; out[o + 9] = R[7]; out[o + 10] = R[8]; out[o + 11] = 0
    out[o + 12] = m.t[0]; out[o + 13] = m.t[1]; out[o + 14] = m.t[2]; out[o + 15] = 1
  }

  // ---- trunk
  const pelvis = moveAbout(mulM(f.torso.pelvis, bindInv.pelvis), bind.torso.hipMid, f.torso.hipMid)
  const chest = moveAbout(mulM(f.torso.chest, bindInv.chest), bind.torso.shoulderMid, f.torso.shoulderMid)
  put('pelvis', pelvis)
  put('spine01', chest)
  put('spine04', blendMove(pelvis, chest, SPINE_BLEND[0], BIND.spine[1]))
  put('spine03', blendMove(pelvis, chest, SPINE_BLEND[1], BIND.spine[2]))
  put('spine02', blendMove(pelvis, chest, SPINE_BLEND[2], BIND.spine[3]))

  // ---- head and neck: the head turns as the face says, but never leaves the neck
  const headRot = mulM(f.head.R, bindInv.head)
  let head = moveAbout(headRot, bind.head.o, f.head.o)
  const neckBase = moved(chest, BIND.neck[0])
  const skull = moved(head, BIND.head)
  const reachNow = distance(skull, neckBase)
  const reachOk = clamp(reachNow, NECK_LENGTH * 0.85, NECK_LENGTH * 1.2)
  if (Math.abs(reachNow - reachOk) > 1e-5) {
    const dir = normalize(sub(skull, neckBase), apply(chest.rot, [0, 1, 0]))
    head = moveAbout(headRot, BIND.head, addScaled(neckBase, dir, reachOk))
  }
  put('head', head)
  put('neck01', blendMove(chest, head, NECK_BLEND[0], BIND.neck[0]))
  put('neck02', blendMove(chest, head, NECK_BLEND[1], BIND.neck[1]))
  put('neck03', blendMove(chest, head, NECK_BLEND[2], BIND.neck[2]))

  const hands = {} as { left: HandGrip; right: HandGrip }
  const grip: Grip = hints?.grip ?? 'relaxed'
  const heading = (): V3 => {
    // Where the fingers of a hand on the floor point: toward the head when lying, forward when upright.
    const up = sub(f.torso.shoulderMid, f.torso.hipMid)
    const lying: V3 = [up[0], 0, up[2]]
    const k = clamp(length(lying) / Math.max(length(up), 1e-6), 0, 1)
    const fwd: V3 = [f.torso.chest[6], 0, f.torso.chest[8]]
    return normalize(add(scale(normalize(lying, fwd), k), scale(normalize(fwd, lying), 1 - k)), [0, 0, 1])
  }

  const handLine = normalize(sub(pose.left_wrist, pose.right_wrist), [f.torso.chest[0], f.torso.chest[1], f.torso.chest[2]])

  for (const [S, name, sx] of SIDES) {
    // ---- arm
    const a = f.arm[S]
    const ab = bind.arm[S]
    const shoulderB = BIND.shoulder[S] as V3
    const elbowB = BIND.elbow[S] as V3
    const wristB = BIND.wrist[S] as V3
    const shoulder = pose[`${name}_shoulder`] as V3
    const elbow = pose[`${name}_elbow`] as V3
    const wrist = pose[`${name}_wrist`] as V3
    const upperStretch = stretchAlong(ab.upperDir, distance(shoulder, elbow) / distance(shoulderB, elbowB))
    const foreStretch = stretchAlong(ab.foreDir, distance(elbow, wrist) / distance(elbowB, wristB))

    const upperRot = mulM(a.upper, transpose(ab.upper))
    const swing = mulM(arcBetween(apply(chest.rot, ab.upperDir), a.upperDir), chest.rot)
    put(`upperarm02.${S}`, moveAbout(upperRot, shoulderB, shoulder, upperStretch))
    put(`upperarm01.${S}`, moveAbout(slerpM(swing, upperRot, 0.5), shoulderB, shoulder, upperStretch))
    put(`shoulder01.${S}`, moveAbout(slerpM(chest.rot, swing, 0.42), shoulderB, shoulder))
    const collar = moved(chest, BIND.clavicle[S])
    const collarRot = slerpM(chest.rot, swing, 0.14)
    // the collar bone points at the shoulder wherever the shoulder blade has taken it
    const follow = hints?.girdle ? mulM(arcBetween(normalize(sub(moved(chest, shoulderB), collar)), normalize(sub(shoulder, collar))), collarRot) : collarRot
    put(`clavicle.${S}`, moveAbout(follow, BIND.clavicle[S], collar))

    const foreRot = mulM(a.fore, transpose(ab.fore))
    put(`lowerarm01.${S}`, moveAbout(foreRot, elbowB, elbow, foreStretch))

    const hb = bindHands[S]
    // On the floor (push-up, plank on the hands) the hand lies flat whatever the grip says.
    const held = hints?.hand?.[name]
    const onFloor = held ? 0 : smoothstep(0.16, 0.08, wrist[1]) * smoothstep(-0.25, -0.6, a.foreDir[1])
    const g: Grip = held ? held.curl ?? 'neutral' : onFloor > 0.5 ? 'open' : grip
    const rest = fromAxes(hb.across, hb.normal, hb.fingers)
    const twistOnly = mulM(rotation(a.foreDir, (PALM[g] - hb.palmAngle) * DEG * sx), foreRot)
    let handRot = twistOnly
    if (held) {
      const h = held.flat ? flatAxes(S, held.palm, held.flat) : handAxes(S, a.foreDir, held.axis, held.palm, held.flex, held.thumb)
      handRot = mulM(fromAxes(h.across, h.normal, h.fingers), transpose(rest))
    } else if ((g === 'overhand' || g === 'underhand') && Math.abs(dot(a.foreDir, handLine)) < 0.9) {
      // Both hands on one bar (or a pair of handles in line): knuckles along the line between the hands.
      const fingers = perpendicular(a.foreDir, handLine)
      const across = scale(handLine, g === 'overhand' ? sx : -sx)
      handRot = mulM(fromAxes(across, scale(cross(across, fingers), hb.handed), fingers), transpose(rest))
    }
    if (onFloor > 0) {
      const down: V3 = [0, -1, 0]
      const point = heading()
      const fingers = normalize(add(point, scale(cross([0, 1, 0], point), -0.18 * sx)))
      const across = scale(cross(fingers, down), hb.handed)
      handRot = slerpM(handRot, mulM(fromAxes(across, down, fingers), transpose(rest)), onFloor)
    }
    // The forearm turns with the hand, more toward the wrist.
    const hingeNow = apply(foreRot, [ab.fore[0], ab.fore[1], ab.fore[2]])
    const hingeHand = perpendicular(apply(handRot, [ab.fore[0], ab.fore[1], ab.fore[2]]), a.foreDir, hingeNow)
    const turn = Math.atan2(dot(cross(hingeNow, hingeHand), a.foreDir), dot(hingeNow, hingeHand))
    put(`lowerarm02.${S}`, moveAbout(mulM(rotation(a.foreDir, turn * 0.6), foreRot), elbowB, elbow, foreStretch))
    const hand = moveAbout(handRot, wristB, wrist)
    put(`hand.${S}`, hand)
    const curls = fingerMoves(S, hb, held?.flat ? 0 : (held?.close ?? CURL[g]) * (1 - onFloor), !!held?.flat)
    for (let fi = 0; fi < 5; fi++) {
      for (let k = 0; k < 3; k++) {
        const d = curls[fi * 3 + k]
        const R = mulM(hand.R, d.R)
        put(`finger${fi + 1}-${k + 1}.${S}`, { R, rot: R, t: add(apply(hand.R, d.t), hand.t) })
      }
    }
    hands[name] = {
      palm: moved(hand, hb.palm),
      normal: apply(hand.R, hb.normal),
      fingers: apply(hand.R, hb.fingers),
      across: apply(hand.R, hb.across),
    }

    // ---- leg
    const l = f.leg[S]
    const lb = bind.leg[S]
    const hipB = BIND.hip[S] as V3
    const kneeB = BIND.knee[S] as V3
    const ankleB = BIND.ankle[S] as V3
    const hip = pose[`${name}_hip`] as V3
    const knee = pose[`${name}_knee`] as V3
    const ankle = pose[`${name}_ankle`] as V3
    const thighStretch = stretchAlong(lb.thighDir, distance(hip, knee) / distance(hipB, kneeB))
    const shinStretch = stretchAlong(lb.shinDir, distance(knee, ankle) / distance(kneeB, ankleB))
    const thighRot = mulM(l.thigh, transpose(lb.thigh))
    const legSwing = mulM(arcBetween(apply(pelvis.rot, lb.thighDir), l.thighDir), pelvis.rot)
    put(`upperleg02.${S}`, moveAbout(thighRot, hipB, hip, thighStretch))
    put(`upperleg01.${S}`, moveAbout(slerpM(legSwing, thighRot, 0.5), hipB, hip, thighStretch))
    put(`hip.${S}`, moveAbout(slerpM(pelvis.rot, legSwing, 0.3), hipB, hip))
    const shin = moveAbout(mulM(l.shin, transpose(lb.shin)), kneeB, knee, shinStretch)
    put(`lowerleg01.${S}`, shin)
    put(`lowerleg02.${S}`, shin)
    const footRot = mulM(l.foot, transpose(lb.foot))
    const foot = moveAbout(footRot, ankleB, ankle)
    put(`foot.${S}`, foot)
    const ballB = BIND.ball[S] as V3
    put(`toes.${S}`, moveAbout(mulM(arcBetween(l.footForward, l.toes), footRot), ballB, moved(foot, ballB)))
  }
  return hands
}
