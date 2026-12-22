/** Parts shared by the pressing and fly machines: lever arms, seats, plate horns, frames. */
import type { ReactNode } from 'react'
import { add, addScaled, cross, distance, normalize, scale, sub } from '../../three/vec'
import { BODY, CONTACT, turned, turnedDir, type V3 } from '../demo'
import { Beam, Bent, Block, Both, Cable, Cushion, type Finish, FloorBar, Handle, Pivot, Plates, Pulley, stackTop, Tube, WeightStack } from '../kit'
import { backPad, seatPad, shouldersOf, trunkOf } from './body'

/** The left shoulder joint of a figure with a straight trunk. */
export const shoulderOf = (hips: V3, lean: number): V3 => add(shouldersOf(hips, lean), [BODY.shoulderHalf, 0, 0])
/** A point given from the left shoulder in the trunk's own directions: out to the side, toward the head, out of the chest. */
export function fromShoulder(hips: V3, lean: number, out: number, up: number, front: number): V3 {
  const t = trunkOf(lean)
  return addScaled(addScaled(add(shoulderOf(hips, lean), [out, 0, 0]), t.up, up), t.front, front)
}

/**
 * How far a lever has to turn (degrees; `way` −1 swings a hanging arm's lower end forward or a
 * forward-pointing arm up) until its handle is `reach` metres from the shoulder. 0.63 is an arm
 * just short of straight.
 */
export function sweep(grip: V3, pivot: V3, axis: V3, shoulder: V3, reach = 0.63, way: 1 | -1 = -1): number {
  let best = 0
  for (let a = 4; a < 110; a += 0.05) {
    if (distance(turned(grip, pivot, axis, a * way), shoulder) >= reach) return a * way
    best = a * way
  }
  return best
}

/**
 * Where a lever has to turn so that its handle passes through both `a` and `b`: on the line
 * square to the way between them, `far` metres off, on the side given by `toward` (z, seen from the
 * middle: −1 behind, 1 in front). Keeps the x of `a`.
 */
export function pivotFor(a: V3, b: V3, far: number, toward: 1 | -1 = -1): V3 {
  const m: V3 = [a[0], (a[1] + b[1]) / 2, (a[2] + b[2]) / 2]
  const d = normalize([0, b[1] - a[1], b[2] - a[2]])
  const p: V3 = [0, -d[2], d[1]]
  return addScaled(m, p, far * (Math.sign(p[2] || 1) === toward ? 1 : -1))
}

/** A bent tube that the clipping check can see. Lever arms and curved frames. */
export function BentArm({ points, r = 0.028, finish = 'accent', tension = 0.3 }: { points: readonly V3[]; r?: number; finish?: Finish; tension?: number }) {
  const n = points.length
  const cap = (end: V3, inner: V3): ReactNode => {
    const d = normalize(sub(end, inner))
    return <Tube from={addScaled(end, d, -0.012)} to={addScaled(end, d, 0.006)} r={r * 1.06} finish="dark" solid="ignore" />
  }
  return (
    <group>
      <Bent points={points} r={r} finish={finish} tension={tension} />
      {cap(points[0], points[1])}
      {cap(points[n - 1], points[n - 2])}
      <group visible={false}>
        {points.slice(1).map((p, i) => <Tube key={i} from={points[i]} to={p} r={r} name="arm" />)}
      </group>
    </group>
  )
}

/** Plates on a horn welded to a lever, with a collar where it is welded on and a spring clip outside. */
export function Horn({ at, dir, count = 2, r = 0.2 }: { at: V3; dir: V3; count?: number; r?: number }) {
  const d = normalize(dir)
  const outer = 0.03 + count * 0.041
  return (
    <group>
      <Tube from={addScaled(at, d, -0.02)} to={addScaled(at, d, 0.022)} r={0.042} finish="accent" solid="ignore" />
      <Plates at={addScaled(at, d, 0.028)} dir={d} count={count} r={r} />
      <Tube from={addScaled(at, d, outer + 0.002)} to={addScaled(at, d, outer + 0.022)} r={0.032} finish="steel" solid="ignore" />
    </group>
  )
}

/** Plates kept on a storage peg of the frame. */
export function Storage({ at, dir, r = 0.16, count = 1 }: { at: V3; dir: V3; r?: number; count?: number }) {
  return <Plates at={at} dir={dir} count={count} r={r} thick={0.03} />
}

