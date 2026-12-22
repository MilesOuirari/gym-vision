/** Parts and geometry shared by the leg curls, hip and glute machines (group legs_b). */
import { add, addScaled, DEG, normalize, sub } from '../../three/vec'
import { BODY, CONTACT, type DemoPose, type V3 } from '../demo'
import { Beam, Bent, Block, Both, Cable, Cushion, FloorBar, FootPlate, Handle, Pivot, Plates, Pulley, stackTop, Swing, Tube, WeightStack } from '../kit'
import { backPad, seatPad, trunkOf } from './body'

// ---------------------------------------------------------------- a leg seen from the side

/** Direction of a limb in the side view: 0 hangs straight down, + swings forward, − backward. */
export const down = (deg: number): V3 => [0, -Math.cos(deg * DEG), Math.sin(deg * DEG)]
/** Out of the front of that limb (the shin's or the thigh's front). */
export const ahead = (deg: number): V3 => [0, Math.sin(deg * DEG), Math.cos(deg * DEG)]
/** Knee joint of a leg whose thigh points along `thigh` (world, see `down`). */
export const kneeOf = (hip: V3, thigh: number): V3 => addScaled(hip, down(thigh), BODY.thigh)
export const at = (x: number, p: V3): V3 => [x, p[1], p[2]]
/** Joint angle that makes the thigh point along `thigh` in the world when the pelvis is pitched. */
export const flexFor = (thigh: number, pitch: number): number => thigh + pitch

/** Centre of a roller on the back (curl) or front (extension) of the shin, `along` metres below the knee. */
export function rollerOn(knee: V3, shin: number, side: 'back' | 'front', along: number, r: number): V3 {
  const off = side === 'back' ? -(CONTACT.shinBack + r) : CONTACT.shinFront + r
  return addScaled(addScaled(knee, down(shin), along), ahead(shin), off)
}

// ---------------------------------------------------------------- weights

/**
 * A weight stack in its tower with the cable running over the top, down the front of the tower, along the
 * floor and up to where it winds onto a cam. `path` gives the points after the bottom of the tower.
 */
export function StackLine({ at: p, yaw = 90, height = 1.55, lift, path, plates = 14, chosen = 6 }: {
  at: readonly [number, number]; yaw?: number; height?: number; lift: (k: number, t: number) => number
  path: (k: number, t: number) => readonly V3[]; plates?: number; chosen?: number
}) {
  const f: V3 = [Math.sin(yaw * DEG), 0, Math.cos(yaw * DEG)]
  const side: V3 = [f[2], 0, -f[0]]
  const top: V3 = [p[0], stackTop(height), p[1]]
  const out = addScaled(top, f, 0.13)
  const low: V3 = [out[0], 0.13, out[2]]
  const back = addScaled([p[0], height / 2 + 0.02, p[1]], f, -0.085)
  return (
    <group>
      <WeightStack at={p} yaw={yaw} height={height} lift={lift} plates={plates} chosen={chosen} />
      <Block at={back} size={[0.29, height - 0.08, 0.012]} rot={[0, yaw, 0]} radius={0.004} finish="dark" name="shroud" />
      <Beam from={[p[0], height, p[1]]} to={addScaled([p[0], height, p[1]], f, 0.16)} w={0.05} d={0.04} face={[0, 1, 0]} />
      <Pulley at={addScaled(top, f, 0.045)} axis={side} r={0.04} />
      <Pulley at={addScaled(top, f, 0.095)} axis={side} r={0.035} />
      <Pulley at={add(low, [0, -0.02, 0])} axis={side} r={0.045} />
      <Beam from={[p[0], 0.05, p[1]]} to={addScaled([p[0], 0.05, p[1]], f, 0.17)} w={0.06} d={0.05} face={[0, 1, 0]} />
      <Cable path={(k, t) => [addScaled(top, f, 0.01), add(addScaled(top, f, 0.07), [0, 0.042, 0]), out, low, ...path(k, t)]} />
    </group>
  )
}

