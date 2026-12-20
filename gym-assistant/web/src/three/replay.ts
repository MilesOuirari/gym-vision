/**
 * Camera replay: turns what the phone camera saw (17 flat joints per frame) into 3D poses
 * the figure can show.
 *
 * What is measured and what is estimated — be honest about this in the UI:
 *   - Left/right and up/down positions come straight from the camera.
 *   - DEPTH (toward/away from the camera) is NOT measured. It is estimated from how much each
 *     bone appears shortened compared with its real length, plus simple rules about how bodies
 *     bend (knees go forward, shins go back, forearms come forward). It is plausible, not exact:
 *     turn the replay far away from the camera's own viewpoint and errors show.
 *   - Size is unknown, so the body is scaled to the figure's own 1.75 m build.
 *   - Joints the camera lost are filled in from the frames around them, or from the body's
 *     proportions if they were never seen.
 * `ReplayTrack.estimatedDepth` is always true and `cameraAngle` is the viewpoint from which the
 * replay is exactly what the camera saw.
 *
 * Pure functions, no three.js: safe in tests and workers.
 */
import { JOINTS, type JointName, type Pose3D } from '../contracts/body'
import type { ExerciseAnimation } from '../contracts/figure'
import { BODY, repProfile } from './rig'
import { type V3, clamp } from './vec'

export interface CameraFrame {
  tMs: number
  /** 17 joints in the order of JOINTS, each [x, y, confidence]; x, y are fractions of the picture, y down. */
  points: ReadonlyArray<ReadonlyArray<number>>
}

export interface ReplayOptions {
  /** Width / height of the camera picture. Phones in portrait give 3/4 or 9/16. Default 3/4. */
  aspect?: number
  /** True when the picture was mirrored (selfie preview): x is flipped back first. */
  mirrored?: boolean
  /** Joints below this confidence count as not seen. Default 0.3. */
  minConfidence?: number
  /** Smoothing time in ms; 0 turns smoothing off. Default 70. */
  smoothingMs?: number
}

export interface ReplayTrack {
  /** One pose per input frame, in metres: x = the person's left, y up from the floor, z = the way they face. */
  frames: Pose3D[]
  /** Time of each frame in ms from the first. */
  times: number[]
  durationMs: number
  /** Always true: depth is inferred, not measured. Say so wherever a replay is shown from a new angle. */
  estimatedDepth: true
  /** View angle (as in ExerciseAnimation.viewAngle) from which the replay is exactly what the camera saw. */
  cameraAngle: number
  /** Share of joints the camera actually saw (0..1). Below about 0.6 the replay is mostly guesswork. */
  coverage: number
  /** Progress (0..1) at which the body is furthest from where it started: the bottom of a squat, the top of a press. */
  peak: number
}

type P2 = [number, number]
type Track2 = P2[][] // [frame][joint]

const J = Object.fromEntries(JOINTS.map((name, i) => [name, i])) as Record<JointName, number>
const SIDES = ['left', 'right'] as const

/** Real sizes in metres, from the figure's own body. */
const SIZE = {
  shoulders: BODY.shoulderHalf * 2,
  hips: BODY.hipHalf * 2,
  torso: Math.hypot(BODY.spineLow + BODY.spineHigh[0], BODY.spineHigh[1]),
  upperArm: BODY.upperArm,
  forearm: BODY.forearm,
  thigh: BODY.thigh,
  shin: BODY.shin,
} as const

const percentile = (values: number[], p: number): number => {
  if (!values.length) return NaN
  const sorted = [...values].sort((a, b) => a - b)
  return sorted[Math.min(sorted.length - 1, Math.max(0, Math.round(p * (sorted.length - 1))))]
}
const median = (values: number[]): number => percentile(values, 0.5)

/** Where a joint that was never seen is guessed from: the same joint on the other side, else its parent. */
const PARENT: Partial<Record<JointName, JointName>> = {
  left_wrist: 'left_elbow', right_wrist: 'right_elbow', left_elbow: 'left_shoulder', right_elbow: 'right_shoulder',
  left_ankle: 'left_knee', right_ankle: 'right_knee', left_knee: 'left_hip', right_knee: 'right_hip',
  left_eye: 'nose', right_eye: 'nose', left_ear: 'nose', right_ear: 'nose',
}
const twin = (name: JointName): JointName =>
  (name.startsWith('left_') ? name.replace('left_', 'right_') : name.replace('right_', 'left_')) as JointName

