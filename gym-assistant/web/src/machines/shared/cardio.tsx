/** Cardio machines: running and walking on a moving belt, endless belts and stairs, fans, cranks and pedals. */
import { type ReactNode, useRef } from 'react'
import type { Group } from 'three'
import { FOOT } from '../../three/body/proportions'
import { add, addScaled, clamp, DEG, normalize, sub } from '../../three/vec'
import { type Arm, type ArmFree, BODY, type DemoPose, type FootOn, mirrorX, opposite, type V3 } from '../demo'
import { Beam, Block, Carry, type Finish, Skin, Swing, Tube, useDrive } from '../kit'

const TAU = Math.PI * 2

// ---------------------------------------------------------------- half a turn apart

/** Both feet from the path of the left one: the right does the same, mirrored, half a cycle later. */
export function legsApart(left: (t: number) => FootOn, t: number): { left: FootOn; right: FootOn } {
  return { left: left(t), right: mirrorFoot(left(opposite(t))) }
}
export const mirrorFoot = (f: FootOn): FootOn => ({ ...f, foot: mirrorX(f.foot), up: f.up && mirrorX(f.up), forward: f.forward && mirrorX(f.forward), knee: f.knee && mirrorX(f.knee) })
/** The same for arms that hold moving handles or swing freely. */
export function armsApart(left: (t: number) => Arm, t: number): { left: Arm; right: Arm } {
  const a = left(opposite(t))
  const right: Arm = 'hand' in a
    ? { ...a, hand: mirrorX(a.hand), axis: mirrorX(a.axis), palm: mirrorX(a.palm), elbow: a.elbow && mirrorX(a.elbow) }
    : { ...a, axis: a.axis && mirrorX(a.axis), palm: a.palm && mirrorX(a.palm) }
  return { left: left(t), right }
}
/** A direction in the plane of the machine: `deg` above straight ahead. */
export const ahead = (deg: number): V3 => [0, Math.sin(deg * DEG), Math.cos(deg * DEG)]
export const outOf = (deg: number): V3 => [0, Math.cos(deg * DEG), -Math.sin(deg * DEG)]

// ---------------------------------------------------------------- running and walking

/** The ground under a runner. `s` is the distance forward along it from the middle. */
export type Ground = (s: number) => { p: V3; up: V3; forward: V3 }
/** Flat, `y` high at z = 0, rising forward by `slope` degrees. */
export const flat = (y: number, slope = 0): Ground => (s) => ({ p: addScaled([0, y, 0], ahead(slope), s), up: outOf(slope), forward: ahead(slope) })
/** A hollow of radius `r`, lowest (height `y`) at z = `z`. */
export const hollow = (y: number, r: number, z = 0): Ground => (s) => {
  const a = (s - z) / r
  return { p: [0, y + r * (1 - Math.cos(a)), z + r * Math.sin(a)], up: [0, Math.cos(a), -Math.sin(a)], forward: [0, Math.sin(a), Math.cos(a)] }
}

export interface Stride {
  ground: Ground
  /** Metres the belt runs back in one cycle (a left and a right step). */
  travel: number
  /** Part of the cycle the foot is on the belt (running ~0.35, walking ~0.6). */
  duty: number
  /** Where the ball of the foot lands, ahead of the middle. */
  touch: number
  /** How far the toes point up when landing, and the heel has risen when leaving, degrees. */
  strike: number
  off: number
  /** Landing on the ball of the foot instead, with the heel this high already (pushing and sprinting). */
  toes?: number
  /** The part of the stance after which the heel starts to rise. */
  heelOff?: number
  /** Half the distance between the feet, and how far the toes turn out. */
  half?: number
  out?: number
  /** The point between the hip joints at t. */
  hips: (t: number) => V3
  /** The leg while it swings through: moment of the swing 0..1, thigh forward of vertical, knee bend, ankle (+ toes down). */
  swing: readonly (readonly [number, number, number, number])[]
}

type Angles = [thigh: number, knee: number, ankle: number]

/**
 * One foot through a whole stride. On the belt it moves exactly with it: it lands heel first (or
 * flat), lies flat, then rolls up over the toes. In the air the leg folds and the knee drives
 * forward. t = 0 is the moment the left foot lands.
 */
