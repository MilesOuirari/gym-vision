/**
 * For the cardio and warm-up movements: smooth tracks that close their loop, feet that stay where
 * they stand, bouncing as gravity has it, hands that come to the floor and leave it, and the way
 * under a walker. Metres, seconds and degrees as everywhere.
 */
import { useRef } from 'react'
import type { Group } from 'three'
import { FOOT } from '../three/body/proportions'
import { addScaled, clamp, cross, DEG, distance, lerp, normalize, perpendicular, scale, sub, transpose, apply, type M3 } from '../three/vec'
import { HAND_REACH } from '../three/skeleton'
import { type Arm, type ArmFree, BODY, bothArms, bothLegs, type DemoPose, type FootOn, solveDemoPose, type V3 } from '../machines/demo'
import { Block, useDrive } from '../machines/kit'
import { smooth } from '../machines/shared/functional'
import { hipsUnder, mirrorArm, mirrorLeg } from './body'

export { smooth }
export const GRAVITY = 9.81
/** Height of the soles on a mat. */
export const MAT = 0.008

// ---------------------------------------------------------------- tracks

/** A moment, the value there, and (only where it matters, such as leaving the floor) how fast it changes, before and after. */
export type Key = readonly [at: number, value: number, slope?: number, after?: number]
/**
 * A smooth curve through the keys that never overshoots them, rests at its highest and lowest
 * points, and runs on into the next round of `total` without a jolt.
 */
export function curve(total: number, keys: readonly Key[]): (at: number) => number {
  const n = keys.length
  const at = (i: number): number => keys[((i % n) + n) % n][0] + Math.floor(i / n) * total
  const v = (i: number): number => keys[((i % n) + n) % n][1]
  const slope = keys.map((k, i) => {
    if (k[2] !== undefined) return k[2]
    const h0 = at(i) - at(i - 1), h1 = at(i + 1) - at(i)
    const d0 = (v(i) - v(i - 1)) / h0, d1 = (v(i + 1) - v(i)) / h1
    if (d0 * d1 <= 0) return 0
    const a = 2 * h1 + h0, b = h1 + 2 * h0
    return (a + b) / (a / d0 + b / d1)
  })
  return (time) => {
    const t = keys[0][0] + ((((time - keys[0][0]) % total) + total) % total)
    let i = 0
    while (i < n - 1 && t >= keys[i + 1][0]) i++
    const w = at(i + 1) - at(i)
    const u = (t - at(i)) / w, u2 = u * u, u3 = u2 * u
    return (2 * u3 - 3 * u2 + 1) * v(i) + (u3 - 2 * u2 + u) * w * (keys[i][3] ?? slope[i]) + (3 * u2 - 2 * u3) * v(i + 1) + (u3 - u2) * w * slope[(i + 1) % n]
  }
}

/**
 * Height of the hips `s` seconds after landing, against their height at that moment: the legs give
 * and push off again within `contact`, then the body flies for `air` seconds on a true parabola.
 */
export function bounce(s: number, contact: number, air: number): number {
  const v = (GRAVITY * air) / 2
  if (s < contact) return (-v * contact * Math.sin((Math.PI * s) / contact)) / Math.PI
  const a = s - contact
  return v * a - (GRAVITY * a * a) / 2
}

// ---------------------------------------------------------------- feet

const BALL_UP = 0.02
/** The ankle over a ball joint for a foot whose heel is up by `up` degrees: [y, z]. */
export const ankleFrom = (y: number, z: number, up: number): [number, number] => {
  const c = Math.cos(up * DEG), n = Math.sin(up * DEG), h = BODY.ankleHeight - BALL_UP
  return [y + h * c + FOOT.ball * n, z + h * n - FOOT.ball * c]
}
/**
 * The left foot by its ball: over `x`, `z`, `y` above the mat, heel `up` by so many degrees (−: toes up).
 * On the floor the toes stay flat; in the air they straighten.
 */
export function sole(x: number, y: number, z: number, up: number, { out = 6, knee = [0.12, 0.3, 1] as V3, floor = MAT } = {}): FootOn {
  const bent = up > 0 ? up * (1 - 0.8 * smooth(y / 0.05)) : 0
  const g = (up - bent) * DEG, a = out * DEG
  const forward: V3 = [Math.sin(a) * Math.cos(g), -Math.sin(g), Math.cos(a) * Math.cos(g)]
  const n: V3 = [Math.sin(a) * Math.sin(g), Math.cos(g), Math.cos(a) * Math.sin(g)]
  return { foot: addScaled([x, y + floor + BALL_UP, z], n, -BALL_UP), at: 'ball', up: n, forward, heel: bent, knee }
}