/** The disc a cable winds onto: fixed to the lever, on the pivot. */
export function Cam({ at: c, r = 0.085, axis = [1, 0, 0] }: { at: V3; r?: number; axis?: V3 }) {
  return (
    <group>
      <Tube from={addScaled(c, axis, -0.011)} to={addScaled(c, axis, 0.011)} r={r} finish="accent" solid="ignore" segments={36} />
      <Tube from={addScaled(c, axis, -0.015)} to={addScaled(c, axis, 0.015)} r={r * 0.72} finish="dark" solid="ignore" segments={32} />
      <Tube from={addScaled(c, axis, -0.02)} to={addScaled(c, axis, 0.02)} r={r * 0.22} finish="steel" solid="ignore" />
    </group>
  )
}

/**
 * Two levers joined by a rod of fixed length (seen from the side). `from` is where the first lever has carried the rod's
 * end; the second lever turns about `pivot` with its joint at radius `r`. Gives where that joint is: the lower of the two ways.
 */
export function linked(from: V3, pivot: V3, r: number, rod: number): V3 {
  const d = Math.hypot(from[1] - pivot[1], from[2] - pivot[2])
  const u = normalize([0, from[1] - pivot[1], from[2] - pivot[2]])
  const a = (r * r - rod * rod + d * d) / (2 * d)
  const h = Math.sqrt(Math.max(0, r * r - a * a))
  const one = (s: 1 | -1): V3 => [from[0], pivot[1] + u[1] * a + s * u[2] * h, pivot[2] + u[2] * a - s * u[1] * h]
  return one(1)[1] < one(-1)[1] ? one(1) : one(-1)
}
/** How far (degrees about +x) a point has turned about `pivot` between two places. */
export function turnedBy(pivot: V3, a: V3, b: V3): number {
  const at2 = (p: V3): number => Math.atan2(p[2] - pivot[2], p[1] - pivot[1])
  let d = (at2(b) - at2(a)) / DEG
  while (d > 180) d -= 360
  while (d < -180) d += 360
  return d
}

/**
 * A plate-loaded weight arm low on the frame, lifted by a rod from the leg lever. `from(k)` is the rod's end on the lever.
 * The arm turns on a shaft through `pivot` (x ignored) and points backward; the plates sit on its outer end at `x`, on the figure's right.
 */
export function WeightArm({ from, pivot, r, rod, x = -0.36, peg, plates = 2, size = 0.2 }: {
  from: (k: number) => V3; pivot: V3; r: number; rod: number; x?: number; /** Distance of the plates from the shaft. */ peg: number; plates?: number; size?: number
}) {
  const near = from(0)[0]
  const J = (k: number): V3 => linked(from(k), pivot, r, rod)
  const j0 = J(0)
  const d = normalize(sub(at(0, j0), at(0, pivot)))
  const end = addScaled(at(x, pivot), d, peg)
  return (
    <group>
      <Swing pivot={at(0, pivot)} angle={(k) => turnedBy(pivot, j0, J(k))}>
        <Tube from={at(near + 0.02, pivot)} to={at(x - 0.02, pivot)} r={0.022} finish="steel" />
        <Beam from={at(near, pivot)} to={at(near, j0)} w={0.03} d={0.05} finish="accent" />
        <Tube from={at(near - 0.02, j0)} to={at(near + 0.02, j0)} r={0.02} finish="dark" solid="ignore" />
        <Beam from={at(x, pivot)} to={addScaled(end, d, 0.03)} w={0.045} d={0.06} finish="accent" />
        <Plates at={add(end, [-0.045, 0, 0])} dir={[-1, 0, 0]} count={plates} r={size} />
      </Swing>
      <Cable path={(k) => [from(k), J(k)]} r={0.011} />
    </group>
  )
}

// ---------------------------------------------------------------- seats

/** Two hand grips beside a seat, on brackets from the seat frame. `y` is the seat surface. */
export function SeatGrips({ y, z, x = 0.27 }: { y: number; z: number; x?: number }) {
  return (
    <Both>{(s) => <group key={s}>
      <Tube from={[s * 0.03, y - 0.115, z]} to={[s * (x - 0.01), y - 0.1, z]} r={0.014} />
      <Tube from={[s * x, y - 0.105, z]} to={[s * x, y + 0.01, z]} r={0.014} />
      <Handle from={[s * x, y + 0.015, z - 0.075]} to={[s * x, y + 0.015, z + 0.075]} />
    </group>}</Both>
  )
}