export function strider(g: Stride): (t: number) => FootOn {
  const { ground, travel, duty, heelOff = 0.45, half = 0.085, out = 5, toes } = g
  const dx = half - BODY.hipHalf
  const MID = (FOOT.ball - 0.038) / 2
  const HEEL = -0.05
  const BALL_UP = 0.02 // the foot rolls about the joint at the ball; the toes stay flat

  const stance = (t: number): { ankle: V3; tilt: number; heel: number } => {
    const u = clamp(t / duty, 0, 1)
    const on = ground(g.touch - travel * t - (FOOT.ball - MID))
    const land = 0.22
    const lift = toes !== undefined ? -toes - (g.off - toes) * u : u < land ? g.strike * (1 - u / land) ** 2 : u > heelOff ? -g.off * ((u - heelOff) / (1 - heelOff)) ** 1.9 : 0
    const a = lift * DEG
    const f = add(addScaled([0, 0, 0], on.forward, Math.cos(a)), addScaled([0, 0, 0], on.up, Math.sin(a)))
    const n = add(addScaled([0, 0, 0], on.up, Math.cos(a)), addScaled([0, 0, 0], on.forward, -Math.sin(a)))
    const c = lift > 0 ? HEEL : FOOT.ball
    const up = lift > 0 ? 0 : BALL_UP
    const pivot = addScaled(addScaled(on.p, on.forward, c - MID), on.up, up)
    return { ankle: addScaled(addScaled(pivot, n, FOOT.ankleHeight - up), f, -c), tilt: Math.atan2(f[1], f[2]) / DEG, heel: Math.max(0, -lift) }
  }
  const T = BODY.thigh, S = BODY.shin
  const toAngles = (t: number): Angles => {
    const { ankle, tilt } = stance(t)
    const h = g.hips(t)
    const y = h[1] - ankle[1], z = ankle[2] - h[2]
    const l = Math.min(Math.hypot(y, z, dx), T + S - 1e-4)
    const knee = Math.acos(clamp((l * l - T * T - S * S) / (2 * T * S), -1, 1))
    const thigh = Math.atan2(z, y) + Math.atan2(S * Math.sin(knee), T + S * Math.cos(knee))
    return [thigh / DEG, knee / DEG, (thigh - knee) / DEG - tilt]
  }
  const fromAngles = (t: number, a: Angles): { ankle: V3; tilt: number } => {
    const h = g.hips(t)
    const knee = a[1] * DEG
    const l = Math.sqrt(T * T + S * S + 2 * T * S * Math.cos(knee) - dx * dx)
    const line = a[0] * DEG - Math.atan2(S * Math.sin(knee), T + S * Math.cos(knee))
    return { ankle: [0, h[1] - l * Math.cos(line), h[2] + l * Math.sin(line)], tilt: a[0] - a[1] - a[2] }
  }
  // The swing: a smooth curve through the given leg positions that leaves and meets the belt at the belt's own speed.
  const e = 1e-3
  const rate = (a: Angles, b: Angles): Angles => [(b[0] - a[0]) / e, (b[1] - a[1]) / e, (b[2] - a[2]) / e]
  const keys = [
    { t: duty, a: toAngles(duty) },
    ...g.swing.map(([u, th, kn, an]) => ({ t: duty + u * (1 - duty), a: [th, kn, an] as Angles })),
    { t: 1, a: toAngles(0) },
  ]
  const slopes: Angles[] = keys.map((k, i) => {
    if (i === 0) return rate(toAngles(duty - e), toAngles(duty))
    if (i === keys.length - 1) return rate(toAngles(0), toAngles(e))
    const p = keys[i - 1], n = keys[i + 1]
    return [0, 1, 2].map((c) => {
      const d0 = (k.a[c] - p.a[c]) / (k.t - p.t), d1 = (n.a[c] - k.a[c]) / (n.t - k.t)
      return (d0 * (n.t - k.t) + d1 * (k.t - p.t)) / (n.t - p.t)
    }) as Angles
  })
  const swing = (t: number): { ankle: V3; tilt: number; heel: number } => {
    let i = 0
    while (i < keys.length - 2 && t > keys[i + 1].t) i++
    const a = keys[i], b = keys[i + 1]
    const w = b.t - a.t
    const u = clamp((t - a.t) / w, 0, 1)
    const u2 = u * u, u3 = u2 * u
    // the toes straighten once they are off the belt
    const w01 = (t - duty) / (1 - duty)
    const heel = g.off * (1 - ease(w01, 0, 0.3)) + (toes ?? 0) * ease(w01, 0.8, 1)
    return { heel, ...fromAngles(t, [0, 1, 2].map((c) =>
      (2 * u3 - 3 * u2 + 1) * a.a[c] + (u3 - 2 * u2 + u) * w * slopes[i][c] + (3 * u2 - 2 * u3) * b.a[c] + (u3 - u2) * w * slopes[i + 1][c]) as Angles) }
  }

  return (time) => {
    const t = time - Math.floor(time)
    const { ankle, tilt, heel } = t <= duty ? stance(t) : swing(t)
    const ball = addScaled(addScaled([half, ankle[1], ankle[2]], outOf(tilt), BALL_UP - FOOT.ankleHeight), ahead(tilt), FOOT.ball)
    const f = ahead(tilt + heel)
    const up = outOf(tilt + heel)
    return { foot: addScaled(ball, up, -BALL_UP), at: 'ball', forward: normalize([Math.sin(out * DEG), f[1], f[2]]), up, heel, knee: [0.05, 0.25, 1] }
  }
}