/** Step 1: picture fractions to picture-height units, with every unseen joint filled in. */
function fill(frames: ReadonlyArray<CameraFrame>, aspect: number, mirrored: boolean, minConfidence: number): { track: Track2; coverage: number } {
  const n = frames.length
  const track: Track2 = frames.map(() => JOINTS.map(() => [NaN, NaN] as P2))
  let seen = 0
  for (let f = 0; f < n; f++) {
    for (let j = 0; j < JOINTS.length; j++) {
      const p = frames[f].points[j]
      if (!p || !(p[2] >= minConfidence) || !Number.isFinite(p[0]) || !Number.isFinite(p[1])) continue
      track[f][j] = [(mirrored ? 1 - p[0] : p[0]) * aspect, p[1]]
      seen++
    }
  }
  // gaps in time: blend between the nearest frames where the joint was seen
  const everSeen: boolean[] = []
  for (let j = 0; j < JOINTS.length; j++) {
    const known: number[] = []
    for (let f = 0; f < n; f++) if (!Number.isNaN(track[f][j][0])) known.push(f)
    everSeen[j] = known.length > 0
    if (!known.length) continue
    for (let f = 0; f < n; f++) {
      if (!Number.isNaN(track[f][j][0])) continue
      let before = -1, after = -1
      for (const k of known) { if (k < f) before = k; else if (after < 0) after = k }
      if (before < 0 || after < 0) { track[f][j] = [...track[before < 0 ? after : before][j]] as P2; continue }
      const t = (f - before) / (after - before)
      const p = track[before][j], q = track[after][j]
      track[f][j] = [p[0] + (q[0] - p[0]) * t, p[1] + (q[1] - p[1]) * t]
    }
  }
  // joints never seen at all: copy the other side, else hang them from their parent
  const order: JointName[] = ['left_shoulder', 'right_shoulder', 'left_hip', 'right_hip', 'left_elbow', 'right_elbow',
    'left_knee', 'right_knee', 'left_wrist', 'right_wrist', 'left_ankle', 'right_ankle', 'nose', 'left_eye', 'right_eye', 'left_ear', 'right_ear']
  const torsoSeen = everSeen[J.left_shoulder] || everSeen[J.right_shoulder] || everSeen[J.left_hip] || everSeen[J.right_hip]
  for (const name of order) {
    const j = J[name]
    if (everSeen[j]) continue
    const other = name === 'nose' ? -1 : J[twin(name)]
    const parent = PARENT[name]
    for (let f = 0; f < n; f++) {
      const at = track[f]
      if (other >= 0 && everSeen[other]) at[j] = [...at[other]] as P2
      else if (parent && everSeen[J[parent]]) {
        // continue the limb straight on (elbow → wrist as shoulder → elbow), or drop straight down
        const p = at[J[parent]]
        const g = PARENT[parent]
        const from = g && everSeen[J[g]] ? at[J[g]] : null
        at[j] = from ? [p[0] + (p[0] - from[0]) * 0.9, p[1] + (p[1] - from[1]) * 0.9] : [p[0], p[1] + 0.2]
      } else if (name === 'nose' && torsoSeen) {
        const ls = at[J.left_shoulder], rs = at[J.right_shoulder], lh = at[J.left_hip], rh = at[J.right_hip]
        const sx = (ls[0] + rs[0]) / 2, sy = (ls[1] + rs[1]) / 2
        const hx = (lh[0] + rh[0]) / 2, hy = (lh[1] + rh[1]) / 2
        const ok = Number.isFinite(sx + sy + hx + hy)
        at[j] = ok ? [sx + (sx - hx) * 0.42, sy + (sy - hy) * 0.42] : [0.5 * aspect, 0.2]
      } else if (name.endsWith('hip') && everSeen[J.left_shoulder]) {
        at[j] = [at[J[name.replace('hip', 'shoulder') as JointName]][0], at[J.left_shoulder][1] + 0.28]
      } else if (name.endsWith('shoulder') && everSeen[J.left_hip]) {
        at[j] = [at[J[name.replace('shoulder', 'hip') as JointName]][0], at[J.left_hip][1] - 0.28]
      } else {
        at[j] = [0.5 * aspect, 0.5] // nothing to go on: a body in the middle of the picture
      }
    }
    everSeen[j] = true
  }
  return { track, coverage: n ? seen / (n * JOINTS.length) : 0 }
}

