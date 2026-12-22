/**
 * Parts and body paths shared by the bodyweight stations and cable machines: pull-ups and dips
 * (the hands stay, the body moves), cable attachments, straps and rings, the adjustable column.
 */
import { useRef } from 'react'
import { add, addScaled, cross, DEG, distance, dot, mid, normalize, perpendicular, sub } from '../../three/vec'
import { FOOT } from '../../three/body/proportions'
import { BODY, type DemoPose, type DemoSolve, type Girdle, lerpN, mirrorX, type V3 } from '../demo'
import { Beam, Block, Bent, Cable, Carry, FloorBar, Pulley, Skin, stackTop, Tube, WeightStack } from '../kit'

// ---------------------------------------------------------------- the body

/** The shoulder line of a chest leaning `pitch` once the shoulder blades have moved (`girdle` in a pose). */
export function girdled(s: V3, pitch: number, g: Girdle): V3 {
  const up = g.up ?? 0, back = g.back ?? 0, a = pitch * DEG
  return [s[0], s[1] + up * Math.cos(a) + back * Math.sin(a), s[2] + up * Math.sin(a) - back * Math.cos(a)]
}
/** Hip point that puts the middle of the shoulder line at `at`, for a pelvis pitch, a bend of the spine and moved shoulder blades. */
export function hipsUnder(at: V3, pitch: number, spine = 0, girdle: Girdle = {}): V3 {
  const a = pitch * DEG, b = (pitch + spine) * DEG
  const s = girdled(at, pitch + spine, { up: -(girdle.up ?? 0), back: -(girdle.back ?? 0) })
  const [h, f] = BODY.spineHigh
  const lo = BODY.spineLow
  return [
    s[0],
    s[1] - h * Math.cos(b) + f * Math.sin(b) - lo * Math.cos(a),
    s[2] - h * Math.sin(b) - f * Math.cos(b) - lo * Math.sin(a),
  ]
}

/** The ankle joint above a foot placed with `foot`, `up`, `forward`, `at` as in FootOn. */
export function ankleOver(foot: V3, up: V3, forward: V3, at: 'ball' | 'heel'): V3 {
  return addScaled(addScaled(foot, normalize(up), BODY.ankleHeight), normalize(forward), at === 'ball' ? -FOOT.ball : FOOT.heelBack * 0.6)
}
/** Hips and shoulders of a straight body leaning `lean` degrees from upright (+ forward) over the ankles, knees all but locked. */
export function straightBody(lean: number, ankle: V3): { hips: V3; shoulders: V3 } {
  const up: V3 = [0, Math.cos(lean * DEG), Math.sin(lean * DEG)]
  const front: V3 = [0, -up[2], up[1]]
  const h = addScaled([0, ankle[1], ankle[2]], up, BODY.thigh + BODY.shin - 0.003)
  return { hips: h, shoulders: addScaled(addScaled(h, up, BODY.spineLow + BODY.spineHigh[0]), front, BODY.spineHigh[1]) }
}

/**
 * Pull-up: hands fixed on a bar along x at [0, y, z], `half` metres from the middle. The body
 * rises from a straight-arm hang until the chin is over the bar, passing just behind it.
 */
export function pullUp(bar: readonly [number, number], half: number, k: number, more: Partial<DemoPose> = {}): DemoPose {
  const pitch = lerpN(-3, -15, k)
  const up = lerpN(-0.63, -0.1, k)
  // back first, so that the face goes round the bar
  const back = lerpN(-0.035, -0.18, 1 - (1 - k) ** 2)
  const girdle = { up: lerpN(0.035, -0.015, k), back: lerpN(0, 0.02, k) }
  return {
    hips: hipsUnder([0, bar[0] + up, bar[1] + back], pitch, 0, girdle),
    pelvis: { pitch }, girdle,
    head: { pitch: lerpN(-8, -2, k) },
    arms: { hand: [half, bar[0], bar[1]], axis: [1, 0, 0], palm: [0, 0, 1], elbow: [0.8, -1, 0.12] },
    legs: { flex: lerpN(4, 10, k), abduct: -4, bend: lerpN(6, 14, k), ankle: 28 },
    ...more,
  }
}

/**
 * Dip: hands fixed on two bars along z at ±`half`, height `y`, `z` the middle of the grip. The
 * body sinks between them until the upper arms are level, leaning forward, and presses up again.
 */