/** The hips over a stride: lowest at `lowest` (the middle of the stance) and again half a cycle later. */
export const bob = (t: number, y: number, by: number, lowest: number): number => y - by * Math.cos(2 * TAU * (t - lowest))
/** +1 when the left leg is furthest forward, −1 when the right one is. */
export const legSwing = (t: number, forward = 0.92): number => Math.cos(TAU * (t - forward))

/** An arm swinging against its own leg, elbow bent, hands loosely closed. For `armsApart`. */
export function swingArm({ back = 42, front = 18, bend = 88, more = 14, forward = 0.92, abduct = 9, turnIn = 16 } = {}): (t: number) => ArmFree {
  return (t) => {
    const s = -legSwing(t, forward) // +1 with the arm in front
    return { flex: (front - back) / 2 + ((front + back) / 2) * s, bend: bend + more * s, abduct, rotate: -turnIn, palm: [-1, 0, 0.1], axis: [0, 1, 0.2], curl: 'neutral' }
  }
}
/** Shoulders turning with the arms, against the pelvis, which turns with the legs. */
export function counterTurn(t: number, pelvis = 5, shoulders = 7, forward = 0.92): { pelvis: number; spine: number } {
  const s = legSwing(t, forward)
  return { pelvis: -pelvis * s, spine: (pelvis + shoulders) * s }
}

// ---------------------------------------------------------------- endless belts, stairs and ladders

export interface LoopPath { length: number; at: (s: number) => { p: V3; out: V3 } }
/** A closed way in the y–z plane through close-set points [y, z], run in the order given. `turn` 1 if that is top → back → bottom → front. */
export function loopPath(points: readonly (readonly [number, number])[], turn: 1 | -1 = 1): LoopPath {
  const n = points.length
  const s = [0]
  for (let i = 0; i < n; i++) s.push(s[i] + Math.hypot(points[(i + 1) % n][0] - points[i][0], points[(i + 1) % n][1] - points[i][1]))
  const length = s[n]
  return {
    length,
    at: (d) => {
      const w = ((d % length) + length) % length
      let lo = 0, hi = n
      while (hi - lo > 1) { const m = (lo + hi) >> 1; if (s[m] <= w) lo = m; else hi = m }
      const a = points[lo], b = points[(lo + 1) % n]
      const l = s[lo + 1] - s[lo] || 1
      const u = (w - s[lo]) / l
      const dy = (b[0] - a[0]) / l, dz = (b[1] - a[1]) / l
      return { p: [0, a[0] + (b[0] - a[0]) * u, a[1] + (b[1] - a[1]) * u], out: [0, -dz * turn, dy * turn] }
    },
  }
}
/** The way of a belt over two rollers: `top(z)` is its upper side, running backwards from `front` to `back`. */
export function beltPath(front: number, back: number, r: number, top: (z: number) => number, bottom: (z: number) => number = (z) => top(z) - 2 * r): LoopPath {
  const pts: [number, number][] = []
  const N = 60
  for (let i = 0; i <= N; i++) { const z = front + ((back - front) * i) / N; pts.push([top(z), z]) }
  const arc = (y0: number, y1: number, z: number, dir: number): void => {
    for (let i = 1; i < 12; i++) { const a = (i / 12) * Math.PI; pts.push([(y0 + y1) / 2 + ((y0 - y1) / 2) * Math.cos(a), z + dir * r * Math.sin(a)]) }
  }
  arc(top(back), bottom(back), back, -1)
  for (let i = 0; i <= N; i++) { const z = back + ((front - back) * i) / N; pts.push([bottom(z), z]) }
  arc(bottom(front), top(front), front, 1)
  return loopPath(pts)
}