/** Step 2: take the jitter out without delaying the movement (smoothed forward, then backward). */
function smooth(track: Track2, times: number[], ms: number): void {
  const n = track.length
  if (ms <= 0 || n < 3) return
  for (let j = 0; j < JOINTS.length; j++) {
    for (let c = 0; c < 2; c++) {
      for (let f = 1; f < n; f++) {
        const k = 1 - Math.exp(-Math.max(1, times[f] - times[f - 1]) / ms)
        track[f][j][c] = track[f - 1][j][c] + (track[f][j][c] - track[f - 1][j][c]) * k
      }
      for (let f = n - 2; f >= 0; f--) {
        const k = 1 - Math.exp(-Math.max(1, times[f + 1] - times[f]) / ms)
        track[f][j][c] = track[f + 1][j][c] + (track[f][j][c] - track[f + 1][j][c]) * k
      }
    }
  }
}

const gap = (a: P2, b: P2): number => Math.hypot(a[0] - b[0], a[1] - b[1])
const mid2 = (a: P2, b: P2): P2 => [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2]

/** Step 3: picture-height units per metre. Each bone is assumed to lie flat to the camera at some moment. */
function pictureScale(track: Track2): number {
  const candidates: number[] = []
  const bone = (a: JointName, b: JointName, real: number): void => {
    const v = percentile(track.map((at) => gap(at[J[a]], at[J[b]])), 0.9)
    if (v > 1e-4) candidates.push(v / real)
  }
  for (const s of SIDES) {
    bone(`${s}_hip`, `${s}_knee`, SIZE.thigh)
    bone(`${s}_knee`, `${s}_ankle`, SIZE.shin)
    bone(`${s}_shoulder`, `${s}_elbow`, SIZE.upperArm)
    bone(`${s}_elbow`, `${s}_wrist`, SIZE.forearm)
  }
  const torso = percentile(track.map((at) => gap(mid2(at[J.left_shoulder], at[J.right_shoulder]), mid2(at[J.left_hip], at[J.right_hip]))), 0.9)
  if (torso > 1e-4) candidates.push(torso / SIZE.torso, torso / SIZE.torso) // the torso is the steadiest measure
  const s = median(candidates)
  return Number.isFinite(s) && s > 1e-4 ? s : 0.4
}

/** How far out of the picture plane a bone of real length `real` must tilt to look `seen` long. */
function lift(seen: number, real: number): number {
  // Within 8 % of full length is treated as flat: there the estimate would amplify noise.
  const r = clamp(seen / real / 0.92, 0, 1)
  return real * Math.sqrt(1 - r * r)
}

/** Places `to` at exactly `real` metres from `from`, keeping its direction. */
function reach(from: V3, to: V3, real: number, fallback: V3): V3 {
  const d: V3 = [to[0] - from[0], to[1] - from[1], to[2] - from[2]]
  const l = Math.hypot(d[0], d[1], d[2])
  const u: V3 = l > 1e-6 ? [d[0] / l, d[1] / l, d[2] / l] : fallback
  return [from[0] + u[0] * real, from[1] + u[1] * real, from[2] + u[2] * real]
}

/**
 * Camera frames → 3D poses. Never throws on bad input: missing joints, empty points and a
 * single frame all give a standing-size figure on the floor.
 */