export function dip(y: number, half: number, z: number, k: number, more: Partial<DemoPose> = {}): DemoPose {
  const pitch = lerpN(6, 27, k)
  const girdle = { up: lerpN(-0.02, 0.018, k), back: lerpN(0, 0.015, k) }
  return {
    hips: hipsUnder([0, y + lerpN(0.628, 0.35, k), z + lerpN(0.045, 0.185, k)], pitch, 0, girdle),
    pelvis: { pitch }, girdle,
    head: { pitch: lerpN(2, -14, k) },
    arms: { hand: [half, y, z], axis: [0, 0, 1], palm: [-0.12, -1, 0], elbow: [0.28, 0.1, -1] },
    legs: { flex: lerpN(4, 12, k), abduct: -3, bend: lerpN(70, 78, k), ankle: 30 },
    ...more,
  }
}

/** Turns the direction `a` into `b` at constant speed: an arm of fixed length swinging in the shoulder. */
export function swing(a: V3, b: V3, k: number): V3 {
  const A = normalize(a), B = normalize(b)
  const w = Math.acos(Math.max(-1, Math.min(1, dot(A, B))))
  if (w < 1e-4) return B
  return normalize(addScaled(addScaled([0, 0, 0], A, Math.sin((1 - k) * w)), B, Math.sin(k * w)))
}

/**
 * An elbow that stays where it is while the forearm turns (curls, pushdowns). `shoulder` is the left
 * shoulder joint, `forward` how far the upper arm is lifted forward and `out` to the side (degrees),
 * `bend` the bend of the elbow, `side` where the bar lies on the fist: 1 underhand, −1 overhand.
 * Gives the middle of the hand, the forearm's direction and where the palm faces.
 */
export function forearm(shoulder: V3, forward: number, out: number, bend: number, side: 1 | -1 | 0, x?: number): { elbow: V3; hand: V3; dir: V3; palm: V3 } {
  const a = forward * DEG, o = out * DEG, b = (forward + bend) * DEG
  const elbow = addScaled(shoulder, [Math.sin(o), -Math.cos(a) * Math.cos(o), Math.sin(a) * Math.cos(o)], BODY.upperArm)
  let dir: V3 = [0, -Math.cos(b), Math.sin(b)]
  const reach = BODY.forearm + 0.0796
  if (x !== undefined) { const s = (x - elbow[0]) / reach, c = Math.sqrt(1 - s * s); dir = [s, dir[1] * c, dir[2] * c] }
  const palm: V3 = side === 0 ? [-1, 0, 0] : [0, side * dir[2], -side * dir[1]]
  return { elbow, dir, palm, hand: addScaled(addScaled(elbow, dir, reach), palm, 0.0158) }
}

/** The ring of a rope attachment whose strand enters the left hand at `entry`, `long` metres of rope away on the way to `to`. */
export function ropeRing(entry: V3, to: V3, long = 0.3): V3 {
  const m: V3 = [0, entry[1], entry[2]]
  return addScaled(m, normalize(sub([0, to[1], to[2]], m)), Math.sqrt(Math.max(0.01, long * long - entry[0] * entry[0])))
}

// ---------------------------------------------------------------- attachments

type At = (k: number, t: number, s: DemoSolve | null) => V3

/** A stirrup handle in a hand at `at`, gripped along `axis`, its straps meeting in a ring `long` metres toward `to` (the pulley). `ringOf` gives that ring: end the cable there. */
export function Stirrup({ at, axis, to, long = 0.15 }: { at: At; axis: At; to: V3; long?: number }) {
  const ends = (k: number, t: number, s: DemoSolve | null): [V3, V3, V3] => {
    const p = at(k, t, s), a = normalize(axis(k, t, s))
    return [addScaled(p, a, 0.062), addScaled(p, a, -0.062), ringOf(p, to, long)]
  }
  return (
    <group>
      <Carry at={at} along={axis}>
        <Tube from={[0, -0.058, 0]} to={[0, 0.058, 0]} r={0.016} finish="touch" solid="ignore" name="handle" />
        <Tube from={[0, -0.068, 0]} to={[0, -0.056, 0]} r={0.02} finish="steel" solid="ignore" />
        <Tube from={[0, 0.056, 0]} to={[0, 0.068, 0]} r={0.02} finish="steel" solid="ignore" />
      </Carry>
      <Cable path={(k, t, s) => { const [a, b, r] = ends(k, t, s); return [a, r, b] }} r={0.007} finish="belt" />
      <Carry at={(k, t, s) => ends(k, t, s)[2]} along={(k, t, s) => sub(to, at(k, t, s))}>
        <Tube from={[0, -0.012, 0]} to={[0, 0.035, 0]} r={0.011} finish="steel" solid="ignore" />
      </Carry>
    </group>
  )
}
export const ringOf = (hand: V3, to: V3, long = 0.15): V3 => addScaled(hand, normalize(sub(to, hand)), long)