/**
 * `count` equal things riding round a loop, evenly spaced: slats, stripes, steps, rungs. Draw one
 * around the origin: x across, y out of the belt. `travel` is how far the belt has run at t; over
 * a whole cycle it must be a whole number of spacings (path.length / count).
 */
export function Riders({ path, count, travel, upright = false, children }: { path: LoopPath; count: number; travel: (t: number) => number; upright?: boolean; children: (i: number) => ReactNode }) {
  const g = useRef<Group>(null)
  useDrive(({ t }) => {
    const d = travel(t)
    g.current?.children.forEach((c, i) => {
      const { p, out } = path.at((i / count) * path.length + d)
      c.position.set(p[0], p[1], p[2])
      c.rotation.set(upright ? 0 : Math.atan2(out[2], out[1]), 0, 0)
    })
  })
  return <group ref={g}>{Array.from({ length: count }, (_, i) => <group key={i}>{children(i)}</group>)}</group>
}

// ---------------------------------------------------------------- parts

/** A thin hoop. */
export function Ring({ at, axis = [1, 0, 0], r, tube = 0.005, finish = 'steel' }: { at: V3; axis?: V3; r: number; tube?: number; finish?: Finish }) {
  const a = normalize(axis)
  return (
    <mesh position={at as [number, number, number]} rotation={Math.abs(a[0]) > 0.9 ? [0, Math.PI / 2, 0] : Math.abs(a[1]) > 0.9 ? [Math.PI / 2, 0, 0] : [0, 0, 0]} castShadow name="ring" userData={{ solid: 'ignore' }}>
      <torusGeometry args={[r, tube, 8, 64]} />
      <Skin of={finish} />
    </mesh>
  )
}

/** A fan wheel in a wire cage, turning `turns` times per cycle (a whole number). `axis` across (x) or fore and aft (z). */
export function Fan({ at, r = 0.27, width = 0.12, axis = 'x', turns = 2, blades = 10 }: { at: V3; r?: number; width?: number; axis?: 'x' | 'z'; turns?: number; blades?: number }) {
  const a: V3 = axis === 'x' ? [1, 0, 0] : [0, 0, 1]
  const round = (ang: number, rad: number, off: number): V3 => axis === 'x'
    ? [at[0] + off, at[1] + Math.cos(ang) * rad, at[2] + Math.sin(ang) * rad]
    : [at[0] + Math.sin(ang) * rad, at[1] + Math.cos(ang) * rad, at[2] + off]
  return (
    <group>
      <Swing pivot={at} axis={a} angle={(_, t) => t * 360 * turns}>
        <Tube from={addScaled(at, a, -width * 0.3)} to={addScaled(at, a, width * 0.3)} r={r * 0.2} finish="accent" solid="ignore" segments={28} />
        {Array.from({ length: blades }, (_, i) => {
          const w = (i / blades) * TAU
          return <Beam key={i} from={round(w, r * 0.18, 0)} to={round(w, r * 0.9, 0)} w={width * 0.5} d={0.006} face={sub(round(w + 0.01, r, 0), round(w, r, 0))} finish={i === 0 ? 'touch' : 'accent'} solid="ignore" />
        })}
      </Swing>
      {[1, -1].map((s) => (
        <group key={s}>
          {[0.98, 0.78, 0.58, 0.38].map((f) => <Ring key={f} at={addScaled(at, a, s * (width / 2 + (1 - f) * 0.02))} axis={a} r={r * f} tube={f === 0.98 ? 0.009 : 0.0028} finish={f === 0.98 ? 'dark' : 'steel'} />)}
          {Array.from({ length: 12 }, (_, i) => <Tube key={i} from={round((i / 12) * TAU, r * 0.15, s * (width / 2 + 0.015))} to={round((i / 12) * TAU, r * 0.98, s * (width / 2))} r={0.0028} finish="steel" solid="ignore" segments={6} />)}
          <Tube from={addScaled(at, a, s * (width / 2))} to={addScaled(at, a, s * (width / 2 + 0.03))} r={r * 0.17} finish="dark" solid="ignore" segments={28} />
        </group>
      ))}
      {Array.from({ length: 16 }, (_, i) => <Tube key={i} from={round((i / 16) * TAU, r * 0.98, -width / 2)} to={round((i / 16) * TAU, r * 0.98, width / 2)} r={0.004} finish="dark" solid="ignore" segments={6} />)}
    </group>
  )
}