/**
 * How far the heel has to be up so that a planted foot bends no further than an ankle does while the
 * knee comes forward over it; at least `up`. For squatting down to the floor and getting up again.
 */
export function heelFor(hips: V3, z: number, y: number, up: number, most = 33): number {
  const T = BODY.thigh, S = BODY.shin
  let need = up
  for (let i = 0; i < 30; i++) {
    const [ay, az] = ankleFrom(MAT + BALL_UP + y, z, need)
    const dy = hips[1] - ay, dz = az - hips[2]
    const l = clamp(Math.hypot(dy, dz), 0.1, T + S - 1e-4)
    const knee = Math.acos(clamp((l * l - T * T - S * S) / (2 * T * S), -1, 1))
    const shin = knee - Math.atan2(dz, dy) - Math.atan2(S * Math.sin(knee), T + S * Math.cos(knee))
    need += 0.5 * (shin / DEG - most - need)
  }
  const d = up - need
  return Math.max(0, (up + need + Math.sqrt(d * d + 60)) / 2 - Math.max(0, 3.9 - Math.max(0, d) * 0.4))
}

export interface Step {
  /** Part of the cycle the foot stands. */
  duty: number
  /** Where the ball of the foot stands, and how far the heel is up through the stance (0..1). */
  z: number
  heel: (u: number) => number
  /** Half the distance between the feet, turn-out. */
  half?: number
  out?: number
  knee?: V3
  hips: (t: number) => V3
  /** The leg in the air: moment 0..1, thigh forward of vertical, knee bend, ankle (+ toes down). */
  swing: readonly (readonly [number, number, number, number])[]
}
type Angles = [thigh: number, knee: number, ankle: number]
/**
 * A left foot that stands on one spot for part of the cycle (from t = 0) and swings freely for the
 * rest, leaving and landing without a jolt: marching, running on the spot, mountain climbers.
 */
export function stepper(g: Step): (t: number) => FootOn {
  const { duty, half = 0.09 } = g
  const T = BODY.thigh, S = BODY.shin
  const side = (t: number): number => half - BODY.hipHalf - g.hips(t)[0]
  const stand = (t: number): Angles => {
    const up = g.heel(clamp(t / duty, 0, 1))
    const [ay, az] = ankleFrom(MAT + BALL_UP, g.z, up)
    const h = g.hips(t)
    const y = h[1] - ay, z = az - h[2]
    const l = Math.min(Math.hypot(y, z, side(t)), T + S - 1e-4)
    const knee = Math.acos(clamp((l * l - T * T - S * S) / (2 * T * S), -1, 1))
    const thigh = Math.atan2(z, y) + Math.atan2(S * Math.sin(knee), T + S * Math.cos(knee))
    return [thigh / DEG, knee / DEG, (thigh - knee) / DEG + up]
  }
  const e = 1e-3
  const rate = (a: Angles, b: Angles): Angles => [(b[0] - a[0]) / e, (b[1] - a[1]) / e, (b[2] - a[2]) / e]
  const keys = [{ t: duty, a: stand(duty) }, ...g.swing.map(([u, ...a]) => ({ t: duty + u * (1 - duty), a: a as Angles })), { t: 1, a: stand(0) }]
  const slopes = keys.map((k, i): Angles => {
    if (i === 0) return rate(stand(duty - e), stand(duty))
    if (i === keys.length - 1) return rate(stand(0), stand(e))
    const p = keys[i - 1], n = keys[i + 1]
    return [0, 1, 2].map((c) => (((k.a[c] - p.a[c]) / (k.t - p.t)) * (n.t - k.t) + ((n.a[c] - k.a[c]) / (n.t - k.t)) * (k.t - p.t)) / (n.t - p.t)) as Angles
  })
  return (time) => {
    const t = time - Math.floor(time)
    const o = { out: g.out, knee: g.knee ?? ([0.08, 0.25, 1] as V3) }
    if (t <= duty) return sole(half, 0, g.z, g.heel(t / duty), o)
    let i = 0
    while (i < keys.length - 2 && t > keys[i + 1].t) i++
    const a = keys[i], b = keys[i + 1], w = b.t - a.t
    const u = (t - a.t) / w, u2 = u * u, u3 = u2 * u
    const [thigh, knee, ankle] = [0, 1, 2].map((c) => (2 * u3 - 3 * u2 + 1) * a.a[c] + (u3 - 2 * u2 + u) * w * slopes[i][c] + (3 * u2 - 2 * u3) * b.a[c] + (u3 - u2) * w * slopes[i + 1][c])
    const h = g.hips(t)
    const k = knee * DEG
    const l = Math.sqrt(T * T + S * S + 2 * T * S * Math.cos(k) - side(t) ** 2)
    const line = thigh * DEG - Math.atan2(S * Math.sin(k), T + S * Math.cos(k))
    const up = ankle - thigh + knee
    const [dy, dz] = ankleFrom(0, 0, up)
    return sole(half, h[1] - l * Math.cos(line) - dy - BALL_UP - MAT, h[2] + l * Math.sin(line) - dz, up, o)
  }
}