/** The two-ended rope: from its ring to a rubber stopper just past each hand. `left` is the left hand, `end` the way the rope's end points out of it. */
export function RopeEnds({ ring, left, end }: { ring: At; left: At; end: At }) {
  const tip = (k: number, t: number, s: DemoSolve | null): V3 => addScaled(left(k, t, s), normalize(end(k, t, s)), 0.062)
  return (
    <group>
      <Carry at={ring}>
        <Tube from={[0, -0.02, 0]} to={[0, 0.02, 0]} r={0.017} finish="steel" solid="ignore" />
      </Carry>
      {[1, -1].map((m) => {
        const f = (v: V3): V3 => (m === 1 ? v : mirrorX(v))
        return (
          <group key={m}>
            <Cable path={(k, t, s) => { const l = left(k, t, s); return [ring(k, t, s), f(addScaled(l, normalize(end(k, t, s)), -0.045)), f(tip(k, t, s))] }} r={0.013} finish="touch" />
            <Carry at={(k, t, s) => f(tip(k, t, s))} along={(k, t, s) => f(end(k, t, s))}>
              <Tube from={[0, -0.012, 0]} to={[0, 0.026, 0]} r={0.024} finish="rubber" solid="ignore" />
            </Carry>
          </group>
        )
      })}
    </group>
  )
}

/** A bar held in both hands on one cable: straight, or with ends bent down like a lat bar. `up` = from the bar to its ring. */
export function CableBar({ at, up, width = 0.5, bent = 0 }: { at: At; up: At; width?: number; bent?: number }) {
  const w = width / 2
  return (
    <Carry at={at} along={up} front={() => [0, 0, 1]}>
      {bent > 0
        ? <Bent points={[[w, -bent, 0], [w - 0.13, 0, 0], [0, 0, 0], [-w + 0.13, 0, 0], [-w, -bent, 0]]} r={0.013} finish="steel" />
        : <Tube from={[-w, 0, 0]} to={[w, 0, 0]} r={0.013} finish="steel" solid="ignore" />}
      {[1, -1].map((s) => bent > 0
        ? <Tube key={s} from={[s * w, -bent, 0]} to={[s * (w - 0.13), 0, 0]} r={0.017} finish="touch" solid="ignore" name="handle" />
        : <Tube key={s} from={[s * 0.07, 0, 0]} to={[s * (w - 0.01), 0, 0]} r={0.0155} finish="touch" solid="ignore" name="handle" />)}
      <Tube from={[0, -0.018, 0]} to={[0, 0.04, 0]} r={0.017} finish="dark" solid="ignore" />
      <Tube from={[0, 0.03, 0]} to={[0, BAR_RING, 0]} r={0.008} finish="steel" solid="ignore" />
    </Carry>
  )
}
/** From the middle of a CableBar to where the cable is hooked on. */
export const BAR_RING = 0.07

/** A flat webbing strap between two moving points, `face` the way its flat side looks. */
export function Strap({ from, to, face = [0, 0, 1], w = 0.034, finish = 'belt' }: { from: At; to: At; face?: V3; w?: number; finish?: 'belt' | 'touch' | 'accent' | 'dark' }) {
  // drawn one metre long and stretched: straps between a buckle and a handle change length a little
  const g = useRef(null)
  return (
    <Carry at={(k, t, s) => mid(from(k, t, s), to(k, t, s))} along={(k, t, s) => sub(to(k, t, s), from(k, t, s))} front={() => face}>
      <group ref={g} scale={[1, distance(from(0, 0, null), to(0, 0, null)), 1]}>
        <mesh castShadow receiveShadow name="strap" userData={{ solid: 'ignore' }}>
          <boxGeometry args={[w, 1, 0.004]} />
          <Skin of={finish} />
        </mesh>
      </group>
    </Carry>
  )
}

// ---------------------------------------------------------------- cable columns

