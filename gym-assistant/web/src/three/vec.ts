/**
 * Small vector, matrix and quaternion helpers on plain arrays. No dependency on three.js,
 * so the rig, the pose solver and the replay conversion can run (and be tested) anywhere.
 */
import type { Vec3 } from '../contracts/body'

export type V3 = readonly [number, number, number]
/** 3×3 rotation as three columns: x axis, y axis, z axis. */
export type M3 = readonly [number, number, number, number, number, number, number, number, number]
/** Quaternion x, y, z, w. */
export type Q = readonly [number, number, number, number]

export const DEG = Math.PI / 180
export const X: V3 = [1, 0, 0]
export const Y: V3 = [0, 1, 0]
export const Z: V3 = [0, 0, 1]

export const v3 = (x: number, y: number, z: number): V3 => [x, y, z]
export const add = (a: Vec3, b: Vec3): V3 => [a[0] + b[0], a[1] + b[1], a[2] + b[2]]
export const sub = (a: Vec3, b: Vec3): V3 => [a[0] - b[0], a[1] - b[1], a[2] - b[2]]
export const scale = (a: Vec3, s: number): V3 => [a[0] * s, a[1] * s, a[2] * s]
export const addScaled = (a: Vec3, b: Vec3, s: number): V3 => [a[0] + b[0] * s, a[1] + b[1] * s, a[2] + b[2] * s]
export const dot = (a: Vec3, b: Vec3): number => a[0] * b[0] + a[1] * b[1] + a[2] * b[2]
export const cross = (a: Vec3, b: Vec3): V3 => [
  a[1] * b[2] - a[2] * b[1],
  a[2] * b[0] - a[0] * b[2],
  a[0] * b[1] - a[1] * b[0],
]
export const length = (a: Vec3): number => Math.hypot(a[0], a[1], a[2])
export const distance = (a: Vec3, b: Vec3): number => Math.hypot(a[0] - b[0], a[1] - b[1], a[2] - b[2])
export const lerp = (a: Vec3, b: Vec3, t: number): V3 => [
  a[0] + (b[0] - a[0]) * t,
  a[1] + (b[1] - a[1]) * t,
  a[2] + (b[2] - a[2]) * t,
]
export const mid = (a: Vec3, b: Vec3): V3 => lerp(a, b, 0.5)

/** Unit vector; `fallback` when the input has no length. */
export function normalize(a: Vec3, fallback: Vec3 = Y): V3 {
  const l = Math.hypot(a[0], a[1], a[2])
  return l > 1e-9 ? [a[0] / l, a[1] / l, a[2] / l] : [fallback[0], fallback[1], fallback[2]]
}

/** The part of `a` at right angles to the unit vector `axis`, normalised. */
export function perpendicular(a: Vec3, axis: Vec3, fallback: Vec3 = X): V3 {
  const d = dot(a, axis)
  const p: V3 = [a[0] - axis[0] * d, a[1] - axis[1] * d, a[2] - axis[2] * d]
  if (length(p) > 1e-6) return normalize(p)
  const q = cross(axis, fallback)
  return length(q) > 1e-6 ? normalize(cross(q, axis)) : normalize(cross(axis, Y))
}

export const clamp = (x: number, lo: number, hi: number): number => Math.min(hi, Math.max(lo, x))
export const mix = (a: number, b: number, t: number): number => a + (b - a) * t
export function smoothstep(lo: number, hi: number, x: number): number {
  const t = clamp((x - lo) / (hi - lo), 0, 1)
  return t * t * (3 - 2 * t)
}

// ---------------------------------------------------------------- 3×3 rotations

export const IDENTITY: M3 = [1, 0, 0, 0, 1, 0, 0, 0, 1]

export const fromAxes = (x: Vec3, y: Vec3, z: Vec3): M3 => [x[0], x[1], x[2], y[0], y[1], y[2], z[0], z[1], z[2]]
export const axisX = (m: M3): V3 => [m[0], m[1], m[2]]
export const axisY = (m: M3): V3 => [m[3], m[4], m[5]]
export const axisZ = (m: M3): V3 => [m[6], m[7], m[8]]

export function mulM(a: M3, b: M3): M3 {
  const o = [0, 0, 0, 0, 0, 0, 0, 0, 0]
  for (let c = 0; c < 3; c++) {
    for (let r = 0; r < 3; r++) {
      o[c * 3 + r] = a[r] * b[c * 3] + a[3 + r] * b[c * 3 + 1] + a[6 + r] * b[c * 3 + 2]
    }
  }
  return o as unknown as M3
}

export const transpose = (m: M3): M3 => [m[0], m[3], m[6], m[1], m[4], m[7], m[2], m[5], m[8]]