export function framesToTrack(input: ReadonlyArray<CameraFrame>, options: ReplayOptions = {}): ReplayTrack {
  const aspect = options.aspect ?? 3 / 4
  const frames = input.filter((f) => f && Array.isArray(f.points))
  const n = frames.length
  if (!n) return { frames: [], times: [], durationMs: 0, estimatedDepth: true, cameraAngle: 0, coverage: 0, peak: 0.5 }
  const t0 = frames[0].tMs
  const times = frames.map((f, i) => (Number.isFinite(f.tMs) ? f.tMs - t0 : i * 33))
  for (let i = 1; i < n; i++) if (!(times[i] > times[i - 1])) times[i] = times[i - 1] + 1
  const { track, coverage } = fill(frames, aspect, options.mirrored ?? false, options.minConfidence ?? 0.3)
  smooth(track, times, options.smoothingMs ?? 70)
  const s = pictureScale(track)

  // ---- which way is the person facing? heading 0 = toward the camera, 90 = toward picture right
  // The shoulders and hips look narrower the more the body turns; the nose says to which side.
  let vote = 0
  const turnCos: number[] = []
  for (const at of track) {
    const sh = (at[J.left_shoulder][0] - at[J.right_shoulder][0]) / s / SIZE.shoulders
    const hp = (at[J.left_hip][0] - at[J.right_hip][0]) / s / SIZE.hips
    turnCos.push(clamp(sh * 0.65 + hp * 0.35, -1, 1))
    const m = mid2(at[J.left_shoulder], at[J.right_shoulder])
    vote += (at[J.nose][0] - m[0]) / s
    // knees point the way the body faces, which settles it when the face is hidden
    for (const side of SIDES) {
      const hip = at[J[`${side}_hip`]], knee = at[J[`${side}_knee`]], ankle = at[J[`${side}_ankle`]]
      vote += (knee[0] - (hip[0] + ankle[0]) / 2) / s * 0.5
    }
  }
  const sideSign = vote >= 0 ? 1 : -1
  const c = clamp(median(turnCos), -1, 1)
  const heading = Math.atan2(sideSign * Math.sqrt(1 - c * c), c)
  const fwd: V3 = [Math.sin(heading), 0, Math.cos(heading)] // camera space: x right, y up, z toward the camera
  const left: V3 = [Math.cos(heading), 0, -Math.sin(heading)]
  // how much of "forward" is out of the picture plane, softened so near-side views stay flat
  const out = clamp(fwd[2] * 3, -1, 1)

  const poses: Pose3D[] = []
  for (const at of track) {
    const p = (name: JointName): V3 => [at[J[name]][0] / s, -at[J[name]][1] / s, 0]
    const hipMid: V3 = [(p('left_hip')[0] + p('right_hip')[0]) / 2, (p('left_hip')[1] + p('right_hip')[1]) / 2, 0]
    const shMid2: V3 = [(p('left_shoulder')[0] + p('right_shoulder')[0]) / 2, (p('left_shoulder')[1] + p('right_shoulder')[1]) / 2, 0]
    // the torso leans forward when it looks short
    const torsoSeen = Math.hypot(shMid2[0] - hipMid[0], shMid2[1] - hipMid[1])
    const shMid: V3 = [shMid2[0], shMid2[1], lift(torsoSeen, SIZE.torso) * out]

    const pose = {} as Record<JointName, V3>
    // a pair of joints a known distance apart: the picture gives the tilt, the heading gives the depth
    const pair = (l: JointName, r: JointName, centre: V3, width: number): void => {
      const a = p(l), b = p(r)
      let d: V3 = [a[0] - b[0], a[1] - b[1], left[2] * width]
      const flat = Math.hypot(d[0], d[1])
      const room = Math.sqrt(Math.max(width * width - d[2] * d[2], 1e-6))
      d = flat > 1e-6 ? [d[0] / flat * room, d[1] / flat * room, d[2]] : [left[0] * width, 0, d[2]]
      pose[l] = [centre[0] + d[0] / 2, centre[1] + d[1] / 2, centre[2] + d[2] / 2]
      pose[r] = [centre[0] - d[0] / 2, centre[1] - d[1] / 2, centre[2] - d[2] / 2]
    }
    pair('left_hip', 'right_hip', hipMid, SIZE.hips)
    pair('left_shoulder', 'right_shoulder', shMid, SIZE.shoulders)

    for (const side of SIDES) {
      // legs: the knee comes forward of the hip, the ankle goes back from the knee
      const hip = pose[`${side}_hip`]
      const k2 = p(`${side}_knee`), a2 = p(`${side}_ankle`), h2 = p(`${side}_hip`)
      const thighSeen = Math.hypot(k2[0] - h2[0], k2[1] - h2[1])
      const knee = reach(hip, [hip[0] + k2[0] - h2[0], hip[1] + k2[1] - h2[1], hip[2] + lift(thighSeen, SIZE.thigh) * out], SIZE.thigh, [0, -1, 0])
      const shinSeen = Math.hypot(a2[0] - k2[0], a2[1] - k2[1])
      const ankle = reach(knee, [knee[0] + a2[0] - k2[0], knee[1] + a2[1] - k2[1], knee[2] - lift(shinSeen, SIZE.shin) * out], SIZE.shin, [0, -1, 0])
      pose[`${side}_knee`] = knee
      pose[`${side}_ankle`] = ankle
      // arms: the elbow drifts back when the hand is low and forward when it is raised; the hand comes forward
      const sh = pose[`${side}_shoulder`]
      const s2 = p(`${side}_shoulder`), e2 = p(`${side}_elbow`), w2 = p(`${side}_wrist`)
      const raised = w2[1] > e2[1] ? 1 : -0.4
      const upperSeen = Math.hypot(e2[0] - s2[0], e2[1] - s2[1])
      const elbow = reach(sh, [sh[0] + e2[0] - s2[0], sh[1] + e2[1] - s2[1], sh[2] + lift(upperSeen, SIZE.upperArm) * out * raised], SIZE.upperArm, [0, -1, 0])
      const foreSeen = Math.hypot(w2[0] - e2[0], w2[1] - e2[1])
      const wrist = reach(elbow, [elbow[0] + w2[0] - e2[0], elbow[1] + w2[1] - e2[1], elbow[2] + lift(foreSeen, SIZE.forearm) * out], SIZE.forearm, [0, -1, 0])
      pose[`${side}_elbow`] = elbow
      pose[`${side}_wrist`] = wrist
    }
    // head: follows the picture, with the depth a head of normal shape would have
    const head = (name: JointName, forward: number, sideways: number): void => {
      const q = p(name)
      pose[name] = [q[0] + shMid[0] - shMid2[0], q[1], shMid[2] + fwd[2] * forward + left[2] * sideways]
    }
    head('nose', 0.12, 0)
    head('left_eye', 0.09, 0.032)
    head('right_eye', 0.09, -0.032)
    head('left_ear', 0.01, 0.075)
    head('right_ear', 0.01, -0.075)
    poses.push(pose)
  }

  // ---- turn the body to face +z (so it lines up with the ideal animation), centre it, stand it on the floor
  const cosH = Math.cos(-heading), sinH = Math.sin(-heading)
  const turned = poses.map((pose) => {
    const o = {} as Record<JointName, V3>
    for (const name of JOINTS) {
      const [x, y, z] = pose[name]
      o[name] = [x * cosH + z * sinH, y, -x * sinH + z * cosH]
    }
    return o
  })
  const clearance = (name: JointName): number => (name.endsWith('ankle') ? BODY.ankleHeight : name.endsWith('wrist') || name.endsWith('elbow') ? 0.04 : 0.08)
  const lows = turned.map((pose) => Math.min(...JOINTS.map((name) => pose[name][1] - clearance(name))))
  const floor = percentile(lows, 0.1)
  // centred on the feet, which is also where the ideal animation stands
  const cx = median(turned.map((pose) => (pose.left_ankle[0] + pose.right_ankle[0]) / 2))
  const cz = median(turned.map((pose) => (pose.left_ankle[2] + pose.right_ankle[2]) / 2))
  const out3: Pose3D[] = turned.map((pose, f) => {
    const drop = Math.min(floor, lows[f]) // never let a frame dip under the floor
    const o = {} as Record<JointName, V3>
    for (const name of JOINTS) o[name] = [pose[name][0] - cx, pose[name][1] - drop, pose[name][2] - cz]
    return o
  })

  // ---- the turning point of the rep: where the body is furthest from how it started
  let peak = 0.5
  if (n > 2) {
    let best = -1
    for (let f = 0; f < n; f++) {
      let d = 0
      for (const name of JOINTS) d += Math.hypot(out3[f][name][0] - out3[0][name][0], out3[f][name][1] - out3[0][name][1], out3[f][name][2] - out3[0][name][2])
      if (d > best) { best = d; peak = times[f] / Math.max(1, times[n - 1]) }
    }
    peak = clamp(peak, 0.1, 0.9)
  }

  let cameraAngle = (-heading * 180) / Math.PI
  if (cameraAngle < -180) cameraAngle += 360
  return { frames: out3, times, durationMs: times[n - 1], estimatedDepth: true, cameraAngle, coverage, peak }
}

