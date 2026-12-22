/** Placing the trunk, and the parts the trunk machines share: benches with ankle rollers, crunch levers. */
import { useMemo } from 'react'
import { ExtrudeGeometry, Shape } from 'three'
import { add, addScaled, apply, DEG, distance, dot, normalize, rotX, rotZ, sub } from '../../three/vec'
import type { Grip } from '../../three/rig'
import { type Arm, type ArmFree, BODY, CONTACT, solveDemoPose, type V3 } from '../demo'
import { Beam, Block, Cable, Cushion, FloorBar, Handle, Pivot, Pulley, Roller, Skin, stackTop, Swing, Tube, WeightStack } from '../kit'
import { trunkOf } from './body'

// ---------------------------------------------------------------- frames in the side plane

/** A frame in the figure's side plane at `o`, its long direction pitched by `pitch` (0 up, + forward). `at(x, u, f)`: x to the left, u along, f out of the front. */
export interface Frame { o: V3; pitch: number; up: V3; front: V3; back: V3; down: V3; at: (x: number, u: number, f: number) => V3; dir: (x: number, u: number, f: number) => V3 }
export function frame(o: V3, pitch: number): Frame {
  const { up, front } = trunkOf(pitch)
  const neg = (v: V3): V3 => [-v[0], -v[1], -v[2]]
  const dir = (x: number, u: number, f: number): V3 => [x, up[1] * u + front[1] * f, up[2] * u + front[2] * f]
  return { o, pitch, up, front, back: neg(front), down: neg(up), dir, at: (x, u, f) => add(o, dir(x, u, f)) }
}

/** The bend of the lower back: the chest turns about this point when only the spine curls. */
export const spineOf = (hips: V3, pelvis: number): V3 => addScaled(hips, trunkOf(pelvis).up, BODY.spineLow)
/** Where the hips are when the bend of the lower back is at `spine`. */
export const hipsBelow = (spine: V3, pelvis: number): V3 => addScaled(spine, trunkOf(pelvis).up, -BODY.spineLow)
/** The chest's own frame, at the bend of the lower back: the shoulder line is at u 0.308, f 0.025. */
export const chestOf = (hips: V3, pelvis: number, spine = 0): Frame => frame(spineOf(hips, pelvis), pelvis + spine)
export const SHOULDER_U = BODY.spineHigh[0]
export const SHOULDER_F = BODY.spineHigh[1]

// ---------------------------------------------------------------- arms that travel with the chest

type Held = { hand: V3; axis: V3; palm: V3; elbow: V3; r?: number; curl?: Grip }
/**
 * An arm that touches the body itself (chest, head) keeps the same joint angles however the trunk
 * moves. It is solved once onto its place, written in the chest's frame ([x, u, f] for the left arm
 * or, with `sx` −1, real coordinates for the right), and handed on as angles.
 */
function onBody(sx: 1 | -1, a: Held): (c: Frame) => ArmFree {
  const c0 = chestOf([0, 1, 0], 0)
  const v = (p: V3): V3 => c0.dir(p[0], p[1], p[2])
  const held: Arm = { hand: c0.at(a.hand[0], a.hand[1], a.hand[2]), axis: v(a.axis), palm: v(a.palm), elbow: v(a.elbow), r: a.r, curl: a.curl }
  const side = sx === 1 ? 'left' : 'right'
  const j = solveDemoPose({ hips: [0, 1, 0], arms: sx === 1 ? { left: held, right: {} } : { left: {}, right: held } }).joints
  const upper = normalize(sub(j[`${side}_elbow`], j[`${side}_shoulder`]))
  const fore = normalize(sub(j[`${side}_wrist`], j[`${side}_elbow`]))
  const flex = Math.atan2(upper[2], -upper[1])
  const abduct = Math.asin(Math.max(-1, Math.min(1, sx * upper[0])))
  const w = apply(rotZ((-sx * abduct) / DEG), apply(rotX(flex / DEG), fore))
  const angles = { flex: flex / DEG, abduct: abduct / DEG, rotate: (sx * Math.atan2(w[0], w[2])) / DEG, bend: Math.acos(Math.max(-1, Math.min(1, -w[1]))) / DEG }
  return (c) => ({ ...angles, axis: c.dir(a.axis[0], a.axis[1], a.axis[2]), palm: c.dir(a.palm[0], a.palm[1], a.palm[2]), curl: a.curl })
}

