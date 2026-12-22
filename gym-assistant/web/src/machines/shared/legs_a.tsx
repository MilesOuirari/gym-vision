/** Parts and geometry shared by the leg machines: shoulder yokes, calf bars, and bodies that ride on a sled or lever. */
import { add, addScaled, DEG, dot, normalize, sub } from '../../three/vec'
import { useMemo } from 'react'
import { BufferAttribute, BufferGeometry, CatmullRomCurve3, Vector3 } from 'three'
import { BODY, type DemoPose, type FootOn, jointsOf, type V3 } from '../demo'
import { Beam, Block, Bent, Both, Cushion, Handle, Plates, Skin, Tube } from '../kit'
import { FOOT } from '../../three/body/proportions'
import { trunkOf } from './body'

// ---------------------------------------------------------------- geometry

/** Places on a leaning trunk: x to the left, u metres from the hips toward the head, f out of the chest. */
export interface TrunkFrame { up: V3; front: V3; p: (x: number, u: number, f: number) => V3 }
export function onTrunk(hips: V3, pitch: number): TrunkFrame {
  const { up, front } = trunkOf(pitch)
  return { up, front, p: (x, u, f) => add([x, 0, 0], addScaled(addScaled([0, hips[1], hips[2]], up, u), front, f)) }
}

/** The x where a rising or falling function crosses zero. */
export function solveFor(f: (x: number) => number, lo: number, hi: number): number {
  const s = Math.sign(f(lo)) || 1
  for (let i = 0; i < 44; i++) {
    const m = (lo + hi) / 2
    if (f(m) * s > 0) lo = m; else hi = m
  }
  return (lo + hi) / 2
}

/** A costly function of k, worked out once at a number of points and read off between them. */
export function table(f: (k: number) => number, n = 40): (k: number) => number {
  const v = Array.from({ length: n + 1 }, (_, i) => f(i / n))
  return (k) => {
    const x = Math.min(Math.max(k, 0), 1) * n
    const i = Math.min(Math.floor(x), n - 1)
    return v[i] + (v[i + 1] - v[i]) * (x - i)
  }
}

/** Hip-to-ankle distance of a leg bent by `bend` degrees. */
export const legLength = (bend: number): number =>
  Math.sqrt(BODY.thigh ** 2 + BODY.shin ** 2 + 2 * BODY.thigh * BODY.shin * Math.cos(bend * DEG))

/** Where two circles in the side view (x ignored) meet: `side` 1 the crossing above the line a→b's right, −1 the other. */
export function meet(a: V3, ra: number, b: V3, rb: number, side: 1 | -1): V3 {
  const dy = b[1] - a[1], dz = b[2] - a[2]
  const d = Math.hypot(dy, dz)
  const l = (ra * ra - rb * rb + d * d) / (2 * d)
  const h = Math.sqrt(Math.max(0, ra * ra - l * l)) * side
  return [a[0], a[1] + (dy * l) / d - (dz * h) / d, a[2] + (dz * l) / d + (dy * h) / d]
}

/** Out of a surface tilted so that its front (toe) end is `tilt` degrees higher, and the heel-to-toe direction on it. */
export const tilted = (tilt: number, out = 0): { up: V3; forward: V3 } => {
  const c = Math.cos(tilt * DEG), s = Math.sin(tilt * DEG)
  return { up: [0, c, -s], forward: [Math.sin(out * DEG), s * Math.cos(out * DEG), c * Math.cos(out * DEG)] }
}
/** Where the ankle joint is for a foot on something. */
export function ankleOf(f: FootOn): V3 {
  const at = f.at === 'ball' ? FOOT.ball : f.at === 'heel' ? -FOOT.heelBack * 0.6 : (FOOT.ball - FOOT.heelBack * 0.6) / 2
  return addScaled(addScaled(f.foot, f.up ?? [0, 1, 0], FOOT.ankleHeight), f.forward ?? [0, 0, 1], -at)
}
/** The reverse: the FootOn that puts the ankle joint at `ankle`. */
export function footFrom(ankle: V3, up: V3, forward: V3): FootOn {
  return { foot: addScaled(addScaled(ankle, up, -FOOT.ankleHeight), forward, (FOOT.ball - FOOT.heelBack * 0.6) / 2), up, forward }
}