/** Seat and back pad on their brackets, with a telescoping seat post. The back pad's length starts just above the seat. */
export function PressSeat({ hips, lean, seatTilt = 0, post = 0.1, width = 0.38, depth = 0.4, back = 0.76, backWidth = 0.3, backAlong, column, lever = true }: {
  hips: V3; lean: number; /** Front edge raised by this many degrees. */ seatTilt?: number; /** z of the seat post. */ post?: number
  width?: number; depth?: number; back?: number; backWidth?: number; /** Middle of the back pad from the hips. */ backAlong?: number
  /** Where the back pad is bolted to: a point of the frame behind it. */ column?: V3; lever?: boolean
}) {
  const seat = seatPad(hips, depth / 2 - 0.09)
  const n = turnedDir([0, 1, 0], [1, 0, 0], -seatTilt)
  const l = turnedDir([0, 0, 1], [1, 0, 0], -seatTilt)
  const at: V3 = addScaled([seat.at[0], hips[1] - CONTACT.hipToSeat, hips[2]], l, depth / 2 - 0.09)
  const under = at[1] - 0.09 + Math.sin((-seatTilt * Math.PI) / 180) * (at[2] - post)
  const pad = backPad(hips, lean, backAlong ?? back / 2 - 0.02)
  const t = trunkOf(lean)
  const behind = addScaled(pad.at, t.front, -0.095)
  return (
    <group>
      <Cushion at={at} normal={n} long={l} size={[width, depth]} thick={0.075} name="seat" />
      <Cushion {...pad} size={[backWidth, back]} thick={0.075} name="back pad" />
      <Beam from={[0, 0.05, post]} to={[0, Math.max(0.2, under - 0.13), post]} w={0.085} d={0.085} />
      <Beam from={[0, 0.16, post]} to={[0, under + 0.02, post]} w={0.062} d={0.062} finish="steel" />
      {lever && <Tube from={[0.03, Math.max(0.2, under - 0.16), post]} to={[0.085, Math.max(0.2, under - 0.16), post]} r={0.012} finish="red" solid="ignore" />}
      <Beam from={addScaled(behind, t.up, -back * 0.36)} to={addScaled(behind, t.up, back * 0.36)} w={0.07} d={0.045} face={t.front} />
      {column && <Beam from={behind} to={column} w={0.055} d={0.055} face={t.up} />}
    </group>
  )
}

/** The grip at the end of a lever, `at` its middle, running along `bar` (written for the left; `side` −1 mirrors it), with a steel stub to the arm at `arm`. */
export function Grip({ at, bar, side = 1, half = 0.065, arm, r = 0.016 }: { at: V3; bar: V3; side?: 1 | -1; half?: number; arm?: V3; r?: number }) {
  const b = normalize(bar)
  const m = (p: V3): V3 => [side * p[0], p[1], p[2]]
  const from = addScaled(at, b, half)
  return (
    <group>
      {arm && <Tube from={m(arm)} to={m(addScaled(at, b, Math.sign(sub(arm, at)[0] * b[0] + sub(arm, at)[1] * b[1] + sub(arm, at)[2] * b[2]) * half * 0.9))} r={0.014} finish="steel" solid="ignore" />}
      <Handle from={m(from)} to={m(addScaled(at, b, -half))} r={r} />
    </group>
  )
}

/** The left hand on a handle that turns with its lever. */
export const onLever = (grip: V3, bar: V3, pivot: V3, axis: V3, angle: number): { hand: V3; axis: V3 } =>
  ({ hand: turned(grip, pivot, axis, angle), axis: turnedDir(bar, axis, angle) })

/** A strap through points lying on the body: flat side against it. */
export function Strap({ points, out, w = 0.045 }: { points: readonly V3[]; /** Which way the strap faces, per stretch. */ out: readonly V3[]; w?: number }) {
  return <>{points.slice(1).map((p, i) => <Beam key={i} from={points[i]} to={p} w={w} d={0.007} face={out[i]} finish="belt" solid="ignore" name="strap" />)}</>
}
/** A lap belt over the hips of someone sitting upright. */
export function LapBelt({ hips }: { hips: V3 }) {
  const h = (x: number, y: number, z: number): V3 => add(hips, [x, y, z])
  const side = [h(0.205, -0.09, 0.01), h(0.192, 0.03, 0.06), h(0.15, 0.1, 0.1), h(0.05, 0.118, 0.128)]
  const face: V3[] = [[1, 0.3, 0.2], [0.8, 0.6, 0.5], [0.3, 0.8, 0.7]]
  return (
    <group>
      <Strap points={side} out={face} />
      <Strap points={side.map((p) => [-p[0], p[1], p[2]] as V3)} out={face.map((p) => [-p[0], p[1], p[2]] as V3)} />
      <Beam from={h(-0.052, 0.119, 0.129)} to={h(0.052, 0.119, 0.129)} w={0.045} d={0.008} face={[0, 0.8, 0.6]} finish="belt" solid="ignore" />
      <Block at={h(0, 0.122, 0.133)} size={[0.055, 0.05, 0.014]} rot={[-50, 0, 0]} finish="steel" solid="ignore" />
    </group>
  )
}