const CROSS_L = onBody(1, { hand: [-0.125, 0.245, 0.135], axis: [0.42, 0.9, 0], palm: [0, 0, -1], elbow: [0.55, -1, 0.55], r: 0.012, curl: 'open' })
const CROSS_R = onBody(-1, { hand: [0.125, 0.2225, 0.185], axis: [-0.42, 0.9, 0], palm: [0, 0, -1], elbow: [-0.55, -1, 0.55], r: 0.012, curl: 'open' })
/** Arms crossed on the chest, each hand flat on the opposite side below the collarbone. */
export const armsCrossed = (c: Frame): { left: Arm; right: Arm } => ({ left: CROSS_L(c), right: CROSS_R(c) })

const HEAD: Held = { hand: [0.135, 0.475, 0.115], axis: [0.1, 0.35, 1], palm: [-1, 0, -0.2], elbow: [1, -0.25, 0.9], r: 0.01, curl: 'open' }
const HEAD_L = onBody(1, HEAD)
const HEAD_R = onBody(-1, { ...HEAD, hand: [-0.135, 0.475, 0.115], axis: [-0.1, 0.35, 1], palm: [1, 0, -0.2], elbow: [-1, -0.25, 0.9] })
/** Fingertips beside the head, elbows out. */
export const handsAtHead = (c: Frame): { left: Arm; right: Arm } => ({ left: HEAD_L(c), right: HEAD_R(c) })

// ---------------------------------------------------------------- levers that follow a sliding contact

/**
 * How far (degrees about +x, from its place at the start) a lever through `pivot` must turn so that
 * its roller stays against a flat part of the body. `start` is the roller's axis at the start,
 * `line` gives, at k, a point of the surface the roller's AXIS must lie on and the way out of it.
 * The roller may slide along the body, as the real one does; it never leaves it.
 */
export function followSurface(pivot: V3, start: V3, line: (k: number) => { p: V3; n: V3 }): (k: number) => number {
  const r = distance([0, start[1], start[2]], [0, pivot[1], pivot[2]])
  const angle = (k: number): number => {
    const { p, n } = line(k)
    const u = normalize(n)
    // points on the circle about the pivot whose distance along n is that of p
    const h = Math.max(-1, Math.min(1, (dot(sub(p, pivot), u)) / r))
    const base = Math.atan2(u[2], u[1])
    const s = Math.atan2(start[2] - pivot[2], start[1] - pivot[1])
    const a = base + Math.acos(h)
    const b = base - Math.acos(h)
    const guess = Math.atan2(p[2] - pivot[2], p[1] - pivot[1])
    const near = (x: number): number => Math.abs(Math.atan2(Math.sin(x - guess), Math.cos(x - guess)))
    const best = near(a) < near(b) ? a : b
    return Math.atan2(Math.sin(best - s), Math.cos(best - s)) / DEG
  }
  const zero = angle(0)
  return (k) => angle(k) - zero
}

/** A pair of rollers on one steel bar, one for each leg, with the bar's middle at `at`. */
export function RollerPair({ at, half = 0.11, length = 0.17, r = 0.05, reach = 0 }: { at: V3; half?: number; length?: number; r?: number; reach?: number }) {
  return (
    <group>
      <Tube from={[at[0] - half - length / 2 - reach - 0.02, at[1], at[2]]} to={[at[0] + half + length / 2 + reach + 0.02, at[1], at[2]]} r={0.013} finish="steel" solid="ignore" />
      {[1, -1].map((s) => <Roller key={s} from={[at[0] + s * (half - length / 2), at[1], at[2]]} to={[at[0] + s * (half + length / 2), at[1], at[2]]} r={r} />)}
    </group>
  )
}