/**
 * A foot whose ball rolls on a round bar of radius `r`. `raise` degrees the heel is above the
 * ball (− is the stretch, heel below the bar). `base` tilts the whole picture: 0 = standing, sole flat at raise 0.
 */
export function onCalfBar(bar: V3, r: number, raise: number, out = 6): FootOn {
  const c = Math.cos(raise * DEG), s = Math.sin(raise * DEG)
  const up: V3 = [0, c, s]
  const o = out * DEG
  return { foot: addScaled(bar, up, r), at: 'ball', up, forward: [Math.sin(o), -s * Math.cos(o), c * Math.cos(o)] }
}

// ---------------------------------------------------------------- parts

/** The narrow, rounded, ribbed bar the balls of the feet stand on. */
export function CalfBar({ at, r = 0.032, half = 0.27 }: { at: V3; r?: number; half?: number }) {
  return (
    <group>
      <Tube from={add(at, [-half, 0, 0])} to={add(at, [half, 0, 0])} r={r} finish="touch" name="calf bar" />
      {[-1, -0.86, 0.86, 1].map((s) => <Tube key={s} from={add(at, [s * half - 0.008, 0, 0])} to={add(at, [s * half + 0.008, 0, 0])} r={r + 0.004} finish="steel" solid="ignore" />)}
      {[-0.5, -0.4, -0.3, 0.3, 0.4, 0.5].map((s) => <Tube key={s} from={add(at, [s * half - 0.004, 0, 0])} to={add(at, [s * half + 0.004, 0, 0])} r={r + 0.0012} finish="dark" solid="ignore" />)}
    </group>
  )
}

/** Two pads that come down on the shoulders beside the neck, on brackets from the back, with handles to hold in front. */
export function ShoulderYoke({ frame, back = -0.17, handles = true, grip = GRIP_ON_YOKE }: { frame: TrunkFrame; back?: number; handles?: boolean; grip?: { x: number; u: number; f: number } }) {
  const { p, up, front } = frame
  // the pads slope down toward the front, as the shoulders do
  const slope = addScaled(front, up, -0.33)
  const down = addScaled(addScaled([0, 0, 0], up, -1), front, -0.33)
  return (
    <Both>{(s) => (
      <group key={s}>
        <Cushion at={p(s * 0.15, 0.536, 0.03)} normal={down} long={slope} size={[0.115, 0.21]} thick={0.075} name="shoulder pad" />
        <Bent points={[p(s * 0.15, 0.5, back), p(s * 0.15, 0.65, back + 0.01), p(s * 0.15, 0.678, back + 0.08), p(s * 0.15, 0.604, 0.125)]} r={0.021} finish="accent" tension={0.3} />
        <Tube from={p(s * 0.15, 0.61, 0.112)} to={p(s * 0.15, 0.603, 0.132)} r={0.023} finish="dark" solid="ignore" />
        {handles && <>
          <Bent points={[p(s * 0.15, 0.607, 0.12), p(s * 0.165, 0.612, 0.18), p(s * (grip.x - 0.02), 0.6, grip.f), p(s * grip.x, grip.u + 0.06, grip.f)]} r={0.014} finish="accent" tension={0.3} />
          <Handle from={p(s * grip.x, grip.u + 0.065, grip.f)} to={p(s * grip.x, grip.u - 0.065, grip.f)} />
        </>}
      </group>
    )}</Both>
  )
}
/** Where the hands hold the yoke, on the trunk. */
export const GRIP_ON_YOKE = { x: 0.25, u: 0.45, f: 0.24 }
export const holdYoke = (t: TrunkFrame, grip = GRIP_ON_YOKE): { hand: V3; axis: V3; palm: V3; elbow: V3 } => ({
  hand: t.p(grip.x, grip.u, grip.f), axis: t.up, palm: addScaled([-0.45, 0, 0], t.front, 1),
  elbow: addScaled(addScaled([0.35, 0, 0], t.up, -1), t.front, 0.1),
})