/** The base most seated machines stand on: a spine front to back and a cross-bar at each end. */
export function Base({ front, back, half = 0.36, halfBack = half }: { front: number; back: number; half?: number; halfBack?: number }) {
  return (
    <group>
      <FloorBar from={[0, back]} to={[0, front]} w={0.08} />
      <FloorBar from={[-half, front]} to={[half, front]} />
      <FloorBar from={[-halfBack, back]} to={[halfBack, back]} />
    </group>
  )
}

/** A weight stack behind the seat, its cable running over the top of the tower and forward to a pulley at `to`. */
export function RearStack({ z, height = 1.8, lift, to, chosen = 6, width = 0.24 }: { z: number; height?: number; lift: (k: number, t: number) => number; to: V3; chosen?: number; width?: number }) {
  const y = stackTop(height)
  return (
    <group>
      <WeightStack at={[0, z]} height={height} lift={lift} chosen={chosen} width={width} />
      <Pulley at={[0, y + 0.02, z + 0.05]} />
      <Pulley at={to} r={0.045} />
      <Cable path={() => [[0, y + 0.075, z + 0.05], [0, to[1] + 0.045, to[2]]]} />
    </group>
  )
}

/**
 * A point on a fly arm that turns about a vertical shaft above the left shoulder: `deg` 0 is
 * straight out to the side, 90 straight ahead; `r` from the shaft, `y` the height, `c` toward the
 * side the arm closes to.
 */
export function flyAt(shaft: readonly [number, number], deg: number, r: number, y: number, c = 0): V3 {
  const a = (deg * Math.PI) / 180
  return [shaft[0] + r * Math.cos(a) - c * Math.sin(a), y, shaft[1] + r * Math.sin(a) + c * Math.cos(a)]
}
/** The turning axis of flyAt: positive degrees close the left arm. */
export const FLY_AXIS: V3 = [0, -1, 0]
/** The figure's left arm on an upright fly handle. The elbow keeps its bend and points back along the arc. */
export function flyArm(shaft: readonly [number, number], deg: number, r: number, y: number, droop = 0.25): { hand: V3; axis: V3; palm: V3; elbow: V3 } {
  const close = sub(flyAt(shaft, deg, 0, 0, 1), flyAt(shaft, deg, 0, 0, 0))
  return { hand: flyAt(shaft, deg, r, y), axis: [0, 1, 0], palm: close, elbow: [-close[0], -droop, -close[2]] }
}

/** A disc with a row of holes and a pin: where a press arm or fly arm is set to its start position. */
export function PinDisc({ at, axis, r = 0.1, from = 0, to = 180, pin = 90 }: { at: V3; axis: V3; r?: number; from?: number; to?: number; /** Angle of the pin on the disc. */ pin?: number }) {
  const a = normalize(axis)
  const u = normalize(Math.abs(a[1]) > 0.7 ? cross(a, [0, 0, 1]) : cross(a, [0, 1, 0]))
  const spot = (deg: number): V3 => addScaled(at, turnedDir(u, a, deg), r * 0.8)
  const n = Math.max(2, Math.round((to - from) / 24))
  return (
    <group>
      <Tube from={addScaled(at, a, -0.006)} to={addScaled(at, a, 0.006)} r={r} finish="steel" solid="ignore" segments={36} />
      {Array.from({ length: n + 1 }, (_, i) => {
        const p = spot(from + ((to - from) * i) / n)
        return <Tube key={i} from={addScaled(p, a, -0.0075)} to={addScaled(p, a, 0.0075)} r={r * 0.09} finish="dark" solid="ignore" segments={10} />
      })}
      <Tube from={addScaled(spot(pin), a, -0.03)} to={addScaled(spot(pin), a, 0.035)} r={0.011} finish="red" solid="ignore" />
    </group>
  )
}

export { add, addScaled, Beam, Block, Both, normalize, Pivot, scale, sub }