/**
 * A half-round pad (glute-ham developer): a drum lying left to right about `at`, flattened on the
 * side `flat` points to (degrees about +x from up toward the front), with soft edges.
 */
export function RoundPad({ at, r, width, flat = 135, keep = 0.35, name = 'round pad' }: { at: V3; r: number; width: number; flat?: number; keep?: number; name?: string }) {
  const EDGE = 0.022
  const g = useMemo(() => {
    const s = new Shape()
    const half = Math.acos(keep) // the flat cuts the drum at `keep` radii from its middle
    s.absarc(0, 0, r - EDGE, half, Math.PI * 2 - half, false)
    s.closePath()
    const e = new ExtrudeGeometry(s, { depth: width - 2 * EDGE, bevelEnabled: true, bevelSize: EDGE, bevelThickness: EDGE, bevelSegments: 6, curveSegments: 48 })
    e.translate(0, 0, -(width - 2 * EDGE) / 2)
    e.rotateX(-Math.PI / 2) // its width along local Y, the flat toward local +X
    return e
  }, [r, width, keep])
  return (
    <group position={at as [number, number, number]} rotation={[(flat * Math.PI) / 180, 0, 0]}>
      <mesh geometry={g} rotation={[0, 0, Math.PI / 2]} castShadow receiveShadow name={name} userData={{ solid: 'soft', cyl: [r, width], pad: true }}>
        <Skin of="pad" />
      </mesh>
    </group>
  )
}

// ---------------------------------------------------------------- seated trunk machines

/** Seat on its post, with the rail toward the feet and, if wanted, grips on both sides of the seat (`grip`: middle of the left one). */
export function SeatBase({ hips, size = [0.42, 0.42], front = 0.55, rear = -0.3, grip, back }: {
  hips: V3; size?: readonly [number, number]; /** floor frame from z to z */ front?: number; rear?: number; grip?: V3
  /** A fixed pad behind the pelvis and lower back: pitch, and the height of its middle above the hips. */
  back?: { pitch: number; along: number; length: number }
}) {
  const y = hips[1] - CONTACT.hipToSeat
  const z = hips[2]
  const f = back && frame(hips, back.pitch)
  return (
    <group>
      <Cushion at={[0, y, z + 0.1]} normal={[0, 1, 0.03]} long={[0, 0, 1]} size={size} thick={0.075} name="seat" />
      <Beam from={[0, y - 0.1, z - 0.1]} to={[0, y - 0.1, z + 0.26]} w={0.12} d={0.045} face={[0, 1, 0]} />
      <Beam from={[0, 0.05, z + 0.06]} to={[0, y - 0.1, z + 0.06]} w={0.09} d={0.11} />
      <Beam from={[0, 0.05, z + 0.06]} to={[0, y * 0.55, z + 0.06]} w={0.115} d={0.135} finish="dark" />
      <Tube from={[0.055, y * 0.48, z + 0.06]} to={[0.1, y * 0.48, z + 0.06]} r={0.016} finish="red" solid="ignore" />
      <FloorBar from={[0, rear]} to={[0, front]} w={0.09} />
      <FloorBar from={[-0.3, front]} to={[0.3, front]} />
      <FloorBar from={[-0.3, rear]} to={[0.3, rear]} />
      {f && back && (
        <>
          <Cushion at={f.at(0, back.along, -(CONTACT.hipToBack + 0.008))} normal={f.front} long={f.up} size={[0.32, back.length]} thick={0.065} name="back pad" />
          <Beam from={[0, y - 0.1, z - 0.08]} to={f.at(0, 0, -0.2)} w={0.07} d={0.05} />
          <Beam from={f.at(0, -0.02, -0.2)} to={f.at(0, back.along + back.length * 0.3, -0.19)} w={0.07} d={0.05} />
        </>
      )}
      {grip && [1, -1].map((s) => (
        <group key={s}>
          <Tube from={[0, y - 0.1, grip[2]]} to={[s * grip[0], y - 0.1, grip[2]]} r={0.016} />
          <Tube from={[s * grip[0], y - 0.1, grip[2]]} to={[s * grip[0], grip[1], grip[2] - 0.05]} r={0.014} />
          <Handle from={[s * grip[0], grip[1], grip[2] - 0.075]} to={[s * grip[0], grip[1], grip[2] + 0.075]} />
        </group>
      ))}
    </group>
  )
}