/** A back pad and head pad along a leaning trunk (the pads touch the back of the body), with their spine beam. */
export function BackAndHead({ frame, from = -0.1, to = 0.5, width = 0.36, head = true, spine = true }: { frame: TrunkFrame; from?: number; to?: number; width?: number; head?: boolean; spine?: boolean }) {
  const { p, up, front } = frame
  return (
    <group>
      <Cushion at={p(0, (from + to) / 2, -0.082)} normal={front} long={up} size={[width, to - from]} thick={0.075} name="back pad" />
      {head && <Cushion at={p(0, to + 0.2, -0.045)} normal={front} long={up} size={[0.2, 0.2]} thick={0.06} name="head pad" />}
      {spine && <Beam from={p(0, from + 0.03, -0.195)} to={p(0, head ? to + 0.27 : to, -0.195)} w={0.08} d={0.05} face={front} finish="accent" />}
      {head && <Block at={p(0, to + 0.2, -0.14)} size={[0.07, 0.07, 0.08]} finish="accent" solid="ignore" />}
    </group>
  )
}

/** Plates on horns left and right of a point. */
export function Horns({ at, half, count = 2, r = 0.21 }: { at: V3; half: number; count?: number; r?: number }) {
  return <Both>{(s) => <Plates key={s} at={add(at, [s * half, 0, 0])} dir={[s, 0, 0]} count={count} r={r} />}</Both>
}

/**
 * A flat padded band (a hip belt) along a curve in the local x-z plane, `height` along local Y,
 * with rounded edges and rounded ends. Local y of the points tilts the band.
 */
export function Band({ points, height = 0.11, thick = 0.024 }: { points: readonly V3[]; height?: number; thick?: number }) {
  const geometry = useMemo(() => {
    const curve = new CatmullRomCurve3(points.map((p) => new Vector3(...p)), false, 'centripetal')
    const N = 72, M = 20
    const pos: number[] = []
    const idx: number[] = []
    for (let i = 0; i <= N; i++) {
      const c = curve.getPointAt(i / N)
      const t = curve.getTangentAt(i / N)
      const nx = t.z, nz = -t.x
      const l = Math.hypot(nx, nz) || 1
      const e = Math.min(i, N - i) / 7
      const taper = e >= 1 ? 1 : Math.sqrt(Math.max(0, 1 - (1 - e) ** 2)) * 0.98 + 0.02
      for (let j = 0; j < M; j++) {
        const a = (j / M) * Math.PI * 2
        // a flat oval: a rounded rectangle in cross-section
        const sq = (v: number, p: number): number => Math.sign(v) * Math.abs(v) ** p
        const h = sq(Math.sin(a), 0.45) * (height / 2) * (0.45 + 0.55 * taper)
        const w = sq(Math.cos(a), 0.6) * (thick / 2) * taper
        pos.push(c.x + (nx / l) * w, c.y + h, c.z + (nz / l) * w)
      }
    }
    for (let i = 0; i < N; i++) for (let j = 0; j < M; j++) {
      const a = i * M + j, b = i * M + ((j + 1) % M)
      idx.push(a, b, a + M, b, b + M, a + M)
    }
    const g = new BufferGeometry()
    g.setAttribute('position', new BufferAttribute(new Float32Array(pos), 3))
    g.setIndex(idx)
    g.computeVertexNormals()
    return g
  }, [JSON.stringify(points), height, thick])
  return <mesh geometry={geometry} castShadow receiveShadow name="belt" userData={{ solid: 'ignore' }}><Skin of="pad" /></mesh>
}

// ---------------------------------------------------------------- hip thrust

/**
 * A body turning over the edge of a pad under the shoulder blades. `edge` is the line it turns
 * about, `off` the distance from there to the line of the trunk, `under` how far below the
 * shoulders' side of the trunk it sits (metres from the hips).
 */
export const thrustHips = (edge: V3, off: number, under: number, pitch: number): V3 => {
  const { up, front } = trunkOf(pitch)
  return addScaled(addScaled(edge, front, off), up, -under)
}
/** Where a round pad of radius `r` lies in the crease between belly and thighs. */
export function hipCrease(pose: DemoPose, r: number): V3 {
  const j = jointsOf(pose)
  const h: V3 = [0, j.left_hip[1], j.left_hip[2]]
  const t = normalize(sub([0, j.left_knee[1], j.left_knee[2]], h))
  const { front } = trunkOf(pose.pelvis?.pitch ?? 0)
  const top: V3 = [0, t[2], -t[1]]
  const n = normalize(add(top, front))
  const c = Math.max(0.6, dot(n, front))
  // the belly folds forward a little when the hips are bent
  return addScaled(h, n, (0.113 + 0.036 * (1 - c) + r) / c)
}