// ---------------------------------------------------------------- the whole body on its hands and toes

/** Height of the middle of the shoulders over straight arms, hands `x` apart from the middle, and how far they are ahead of the palm when upright. */
export const PLANK_SHOULDER = 0.592
export const PALM_AHEAD = 0.08
/** The straight body on the hands and the balls of the feet for a place of the shoulders: hips, pitch, and where the balls stand. `sag` + lifts the hips. */
export function plankOn(shoulders: V3, { sag = 0, up = 66, bend = 5 } = {}): { hips: V3; pitch: number; ball: number } {
  const [ay, az] = ankleFrom(MAT + BALL_UP, 0, up)
  const leg = Math.sqrt(BODY.thigh ** 2 + BODY.shin ** 2 + 2 * BODY.thigh * BODY.shin * Math.cos(bend * DEG))
  let line = 18
  let hips: V3 = [0, 0, 0]
  for (let i = 0; i < 20; i++) {
    hips = hipsUnder(shoulders, 90 - (line - sag))
    line += (hips[1] - leg * Math.sin((line + sag) * DEG) - ay) / 1.32 / DEG
  }
  return { hips, pitch: 90 - (line - sag), ball: hips[2] - leg * Math.cos((line + sag) * DEG) - az }
}

// ---------------------------------------------------------------- arms

/** A direction part of the way from `a` to `b`. */
export const mixed = (a: V3, b: V3, k: number): V3 => normalize(lerp(a, b, k))

/** Joint angles of a free arm whose upper arm points along `dir` (real space) with the elbow bent `bend` degrees toward `toward`. */
export function armAlong(trunk: DemoPose, side: 'left' | 'right', dir: V3, bend: number, toward: V3, more: Partial<ArmFree> = {}): ArmFree {
  const chest = transpose(solveDemoPose({ ...trunk, arms: undefined, legs: undefined }).chest as M3)
  const sx = side === 'left' ? 1 : -1
  const u = normalize(apply(chest, dir))
  const f = apply(chest, perpendicular(toward, normalize(dir), [0, 0, 1]))
  const a = Math.asin(clamp(u[0], -1, 1)), x = Math.atan2(u[2], -u[1])
  // the bend direction in the upper arm's own frame
  const y1 = f[1] * Math.cos(x) - f[2] * Math.sin(x), z1 = f[1] * Math.sin(x) + f[2] * Math.cos(x)
  const x2 = f[0] * Math.cos(a) + y1 * Math.sin(a)
  const angles: ArmFree = { flex: x / DEG, abduct: (sx * a) / DEG, rotate: (sx * Math.atan2(x2, z1)) / DEG, bend, ...more }
  if (!more.palm) return angles
  // the hand goes straight on from the forearm, its palm as near to the wanted way as that allows
  const fore = addScaled(scale(normalize(dir), Math.cos(bend * DEG)), perpendicular(toward, normalize(dir), [0, 0, 1]), Math.sin(bend * DEG))
  const palm = perpendicular(more.palm, fore, [0, 0, 1])
  return { ...angles, palm, axis: cross(fore, palm) }
}

/**
 * The way the palm of an arm swinging forward and up faces when it is turned to the floor in front:
 * `raised` degrees from hanging it looks back, down, and overhead forward. `side` 1 left, −1 right.
 */
export const palmDownAt = (raised: number, side: 1 | -1): V3 => [-0.2 * side, -Math.sin(raised * DEG), -Math.cos(raised * DEG)]

/** A palm flat on the floor: where, where the fingers point, where the elbow points. */
export interface Plant { at: V3; fingers: V3; elbow: V3 }
export interface HandWay { free: ArmFree & { palm: V3 }; plant: Plant; /** 0 free … 1 on the floor. */ on: number }
const TIP = 7 * DEG
const FLAT = 0.025
/** An arm reaching for the floor straightens gently toward its full length. */
const LONG = 0.545, GIVE = 0.013
/**
 * Arms that swing freely, come down onto the floor, bear weight there without moving, and leave it
 * again. Everything in real coordinates (the right hand's x is negative).
 */