export const apply = (m: M3, v: Vec3): V3 => [
  m[0] * v[0] + m[3] * v[1] + m[6] * v[2],
  m[1] * v[0] + m[4] * v[1] + m[7] * v[2],
  m[2] * v[0] + m[5] * v[1] + m[8] * v[2],
]

/** Rotation by `angle` radians about a unit axis (right-handed). */
export function rotation(axis: Vec3, angle: number): M3 {
  const [x, y, z] = axis
  const c = Math.cos(angle)
  const s = Math.sin(angle)
  const t = 1 - c
  return [
    t * x * x + c, t * x * y + s * z, t * x * z - s * y,
    t * x * y - s * z, t * y * y + c, t * y * z + s * x,
    t * x * z + s * y, t * y * z - s * x, t * z * z + c,
  ]
}
export const rotX = (deg: number): M3 => rotation(X, deg * DEG)
export const rotY = (deg: number): M3 => rotation(Y, deg * DEG)
export const rotZ = (deg: number): M3 => rotation(Z, deg * DEG)

/** The smallest rotation taking unit vector `a` onto unit vector `b`. */
export function arcBetween(a: Vec3, b: Vec3): M3 {
  const c = cross(a, b)
  const s = length(c)
  const d = dot(a, b)
  if (s < 1e-8) {
    if (d > 0) return IDENTITY
    return rotation(perpendicular(X, a, Y), Math.PI)
  }
  return rotation(scale(c, 1 / s), Math.atan2(s, d))
}

/** Stretch by `s` along a unit axis, leaving the other directions alone. */
export function stretchAlong(axis: Vec3, s: number): M3 {
  const k = s - 1
  const [x, y, z] = axis
  return [1 + k * x * x, k * x * y, k * x * z, k * x * y, 1 + k * y * y, k * y * z, k * x * z, k * y * z, 1 + k * z * z]
}

// ---------------------------------------------------------------- quaternions

export function quatFromM(m: M3): Q {
  const m00 = m[0], m10 = m[1], m20 = m[2], m01 = m[3], m11 = m[4], m21 = m[5], m02 = m[6], m12 = m[7], m22 = m[8]
  const trace = m00 + m11 + m22
  if (trace > 0) {
    const s = 0.5 / Math.sqrt(trace + 1)
    return [(m21 - m12) * s, (m02 - m20) * s, (m10 - m01) * s, 0.25 / s]
  }
  if (m00 > m11 && m00 > m22) {
    const s = 2 * Math.sqrt(1 + m00 - m11 - m22)
    return [0.25 * s, (m01 + m10) / s, (m02 + m20) / s, (m21 - m12) / s]
  }
  if (m11 > m22) {
    const s = 2 * Math.sqrt(1 + m11 - m00 - m22)
    return [(m01 + m10) / s, 0.25 * s, (m12 + m21) / s, (m02 - m20) / s]
  }
  const s = 2 * Math.sqrt(1 + m22 - m00 - m11)
  return [(m02 + m20) / s, (m12 + m21) / s, 0.25 * s, (m10 - m01) / s]
}

export function quatToM(q: Q): M3 {
  const [x, y, z, w] = q
  const xx = x * x, yy = y * y, zz = z * z, xy = x * y, xz = x * z, yz = y * z, wx = w * x, wy = w * y, wz = w * z
  return [
    1 - 2 * (yy + zz), 2 * (xy + wz), 2 * (xz - wy),
    2 * (xy - wz), 1 - 2 * (xx + zz), 2 * (yz + wx),
    2 * (xz + wy), 2 * (yz - wx), 1 - 2 * (xx + yy),
  ]
}

export function slerp(a: Q, b: Q, t: number): Q {
  let d = a[0] * b[0] + a[1] * b[1] + a[2] * b[2] + a[3] * b[3]
  let bx = b[0], by = b[1], bz = b[2], bw = b[3]
  if (d < 0) { d = -d; bx = -bx; by = -by; bz = -bz; bw = -bw }
  let ka = 1 - t
  let kb = t
  if (d < 0.9995) {
    const th = Math.acos(d)
    const s = Math.sin(th)
    ka = Math.sin((1 - t) * th) / s
    kb = Math.sin(t * th) / s
  }
  const q: [number, number, number, number] = [a[0] * ka + bx * kb, a[1] * ka + by * kb, a[2] * ka + bz * kb, a[3] * ka + bw * kb]
  const l = Math.hypot(q[0], q[1], q[2], q[3]) || 1
  return [q[0] / l, q[1] / l, q[2] / l, q[3] / l]
}

/** Blend of two rotations: 0 gives `a`, 1 gives `b`. */
export const slerpM = (a: M3, b: M3, t: number): M3 => quatToM(slerp(quatFromM(a), quatFromM(b), t))