/** The pose at `progress` (0..1) through the replay, blended between frames. */
export function sampleTrack(track: ReplayTrack, progress: number): Pose3D | null {
  const n = track.frames.length
  if (!n) return null
  if (n === 1 || track.durationMs <= 0) return track.frames[0]
  const t = clamp(progress, 0, 1) * track.durationMs
  let i = 0
  let lo = 0, hi = n - 1
  while (lo < hi) { const m = (lo + hi + 1) >> 1; if (track.times[m] <= t) lo = m; else hi = m - 1 }
  i = Math.min(lo, n - 2)
  const k = clamp((t - track.times[i]) / (track.times[i + 1] - track.times[i]), 0, 1)
  const a = track.frames[i], b = track.frames[i + 1]
  const o = {} as Record<JointName, V3>
  for (const name of JOINTS) {
    o[name] = [a[name][0] + (b[name][0] - a[name][0]) * k, a[name][1] + (b[name][1] - a[name][1]) * k, a[name][2] + (b[name][2] - a[name][2]) * k]
  }
  return o
}

/**
 * Where the ideal animation should be when the replay is at `progress`, so both reach the
 * turning point of the rep together even if the person moved at a different pace.
 */
export function idealTime(track: ReplayTrack, animation: ExerciseAnimation, progress: number): number {
  const profile = repProfile(animation)
  const p = clamp(progress, 0, 1)
  const idealPeak = clamp(profile.peakT, 0.05, 0.95)
  return p <= track.peak ? (p / track.peak) * idealPeak : idealPeak + ((p - track.peak) / (1 - track.peak)) * (1 - idealPeak)
}