// ---------------------------------------------------------------- glute kickbacks

/** Middle of the sole and its frame, for a leg in the side view with a foot at a right angle to the shin. */
export function soleOf(hip: V3, thigh: number, bend: number): { at: V3; up: V3; toes: V3 } {
  const shin = thigh - bend
  const ankle = addScaled(kneeOf(hip, thigh), down(shin), BODY.shin)
  return { at: addScaled(addScaled(ankle, down(shin), BODY.ankleHeight + 0.004), ahead(shin), 0.05), up: addScaled([0, 0, 0], down(shin), -1), toes: ahead(shin) }
}

/**
 * The kick lever: turns on a shaft in line with the hip joints at the figure's right side, passes behind the legs
 * and carries a foot plate in the middle lane. Drawn at the start of the rep; put it in a <Swing>.
 */
export function KickLever({ hip, sole, x = -0.42, back = 0.3 }: { hip: V3; sole: { at: V3; up: V3; toes: V3 }; x?: number; /** How far behind the plate the cross-bar passes. */ back?: number }) {
  const n = sole.up
  const plate = at(0, sole.at)
  const cross0 = addScaled(addScaled(plate, sole.toes, -back), n, -0.055)
  const heel = addScaled(addScaled(plate, sole.toes, 0.02), n, -0.055)
  return (
    <group>
      <Beam from={at(x, hip)} to={at(x, cross0)} w={0.04} d={0.065} finish="accent" />
      <Tube from={at(x - 0.02, cross0)} to={at(0.03, cross0)} r={0.024} finish="accent" />
      <Beam from={cross0} to={heel} w={0.05} d={0.04} face={n} finish="accent" />
      <Beam from={heel} to={addScaled(heel, n, 0.04)} w={0.07} d={0.07} finish="dark" />
      <FootPlate at={plate} normal={n} long={sole.toes} size={[0.17, 0.32]} />
      <Tube from={addScaled(addScaled(at(-0.085, plate), sole.toes, -0.15), n, 0.012)} to={addScaled(addScaled(at(0.085, plate), sole.toes, -0.15), n, 0.012)} r={0.012} finish="steel" solid="ignore" />
    </group>
  )
}

// ---------------------------------------------------------------- seated hip abduction and adduction

export interface HipSeatOptions {
  /** 'out': pads outside the knees, legs open. 'in': pads inside, legs close. */
  way: 'out' | 'in'
  /** Pads that flip over to either side of the knee, on a head in front of it. */
  combo?: boolean
  /** Angle of each thigh from straight ahead at the start and at the turning point. */
  start: number; end: number
  lean: number
  /** Which side the weight stack stands on. */
  stack: 1 | -1
}