/** Cranks and tilting pedals under the feet of `foot` (the left foot's path; the right is half a turn later). */
export function CrankSet({ centre, r, foot, x = 0.075, turns = 1, long = 0.1 }: { centre: V3; r: number; foot: (t: number) => FootOn; x?: number; turns?: 1 | -1; long?: number }) {
  const first = sub(foot(0).foot, centre)
  const l = Math.hypot(first[1], first[2])
  const end: V3 = [0, (first[1] / l) * r, (first[2] / l) * r]
  return (
    <>
      <Swing pivot={centre} angle={(_, t) => t * 360 * turns}>
        {([1, -1] as const).map((s) => (
          <group key={s}>
            <Beam from={[s * x, centre[1], centre[2]]} to={[s * x, centre[1] + s * end[1], centre[2] + s * end[2]]} w={0.02} d={0.032} finish="steel" solid="ignore" />
            <Tube from={[s * (x - 0.01), centre[1] + s * end[1], centre[2] + s * end[2]]} to={[s * (x + 0.075), centre[1] + s * end[1], centre[2] + s * end[2]]} r={0.009} finish="steel" solid="ignore" />
          </group>
        ))}
      </Swing>
      <Tube from={[centre[0] - x - 0.012, centre[1], centre[2]]} to={[centre[0] + x + 0.012, centre[1], centre[2]]} r={0.024} finish="steel" solid="ignore" />
      <FollowFeet foot={foot}>{() => (
        <>
          <Block at={[0, 0, -0.012]} size={[0.095, long, 0.022]} radius={0.006} finish="touch" name="pedal" />
        </>
      )}</FollowFeet>
    </>
  )
}
/** Puts a part under each foot, drawn around the origin: local y heel to toe, local z out of the sole, origin at the foot's point. */
export function FollowFeet({ foot, right = (t) => mirrorFoot(foot(opposite(t))), children }: { foot: (t: number) => FootOn; /** The right foot's own path, in real coordinates. */ right?: (t: number) => FootOn; children: (side: 1 | -1) => ReactNode }) {
  return <>{([1, -1] as const).map((s) => {
    const f = s === 1 ? foot : right
    return <Carry key={s} at={(_, t) => f(t).foot} along={(_, t) => f(t).forward ?? [0, 0, 1]} front={(_, t) => f(t).up ?? [0, 1, 0]}>{children(s)}</Carry>
  })}</>
}

/** The deck of a flat treadmill: belt with running stripes, foot rails on both sides, rear roller, feet. */
export function TreadDeck({ path, stripes, travel, top, front, back, half = 0.31 }: { path: LoopPath; stripes: number; travel: number; top: number; front: number; back: number; half?: number }) {
  const mid = (front + back) / 2
  return (
    <>
      <Block at={[0, top - 0.045, mid]} size={[0.5, 0.07, front - back - 0.04]} radius={0.02} finish="dark" name="deck" />
      <Block at={[0, top - 0.008, mid]} size={[0.48, 0.016, front - back]} radius={0.004} finish="belt" name="belt" />
      <Tube from={[-0.24, top - 0.045, back]} to={[0.24, top - 0.045, back]} r={0.044} finish="belt" />
      <Riders path={path} count={stripes} travel={(t) => t * travel}>{() => <Block at={[0, 0, 0]} size={[0.47, 0.004, 0.022]} radius={0.001} finish="frame" solid="ignore" />}</Riders>
      {([1, -1] as const).map((s) => (
        <group key={s}>
          <Beam from={[s * half, top - 0.06, back - 0.06]} to={[s * half, top - 0.06, front + 0.12]} w={0.12} d={0.11} face={[0, 1, 0]} />
          <Beam from={[s * half, top, back - 0.04]} to={[s * half, top, front - 0.02]} w={0.09} d={0.016} face={[0, 1, 0]} finish="rubber" />
          <Block at={[s * half, (top - 0.11) / 2, back + 0.04]} size={[0.07, top - 0.11, 0.1]} finish="rubber" name="foot" />
          <Block at={[s * half, (top - 0.11) / 2, front + 0.06]} size={[0.07, top - 0.11, 0.1]} finish="rubber" name="foot" />
        </group>
      ))}
    </>
  )
}

export type Legs = DemoPose['legs']

// ---------------------------------------------------------------- linkages in the y–z plane