export function handsTo(trunk: DemoPose, left: HandWay, right: HandWay): { left: Arm; right: Arm } {
  const s = solveDemoPose({ ...trunk, legs: undefined, arms: { left: left.free, right: right.free } })
  const one = (h: HandWay, side: 'left' | 'right'): Arm => {
    const S = s.joints[`${side}_shoulder`] as V3, E = s.joints[`${side}_elbow`] as V3, W = s.joints[`${side}_wrist`] as V3
    const fore = normalize(sub(W, E))
    const n = perpendicular(h.free.palm, fore, [0, 0, -1])
    if (h.on <= 0) return { ...h.free, palm: n, axis: cross(fore, n), curl: 'open' }
    const off = HAND_REACH[side === 'left' ? 'L' : 'R'].fingers
    const { at, fingers, elbow } = h.plant
    const c = Math.cos(TIP), t = Math.sin(TIP)
    const to = normalize(fingers)
    // the hand turns to the floor before it gets there, and its fingers stay above it meanwhile
    const turn = 1 - (1 - h.on) ** 2.4
    const palm = normalize(lerp(addScaled([n[0] * c, n[1] * c, n[2] * c], fore, -t), [0, -1, 0], turn))
    const flat = perpendicular(lerp(addScaled([fore[0] * c, fore[1] * c, fore[2] * c], n, t), to, turn), palm, [0, 0, 1])
    const way = lerp(W, addScaled([at[0], at[1] + FLAT, at[2]], to, -off), h.on)
    const low = 0.034 + 0.2 * Math.max(0, -flat[1]) - way[1]
    const above: V3 = [way[0], way[1] + (low > 0 ? (low * low) / (low + 0.02) : 0), way[2]]
    // while it is on its way it goes no further than the arm is long
    const far = distance(above, S), long = far < LONG ? far : LONG + GIVE * (1 - Math.exp((LONG - far) / GIVE))
    const wrist = addScaled(S, normalize(sub(above, S)), long + (far - long) * h.on ** 8)
    const line = normalize(sub(wrist, S))
    const pole = lerp(perpendicular(sub(E, S), normalize(sub(W, S)), elbow), perpendicular(elbow, line), h.on)
    return { hand: addScaled(addScaled(wrist, palm, FLAT), flat, off), axis: [1, 0, 0], palm, flat, elbow: pole, curl: 'open' }
  }
  return { left: one(left, 'left'), right: one(right, 'right') }
}

/** The same pose in a mirror: what the left side did the right side does. */
export function mirrored(p: DemoPose): DemoPose {
  const arms = bothArms(p.arms), legs = bothLegs(p.legs)
  const turn = (a: DemoPose['pelvis']): DemoPose['pelvis'] => a && { pitch: a.pitch, roll: -(a.roll ?? 0), yaw: -(a.yaw ?? 0) }
  // a free hand's axis goes with its palm like a screw: in the mirror it runs the other way
  const flip = (a: Arm): Arm => { const m = mirrorArm(a); return 'hand' in m || !m.axis ? m : { ...m, axis: scale(m.axis, -1) } }
  const girdle = p.girdle && 'left' in p.girdle ? { left: p.girdle.right, right: p.girdle.left } : p.girdle
  return {
    hips: [-p.hips[0], p.hips[1], p.hips[2]], pelvis: turn(p.pelvis), spine: turn(p.spine), girdle,
    head: p.head && { pitch: p.head.pitch, yaw: -(p.head.yaw ?? 0) },
    arms: { left: flip(arms.right), right: flip(arms.left) },
    legs: { left: mirrorLeg(legs.right), right: mirrorLeg(legs.left) },
  }
}

// ---------------------------------------------------------------- the way under a walker

/**
 * A plain paved way running back under the figure: joints across it every `travel / slabs` metres,
 * so that everything has moved on by whole slabs when the stride closes.
 */
export function Way({ travel, slabs, long = 2.6, wide = 0.9 }: { travel: number; slabs: number; long?: number; wide?: number }) {
  const g = useRef<Group>(null)
  const gap = travel / slabs, line = 0.018, end = long / 2 - 0.01
  const count = Math.ceil(long / gap) + 1
  useDrive(({ t }) => {
    g.current?.children.forEach((c, i) => {
      const z = end - ((i * gap + t * travel) % (count * gap)) + line / 2
      const hi = Math.min(end, z + line / 2), lo = Math.max(-end, z - line / 2)
      c.visible = hi - lo > 1e-4
      c.position.z = (hi + lo) / 2
      c.scale.z = Math.max(1e-3, (hi - lo) / line)
    })
  })
  return (
    <>
      <Block at={[0, MAT / 2, 0]} size={[wide, MAT, long]} radius={0.003} finish="mat" solid="ignore" name="way" />
      <group ref={g}>{Array.from({ length: count }, (_, i) => <group key={i}><Block at={[0, MAT, 0]} size={[wide - 0.004, 0.006, line]} radius={0.001} finish="steel" solid="ignore" name="joint" /></group>)}</group>
    </>
  )
}