/**
 * A single adjustable column: one slim tower with its stack behind a perforated rail on which the
 * pulley carriage slides. `at` is the middle of the stack, `yaw` the way it faces.
 * The cable leaves at `exitAt(at, yaw, pulley)`.
 */
export function AdjustableColumn({ at, yaw = 0, pulley, height = 2.2, lift, end, rails = 0.075, base = true, stackPlates = 16 }: {
  at: readonly [number, number]; yaw?: number; pulley: number; height?: number; lift: (k: number, t: number) => number
  /** Where the cable ends; leave out for a column nobody is using. */
  end?: At
  rails?: number; base?: boolean; stackPlates?: number
}) {
  const f: V3 = [Math.sin(yaw * DEG), 0, Math.cos(yaw * DEG)]
  const side: V3 = [f[2], 0, -f[0]]
  const p = (s: number, y: number, z: number): V3 => addScaled(addScaled([at[0], y, at[1]], f, z), side, s)
  const exit = exitAt(at, yaw, pulley)
  const holes = Math.floor((height - 0.45) / 0.1)
  return (
    <group>
      <WeightStack at={at} yaw={yaw} height={height} plates={stackPlates} width={0.22} lift={lift} />
      {/* the shroud beside the stack and the rail in front */}
      <Beam from={p(0, height, 0)} to={p(0, height, 0.2)} w={0.06} d={0.05} face={[0, 1, 0]} />
      <Beam from={p(0, 0.035, 0)} to={p(0, 0.035, 0.2)} w={0.1} d={0.06} face={[0, 1, 0]} />
      {[1, -1].map((s) => <Tube key={s} from={p(s * rails, 0.05, 0.165)} to={p(s * rails, height, 0.165)} r={0.017} finish="steel" />)}
      <Beam from={p(-rails - 0.03, height, 0.165)} to={p(rails + 0.03, height, 0.165)} w={0.06} d={0.05} face={[0, 1, 0]} />
      <Beam from={p(-rails - 0.03, 0.045, 0.165)} to={p(rails + 0.03, 0.045, 0.165)} w={0.06} d={0.05} face={[0, 1, 0]} />
      <Beam from={p(0, 0.05, 0.15)} to={p(0, height, 0.15)} w={0.05} d={0.03} face={f} finish="dark" />
      {Array.from({ length: holes }, (_, i) => <Tube key={i} from={p(0, 0.25 + i * 0.1, 0.16)} to={p(0, 0.25 + i * 0.1, 0.1665)} r={0.009} finish="steel" solid="ignore" segments={12} />)}
      {/* carriage, pop pin and swivelling pulley */}
      <Beam from={p(-rails - 0.028, pulley, 0.18)} to={p(rails + 0.028, pulley, 0.18)} w={0.11} d={0.045} face={f} finish="accent" name="carriage" />
      <Tube from={p(rails + 0.02, pulley, 0.18)} to={p(rails + 0.07, pulley, 0.18)} r={0.009} finish="steel" />
      <Tube from={p(rails + 0.07, pulley, 0.18)} to={p(rails + 0.1, pulley, 0.18)} r={0.017} finish="red" />
      <Beam from={p(0.02, pulley, 0.19)} to={p(0.02, pulley, 0.27)} w={0.05} d={0.008} face={side} finish="steel" />
      <Beam from={p(-0.02, pulley, 0.19)} to={p(-0.02, pulley, 0.27)} w={0.05} d={0.008} face={side} finish="steel" />
      <Pulley at={addScaled(exit, [0, 1, 0], 0)} axis={side} r={0.04} />
      <Pulley at={p(0, stackTop(height), 0.06)} axis={side} r={0.055} />
      {/* the cable from the top pulley down to the carriage, and on to the floor pulley */}
      <Tube from={p(0, stackTop(height), 0.115)} to={p(0, 0.16, 0.115)} r={0.0045} finish="steel" solid="ignore" segments={8} />
      <Pulley at={p(0, 0.16, 0.08)} axis={side} r={0.036} />
      {base && <FloorBar from={[p(-0.34, 0, 0.17)[0], p(-0.34, 0, 0.17)[2]]} to={[p(0.34, 0, 0.17)[0], p(0.34, 0, 0.17)[2]]} />}
      {base && <FloorBar from={[p(-0.3, 0, -0.1)[0], p(-0.3, 0, -0.1)[2]]} to={[p(0.3, 0, -0.1)[0], p(0.3, 0, -0.1)[2]]} />}
      {end
        ? <Cable path={(k, t, s) => [exit, end(k, t, s)]} />
        : <Tube from={exit} to={add(exit, [0, -0.13, 0])} r={0.012} finish="steel" />}
    </group>
  )
}
/** The pulley of an AdjustableColumn, where its cable leaves. */
export function exitAt(at: readonly [number, number], yaw: number, pulley: number): V3 {
  return [at[0] + Math.sin(yaw * DEG) * 0.265, pulley, at[1] + Math.cos(yaw * DEG) * 0.265]
}
/** How far the stack has risen when the cable's end went from `start` to `now`. */
export const drawn = (exit: V3, start: V3, now: V3, ratio = 0.5): number => Math.max(0, (distance(now, exit) - distance(start, exit)) * ratio)