/** The joint that is `a` from A and `b` from B (points [y, z]); `side` 1 takes the lower of the two places, −1 the upper. */
export function joint2(A: V3, a: number, B: V3, b: number, side: 1 | -1 = 1): V3 {
  const dy = B[1] - A[1], dz = B[2] - A[2]
  const d = Math.hypot(dy, dz)
  const m = (a * a - b * b + d * d) / (2 * d)
  const h = Math.sqrt(Math.max(0, a * a - m * m))
  const y = A[1] + (dy * m) / d, z = A[2] + (dz * m) / d
  const p: V3 = [0, y + (dz * h) / d, z - (dy * h) / d]
  const q: V3 = [0, y - (dz * h) / d, z + (dy * h) / d]
  return (p[1] < q[1]) === (side === 1) ? p : q
}
/** Direction of a → b in the plane, as degrees above straight ahead. */
export const rise = (a: V3, b: V3): number => Math.atan2(b[1] - a[1], b[2] - a[2]) / DEG

/** A bar from one moving point to another, `x` out to the side; `w` across. */
export function Link({ from, to, x, w = 0.05, d = 0.05, finish = 'accent' }: { from: (t: number) => V3; to: (t: number) => V3; x: number; w?: number; d?: number; finish?: Finish }) {
  const a0 = from(0), b0 = to(0)
  const l = Math.hypot(b0[1] - a0[1], b0[2] - a0[2])
  return (
    <Carry at={(_, t) => { const a = from(t); return [x, a[1], a[2]] }} along={(_, t) => { const a = from(t), b = to(t); return [0, b[1] - a[1], b[2] - a[2]] }} front={(_, t) => { const a = from(t), b = to(t); return [0, b[2] - a[2], a[1] - b[1]] }}>
      <Beam from={[0, 0, 0]} to={[0, l, 0]} w={w} d={d} finish={finish} solid="ignore" />
    </Carry>
  )
}

/** The big foot platforms of an elliptical, stepper or stair pedal, with a raised rim: for <FollowFeet>. Origin on the surface under the middle of the foot. */
export function Platform({ width = 0.15, long = 0.36, at = 0.0 }: { width?: number; long?: number; at?: number }) {
  return (
    <>
      <Block at={[0, at, -0.014]} size={[width, long, 0.026]} radius={0.012} finish="touch" name="pedal" />
      <Block at={[0, at, -0.032]} size={[width * 0.8, long * 0.9, 0.02]} radius={0.006} finish="dark" solid="ignore" />
      <Block at={[0, at + long / 2 - 0.006, 0.006]} size={[width, 0.014, 0.05]} radius={0.006} finish="touch" solid="ignore" />
      {[-0.28, -0.1, 0.08, 0.26].map((f) => <Block key={f} at={[0, at + f * long, 0.0005]} size={[width * 0.8, 0.012, 0.003]} radius={0.001} finish="dark" solid="ignore" />)}
    </>
  )
}

// ---------------------------------------------------------------- pedalling

/**
 * The left foot on a round pedal stroke, ball of the foot over the axle. `from` is where the
 * pedal is at t = 0, degrees past the top (0 top, 90 front); it turns forward. `sole` is how far
 * above straight ahead the toes point on average, `rock` how much the foot tips on the way round.
 */
export function pedalStroke({ centre, r = 0.17, x = 0.115, from = 0, sole = -6, rock = 12 }: { centre: V3; r?: number; x?: number; from?: number; sole?: number; rock?: number }): (t: number) => FootOn {
  return (t) => {
    const a = t * TAU + from * DEG
    const d = sole - rock * Math.sin(a - 0.55 * TAU)
    const axle: V3 = [x, centre[1] + Math.cos(a) * r, centre[2] + Math.sin(a) * r]
    return { foot: addScaled(axle, outOf(d), 0.012), at: 'ball', forward: normalize([0.03, ahead(d)[1], ahead(d)[2]]), up: outOf(d), knee: [0.05, 0.3, 1] }
  }
}

/** 0 before `from`, 1 after `to`, smooth between (`from` < `to`). For movements made of parts that start one after the other. */
export function ease(t: number, from: number, to: number): number {
  const u = clamp((t - from) / (to - from), 0, 1)
  return u * u * u * (10 - 15 * u + 6 * u * u)
}
/** Goes 0 → 1 between a and b, and back 1 → 0 between c and d. d may be past 1: the end then runs over into the next cycle. */
export function pulse(t: number, a: number, b: number, c: number, d: number): number {
  const down = (x: number): number => 1 - ease(x, c, d)
  return d > 1 && t < d - 1 ? Math.max(down(t + 1), ease(t, a, b)) : t < c ? ease(t, a, b) : down(t)
}