/** The seated hip machine: each leg support turns about an upright axis in line with its hip joint, foot and pad together. */
export function hipSeat({ way, combo = false, start, end, lean, stack }: HipSeatOptions) {
  const hips: V3 = [0, 0.67, -0.12]
  const BEND = 80
  const seat = hips[1] - CONTACT.hipToSeat
  const base = seat - 0.145 // height of the leg supports under the seat
  const open = (k: number): number => start + (end - start) * k
  const a = start * DEG
  // a point of the left leg support, `d` metres along the thigh and `o` outward from it, as it is at the start
  const P = (d: number, o: number, y: number): V3 => [BODY.hipHalf + d * Math.sin(a) + o * Math.cos(a), y, hips[2] + d * Math.cos(a) - o * Math.sin(a)]
  const dir = (d: number, o: number): V3 => [d * Math.sin(a) + o * Math.cos(a), 0, d * Math.cos(a) - o * Math.sin(a)]
  const mirror = (s: number, p: V3): V3 => [s * p[0], p[1], p[2]]
  const sole = soleOf(hips, 90, BEND)
  const sd = sole.at[2] - hips[2]
  const turnVec = (v: V3): V3 => add([0, v[1], 0], dir(v[2], 0))
  const PAD_D = 0.385
  const face = way === 'out' ? 0.066 : -0.06 // side of the knee the pad touches
  const thick = combo ? 0.055 : way === 'out' ? 0.07 : 0.052
  const middle = face + Math.sign(face) * thick / 2
  const arm = combo ? 0.17 : way === 'out' ? 0.185 : middle // line the support runs along
  const HEAD = 0.555 // where the flipping head of the combo stands, in front of the knee
  const kneeY = hips[1] - 0.01
  const stackAt: readonly [number, number] = [stack * 0.68, -0.4]

  function Arm({ s }: { s: 1 | -1 }) {
    const M = (d: number, o: number, y: number): V3 => mirror(s, P(d, o, y))
    const F = (v: V3): V3 => mirror(s, v)
    const footY = sole.at[1] - 0.045
    const low = combo ? arm : way === 'out' ? arm : arm
    const front = combo ? HEAD : PAD_D + 0.03
    return (
      <Swing pivot={mirror(s, P(0, 0, 0))} axis={[0, 1, 0]} angle={(k) => s * (open(k) - start)}>
        <Pivot at={M(0, 0, base)} axis={[0, 1, 0]} r={0.045} width={0.08} />
        <Cam at={M(0, 0, base - 0.055)} axis={[0, 1, 0]} r={0.075} />
        <Bent points={[M(0, 0, base), M(0.07, low * 0.55, base), M(0.17, low, base), M(front * 0.75, low, base), M(front, low, base)]} r={way === 'in' && !combo ? 0.017 : 0.022} finish="accent" tension={0.35} />
        {/* down to the footrest */}
        <Bent points={[M(front - 0.02, low, base), M(sd - 0.02, low, base - 0.05), M(sd, low, footY + 0.05), M(sd, low * 0.8, footY), M(sd, 0, footY)]} r={0.017} finish="accent" tension={0.3} />
        <FootPlate at={M(sd, 0, sole.at[1])} normal={F(turnVec(sole.up))} long={F(turnVec(sole.toes))} size={[0.115, 0.28]} />
        <Tube from={M(sd, 0, footY - 0.005)} to={addScaled(M(sd, 0, sole.at[1]), F(turnVec(sole.up)), -0.02)} r={0.022} finish="dark" />
        {combo ? (
          <>
            <Bent points={[M(HEAD - 0.03, arm, base), M(HEAD, arm, base + 0.02), M(HEAD, arm * 0.4, base + 0.1), M(HEAD, 0, base + 0.16), M(HEAD, 0, kneeY)]} r={0.019} finish="accent" tension={0.4} />
            {/* the head the pad flips about, with its spring pin */}
            <Pivot at={M(HEAD, 0, kneeY)} axis={F(dir(1, 0))} r={0.036} width={0.05} />
            <Tube from={M(HEAD + 0.025, 0, kneeY + 0.052)} to={M(HEAD + 0.075, 0, kneeY + 0.052)} r={0.013} finish="red" solid="ignore" />
            <Tube from={M(HEAD + 0.03, 0, kneeY)} to={M(HEAD + 0.04, 0, kneeY)} r={0.066} finish="steel" solid="ignore" />
            <Bent points={[M(HEAD - 0.018, 0, kneeY), M(HEAD - 0.018, middle * 0.8, kneeY), M(HEAD - 0.04, middle, kneeY), M(PAD_D + 0.08, middle, kneeY)]} r={0.015} finish="accent" tension={0.35} />
          </>
        ) : way === 'out' ? (
          <Bent points={[M(PAD_D, arm, base), M(PAD_D, arm + 0.012, base + 0.06), M(PAD_D, arm, kneeY - 0.02), M(PAD_D, face + thick, kneeY)]} r={0.02} finish="accent" tension={0.3} />
        ) : (
          <Beam from={M(PAD_D, arm, base - 0.01)} to={M(PAD_D, arm, kneeY - 0.08)} w={0.026} d={0.05} face={F(dir(1, 0))} finish="accent" />
        )}
        <Cushion at={M(PAD_D, face, kneeY)} normal={F(dir(0, -Math.sign(face)))} long={way === 'out' || combo ? F(dir(1, 0)) : [0, 1, 0]} size={way === 'out' || combo ? [0.2, 0.25] : [0.21, 0.24]} thick={thick} board={way === 'out' || combo} name="knee pad" />
      </Swing>
    )
  }

  function Machine() {
    const xc = stack * (0.68 - 0.13)
    return (
      <group>
        <Cushion {...seatPad(hips, 0.09)} size={[0.42, 0.4]} name="seat" />
        <Cushion {...backPad(hips, lean, 0.33)} size={[0.38, 0.62]} name="back pad" />
        {/* seat frame, with the plate the two hip pivots sit in */}
        <Beam from={[-0.19, base + 0.055, hips[2]]} to={[0.19, base + 0.055, hips[2]]} w={0.12} d={0.03} face={[0, 1, 0]} />
        <Beam from={[0, base + 0.045, hips[2] - 0.22]} to={[0, base + 0.045, hips[2] + 0.2]} w={0.09} d={0.045} face={[0, 1, 0]} />
        <Beam from={[0, 0.04, hips[2] - 0.15]} to={[0, base + 0.04, hips[2] - 0.15]} w={0.1} d={0.1} />
        <Beam from={[0, base + 0.04, hips[2] - 0.2]} to={addScaled(backPad(hips, lean, 0.45).at, trunkOf(lean).front, -0.105)} w={0.07} d={0.05} />
        <FloorBar from={[0, hips[2] - 0.42]} to={[0, 0.44]} w={0.08} />
        <FloorBar from={[-0.3, 0.44]} to={[0.3, 0.44]} />
        <FloorBar from={[-stack * 0.34, hips[2] - 0.32]} to={[stack * 0.74, hips[2] - 0.32]} />
        <SeatGrips y={seat - 0.01} z={hips[2] - 0.04} x={0.265} />
        {/* lever that sets the start width */}
        <Bent points={[[-stack * 0.05, base + 0.02, hips[2] - 0.17], [-stack * 0.28, base + 0.02, hips[2] - 0.17], [-stack * 0.36, base + 0.06, hips[2] - 0.14], [-stack * 0.38, base + 0.17, hips[2] - 0.1]]} r={0.011} finish="steel" tension={0.3} />
        <Tube from={[-stack * 0.38, base + 0.17, hips[2] - 0.1]} to={[-stack * 0.386, base + 0.23, hips[2] - 0.08]} r={0.019} finish="red" solid="ignore" />
        <Tube from={[0, base - 0.075, hips[2] - 0.1]} to={[0, base - 0.035, hips[2] - 0.1]} r={0.035} finish="dark" solid="ignore" />
        <Both>{(s) => <Arm key={s} s={s} />}</Both>
        <Cable path={() => [[BODY.hipHalf, base - 0.055, hips[2] - 0.077], [0, base - 0.055, hips[2] - 0.07], [-BODY.hipHalf, base - 0.055, hips[2] - 0.077]]} />
        <StackLine at={stackAt} yaw={-stack * 90} height={combo ? 1.62 : 1.55} plates={combo ? 15 : 14} lift={(k) => 0.22 * k}
          path={() => [[stack * 0.16, 0.12, hips[2] - 0.075], [stack * 0.16, base - 0.055, hips[2] - 0.075]]} />
        <Beam from={[0, 0.06, hips[2] - 0.075]} to={[stack * 0.17, 0.06, hips[2] - 0.075]} w={0.05} d={0.05} face={[0, 1, 0]} />
        <Pulley at={[stack * 0.16, 0.12, hips[2] - 0.075]} axis={[0, 0, 1]} r={0.04} />
        <Pulley at={[xc, 0.11, -0.4]} axis={[0, 0, 1]} r={0.03} />
      </group>
    )
  }
  const pose = (k: number): DemoPose => ({
    hips,
    pelvis: { pitch: lean },
    head: { pitch: 7 },
    legs: { flex: flexFor(90, lean), abduct: open(k), bend: BEND, ankle: 0 },
    arms: { hand: [0.265, seat + 0.005, hips[2] - 0.04], axis: [0, 0, 1], palm: [-0.4, -1, 0], elbow: [0.5, -0.4, -1] },
  })
  const reachOut = 0.62
  const bounds: readonly [V3, V3] = [[stack < 0 ? -0.8 : -reachOut, 0, -0.62], [stack > 0 ? 0.8 : reachOut, combo ? 1.66 : 1.6, 0.62]]
  return { Machine, pose, bounds }
}