/** A steel bolt-on plate with four bolts, on a surface facing `normal`. */
export function BoltPlate({ at, normal, size = [0.1, 0.24], up = [0, 1, 0] }: { at: V3; normal: V3; size?: readonly [number, number]; up?: V3 }) {
  const n = normalize(normal), u = perpendicular(up, n, [0, 0, 1]), x = cross(u, n)
  return (
    <group>
      <Beam from={addScaled(at, u, -size[1] / 2)} to={addScaled(at, u, size[1] / 2)} w={size[0]} d={0.012} face={n} />
      {[1, -1].flatMap((a) => [1, -1].map((b) => {
        const c = addScaled(addScaled(at, u, a * size[1] * 0.38), x, b * size[0] * 0.3)
        return <Tube key={`${a}${b}`} from={c} to={addScaled(c, n, 0.014)} r={0.009} finish="steel" solid="ignore" segments={6} />
      }))}
    </group>
  )
}
/** A piece of plastered wall behind a machine; its front face is at `z`. */
export function Wall({ z, width = 1.9, height = 2.7, front = 1 }: { z: number; width?: number; height?: number; front?: 1 | -1 }) {
  return (
    <group>
      <Block at={[0, height / 2, z - front * 0.04]} size={[width, height, 0.08]} finish="mat" name="wall" />
      <Block at={[0, 0.06, z + front * 0.006]} size={[width, 0.12, 0.012]} finish="dark" solid="ignore" />
    </group>
  )
}

/** A free-standing gallows to hang straps from: two posts at ±`half`, a cross-beam whose underside is at `height`, at z = `z`. */
export function Gallows({ height, half = 0.8, z = 0, depth = 0.62 }: { height: number; half?: number; z?: number; depth?: number }) {
  return (
    <group>
      {[1, -1].map((s) => <group key={s}>
        <Beam from={[s * half, 0.04, z]} to={[s * half, height + 0.08, z]} w={0.075} d={0.075} />
        <FloorBar from={[s * half, z - depth]} to={[s * half, z + depth]} w={0.08} />
        {[1, -1].map((d) => <Beam key={d} from={[s * half, 0.07, z + d * depth * 0.75]} to={[s * half, 0.62, z + d * 0.03]} w={0.045} d={0.045} />)}
        <Beam from={[s * half, height - 0.3, z]} to={[s * (half - 0.3), height + 0.02, z]} w={0.045} d={0.045} face={[0, 0, 1]} />
      </group>)}
      <Beam from={[-half - 0.06, height + 0.04, z]} to={[half + 0.06, height + 0.04, z]} w={0.075} d={0.08} face={[0, 0, 1]} />
    </group>
  )
}

/** Where a point sits that is `a` from A and `b` from B in the y–z plane: of the two, the one lower down the body (away from `far`). */
export function between(A: V3, a: number, B: V3, b: number, x: number, far: V3): V3 {
  const dy = B[1] - A[1], dz = B[2] - A[2]
  const d = Math.hypot(dy, dz)
  const m = (a * a - b * b + d * d) / (2 * d)
  const h = Math.sqrt(Math.max(0, a * a - m * m))
  const uy = dy / d, uz = dz / d
  const one: V3 = [x, A[1] + uy * m - uz * h, A[2] + uz * m + uy * h]
  const two: V3 = [x, A[1] + uy * m + uz * h, A[2] + uz * m - uy * h]
  return distance([0, one[1], one[2]], [0, far[1], far[2]]) > distance([0, two[1], two[2]], [0, far[1], far[2]]) ? one : two
}