/**
 * Synthetic camera frames of an authored animation, as a camera at `viewAngle` would see it.
 * For demos and tests only; `noise` jitters the points and `drop` hides joints at random.
 */
export function fakeCameraFrames(
  poseAt: (t: number) => Pose3D,
  options: { frames?: number; durationMs?: number; viewAngle?: number; aspect?: number; noise?: number; drop?: number; hide?: ReadonlyArray<JointName>; seed?: number } = {},
): CameraFrame[] {
  const { frames = 40, durationMs = 2600, viewAngle = 60, aspect = 3 / 4, noise = 0, drop = 0, hide = [] } = options
  let seed = options.seed ?? 7
  const random = (): number => { seed = (seed * 1664525 + 1013904223) >>> 0; return seed / 4294967296 }
  const a = (viewAngle * Math.PI) / 180
  const right: V3 = [Math.cos(a), 0, -Math.sin(a)]
  const out: CameraFrame[] = []
  for (let f = 0; f < frames; f++) {
    const pose = poseAt(f / (frames - 1))
    const points = JOINTS.map((name) => {
      const q = pose[name]
      // the person fills about 70 % of the picture height
      const x = 0.5 + ((q[0] * right[0] + q[2] * right[2]) * 0.4) / aspect + (random() - 0.5) * noise
      const y = 0.88 - q[1] * 0.4 + (random() - 0.5) * noise
      const lost = hide.includes(name) || random() < drop
      return [x, y, lost ? 0.05 + random() * 0.1 : 0.75 + random() * 0.2]
    })
    out.push({ tMs: Math.round((f / (frames - 1)) * durationMs), points })
  }
  return out
}
