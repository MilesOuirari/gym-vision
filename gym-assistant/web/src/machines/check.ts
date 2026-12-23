/**
 * Finds out whether body and machine really meet: for one moment of the rep it poses the skin
 * on the CPU and measures, for every solid part, how deep any skin is inside it and how far
 * the nearest skin is from it. Used by the machine lab (src/dev/MachineLab.tsx), not the app.
 */
import { type InstancedMesh, Matrix4, type Mesh, type Object3D, Triangle, Vector3 } from 'three'
import { bodyGeometry } from '../three/body/geometry'
import { BONE_COUNT, BONE_NAMES, solveSkin } from '../three/skeleton'
import { bothArms, type DemoPose, type DemoSolve } from './demo'
import type { Solid } from './kit'

export interface Contact { part: string; solid: Solid; pad: boolean; /** Deepest skin inside it, cm. */ depth: number; /** Nearest skin outside it, cm (0 when touching). */ gap: number; where: string }

const HAND = new Set(BONE_NAMES.map((n, i) => (/^(hand|finger)/.test(n) ? i : -1)))
const region = (bone: number): string => BONE_NAMES[bone].replace(/\d.*$/, '').replace(/\..*/, '') + (/\.L$/.test(BONE_NAMES[bone]) ? ' L' : /\.R$/.test(BONE_NAMES[bone]) ? ' R' : '')

export function skinPoints(s: DemoSolve): { points: Float32Array; bone: Uint8Array } {
  const g = bodyGeometry()
  const pos = g.attributes.position.array as Float32Array
  const si = g.attributes.skinIndex.array as Uint16Array
  const sw = g.attributes.skinWeight.array as Uint8Array
  const n = pos.length / 3
  const m = new Float32Array(BONE_COUNT * 16)
  solveSkin(s.joints, s.hints, m)
  const points = new Float32Array(n * 3)
  const bone = new Uint8Array(n)
  for (let i = 0; i < n; i++) {
    let x = 0, y = 0, z = 0, sum = 0, best = -1
    for (let k = 0; k < 4; k++) {
      const w = sw[i * 4 + k]
      if (!w) continue
      const o = si[i * 4 + k] * 16
      const px = pos[i * 3], py = pos[i * 3 + 1], pz = pos[i * 3 + 2]
      x += w * (m[o] * px + m[o + 4] * py + m[o + 8] * pz + m[o + 12])
      y += w * (m[o + 1] * px + m[o + 5] * py + m[o + 9] * pz + m[o + 13])
      z += w * (m[o + 2] * px + m[o + 6] * py + m[o + 10] * pz + m[o + 14])
      sum += w
      if (w > best) { best = w; bone[i] = si[i * 4 + k] }
    }
    points[i * 3] = x / sum; points[i * 3 + 1] = y / sum; points[i * 3 + 2] = z / sum
  }
  return { points, bone }
}

export function contacts(root: Object3D, s: DemoSolve): Contact[] {
  root.updateMatrixWorld(true)
  const { points, bone } = skinPoints(s)
  const out: Contact[] = []
  const inv = new Matrix4()
  const v = new Vector3()
  root.traverse((o) => {
    const u = o.userData as { solid?: Solid; box?: number[]; cyl?: number[]; ball?: number; pad?: boolean }
    if (!u.solid || u.solid === 'ignore' || !(u.box || u.cyl || u.ball)) return
    inv.copy(o.matrixWorld).invert()
    let depth = 0, gap = Infinity, where = ''
    for (let i = 0; i < points.length / 3; i++) {
      if (HAND.has(bone[i])) continue
      v.set(points[i * 3], points[i * 3 + 1], points[i * 3 + 2]).applyMatrix4(inv)
      let d: number // signed distance, negative inside
      if (u.box) {
        const ax = Math.abs(v.x) - u.box[0] / 2, ay = Math.abs(v.y) - u.box[1] / 2, az = Math.abs(v.z) - u.box[2] / 2
        d = Math.hypot(Math.max(ax, 0), Math.max(ay, 0), Math.max(az, 0)) + Math.min(Math.max(ax, ay, az), 0)
      } else if (u.cyl) {
        const a = Math.hypot(v.x, v.z) - u.cyl[0], b = Math.abs(v.y) - u.cyl[1] / 2
        d = Math.hypot(Math.max(a, 0), Math.max(b, 0)) + Math.min(Math.max(a, b), 0)
      } else d = v.length() - (u.ball as number)
      if (-d > depth) { depth = -d; where = region(bone[i]) }
      if (d < gap) { gap = d; if (depth === 0) where = region(bone[i]) }
    }
    out.push({ part: o.name, solid: u.solid, pad: !!u.pad, depth: Math.round(depth * 1000) / 10, gap: Math.round(Math.max(0, gap) * 1000) / 10, where })
  })
  return out
}