/**
 * The side of a machine that carries its lever: a post on the figure's right up to the pivot, the
 * weight stack beside it, and the cable from the lever's cam over the top pulley to the stack.
 * `angle` is how far the lever has turned; the stack rises by the cable the cam takes up.
 */
export function LeverStack({ pivot, x = -0.37, stack = [-0.68, -0.12], angle, cam = 0.12, height = 1.5, joinZ = 0 }: {
  pivot: V3; x?: number; stack?: readonly [number, number]; angle: (k: number) => number; cam?: number; height?: number; joinZ?: number
}) {
  const p: V3 = [x, pivot[1], pivot[2]]
  const camX = x - 0.07
  return (
    <group>
      <Beam from={[x, 0.03, joinZ]} to={p} w={0.06} d={0.09} />
      <FloorBar from={[0, joinZ]} to={[stack[0] + 0.05, joinZ]} />
      <Pivot at={p} r={0.055} width={0.11} />
      <WeightStack at={stack} yaw={90} height={height} plates={13} chosen={5} lift={(k) => Math.abs(angle(k)) * DEG * cam * 1.4} />
      <Pulley at={[stack[0], stackTop(height) + 0.02, stack[1]]} axis={[0, 0, 1]} r={0.045} />
      <Pulley at={[camX, stackTop(height) + 0.02, stack[1]]} axis={[0, 0, 1]} r={0.045} />
      <Beam from={[stack[0], height, stack[1]]} to={[camX + 0.05, height, stack[1]]} w={0.05} d={0.05} face={[0, 1, 0]} />
      <Cable path={() => [[stack[0], stackTop(height) + 0.065, stack[1]], [camX, stackTop(height) + 0.065, stack[1]], [camX, pivot[1] + 0.03, pivot[2] - cam * 0.95]]} />
      <Swing pivot={pivot} angle={(k) => angle(k)}>
        <Tube from={[camX - 0.012, pivot[1], pivot[2]]} to={[camX + 0.012, pivot[1], pivot[2]]} r={cam} finish="accent" segments={40} />
        <Tube from={[camX - 0.014, pivot[1], pivot[2]]} to={[camX + 0.014, pivot[1], pivot[2]]} r={cam * 0.55} finish="dark" solid="ignore" segments={32} />
        <Block at={[camX, pivot[1], pivot[2]]} size={[0.05, 0.05, 0.05]} finish="steel" solid="ignore" />
      </Swing>
    </group>
  )
}

// ---------------------------------------------------------------- decline benches

/**
 * Lying head-down on a board sloping by `slope` degrees (head toward −z), knees hooked over one pair
 * of rollers and ankles under the other. `thigh` is the pitch of the thighs, which stay put.
 */
export function declineHook(hips: V3, slope: number, thigh: number, bend = 98, r = 0.055) {
  const lie = -(90 + slope)
  const shin = thigh + bend
  const knee = addScaled(hips, frame(hips, thigh).down, BODY.thigh)
  const ankle = addScaled(knee, frame(knee, shin).down, BODY.shin)
  const crook = normalize(add(frame(knee, thigh).up, frame(knee, shin).down))
  return {
    lie, knee, ankle, r,
    /** u toward the head, f out of the board; the board's surface is at f −0.09. */
    board: frame(hips, lie),
    surface: -(CONTACT.hipToBack + 0.01),
    upper: addScaled(knee, crook, 0.195),
    lower: frame(ankle, shin).at(0, 0.085, CONTACT.shinFront + r + 0.016),
    legs: (pelvis: number) => ({ flex: pelvis - thigh, bend, abduct: 2, ankle: 12 }),
  }
}