/** The deepest skin of each part of the body below the floor: what presses on a mat gives a little, more is a body in the ground. */
export function underFloor(s: DemoSolve): Contact[] {
  const { points, bone } = skinPoints(s)
  const deep = new Map<string, number>()
  for (let i = 0; i < points.length / 3; i++) if (points[i * 3 + 1] < 0) { const r = region(bone[i]); deep.set(r, Math.max(deep.get(r) ?? 0, -points[i * 3 + 1])) }
  return [...deep].map(([where, d]) => ({ part: 'floor', solid: 'soft', pad: false, depth: Math.round(d * 1000) / 10, gap: 0, where }))
}

/**
 * Hands that are meant to hold or lean on something: how far (cm) that spot is from the nearest
 * surface drawn there, machine or body. More than a few centimetres is a hand in the air.
 */
export function handGaps(root: Object3D, pose: DemoPose, s: DemoSolve): { hand: string; gap: number }[] {
  root.updateMatrixWorld(true)
  const { points, bone } = skinPoints(s)
  const arms = bothArms(pose.arms)
  const out: { hand: string; gap: number }[] = []
  const a = new Vector3(), b = new Vector3(), c = new Vector3(), near = new Vector3(), tri = new Triangle(), world = new Matrix4(), one = new Matrix4()
  for (const side of ['left', 'right'] as const) {
    const arm = arms[side]
    if (!('hand' in arm)) continue
    const at = new Vector3(...arm.hand)
    let gap = Infinity
    root.traverseVisible((o) => {
      const mesh = o as Mesh
      if (!mesh.isMesh) return
      const g = mesh.geometry
      g.computeBoundingSphere() // every time: ropes and bands change shape
      const p = g.attributes.position
      const n = g.index ? g.index.count : p.count
      const ropes = mesh as InstancedMesh // ropes and cables are many small copies of one part
      for (let copy = 0; copy < (ropes.isInstancedMesh ? ropes.count : 1); copy++) {
        world.copy(mesh.matrixWorld)
        if (ropes.isInstancedMesh) { ropes.getMatrixAt(copy, one); world.multiply(one) }
        if (g.boundingSphere!.clone().applyMatrix4(world).distanceToPoint(at) > Math.min(gap, 0.3)) continue
        const v = (i: number, into: Vector3): Vector3 => into.fromBufferAttribute(p, g.index ? g.index.getX(i) : i).applyMatrix4(world)
        for (let i = 0; i < n; i += 3) {
          tri.set(v(i, a), v(i + 1, b), v(i + 2, c))
          gap = Math.min(gap, tri.closestPointToPoint(at, near).distanceTo(at))
        }
      }
    })
    const own = side === 'left' ? /^(hand|finger|lowerarm|upperarm).*\.L$/ : /^(hand|finger|lowerarm|upperarm).*\.R$/
    for (let i = 0; i < points.length / 3; i++) {
      if (own.test(BONE_NAMES[bone[i]])) continue
      gap = Math.min(gap, Math.hypot(points[i * 3] - at.x, points[i * 3 + 1] - at.y, points[i * 3 + 2] - at.z))
    }
    out.push({ hand: side, gap: Math.round(Math.min(gap, 1) * 1000) / 10 })
  }
  return out
}
