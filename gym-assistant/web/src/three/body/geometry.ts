/** Unpacks the baked body (bodyData.ts) into a three.js geometry. Built once and shared. */
import { BufferAttribute, BufferGeometry } from 'three'
import { BODY_BLOB, BODY_META } from './bodyData'

let cached: BufferGeometry | null = null

function bytes(base64: string): Uint8Array {
  const text = atob(base64)
  const out = new Uint8Array(text.length)
  for (let i = 0; i < text.length; i++) out[i] = text.charCodeAt(i)
  return out
}

export function bodyGeometry(): BufferGeometry {
  if (cached) return cached
  const n = BODY_META.vertices
  const q = BODY_META.quads
  const raw = bytes(BODY_BLOB)
  let at = 0
  const take = (length: number): Uint8Array => raw.slice(at, (at += length))
  const pos16 = new Uint16Array(take(n * 6).buffer)
  const quads = new Uint16Array(take(q * 8).buffer)
  const skinIndex = take(n * 4)
  const skinWeight = take(n * 4)
  const extra = take(n * 8)

  const position = new Float32Array(n * 3)
  const lo = BODY_META.boundsMin
  const hi = BODY_META.boundsMax
  for (let i = 0; i < n; i++) {
    for (let k = 0; k < 3; k++) position[i * 3 + k] = lo[k] + (pos16[i * 3 + k] / 65535) * (hi[k] - lo[k])
  }
  const index = new Uint16Array(q * 6)
  for (let i = 0; i < q; i++) {
    const a = quads[i * 4], b = quads[i * 4 + 1], c = quads[i * 4 + 2], d = quads[i * 4 + 3]
    index.set([a, b, c, a, c, d], i * 6)
  }
  const muscleId = new Uint8Array(n * 4) // three muscle ids and the baked occlusion
  const muscleWeight = new Uint8Array(n * 4)
  for (let i = 0; i < n; i++) {
    muscleId.set(extra.subarray(i * 8, i * 8 + 4), i * 4)
    muscleWeight.set(extra.subarray(i * 8 + 4, i * 8 + 8), i * 4)
  }

  const g = new BufferGeometry()
  g.setAttribute('position', new BufferAttribute(position, 3))
  g.setIndex(new BufferAttribute(index, 1))
  g.setAttribute('skinIndex', new BufferAttribute(new Uint16Array(skinIndex), 4))
  g.setAttribute('skinWeight', new BufferAttribute(skinWeight, 4, true))
  g.setAttribute('aMuscleId', new BufferAttribute(muscleId, 4))
  g.setAttribute('aMuscleWeight', new BufferAttribute(muscleWeight, 4, true))
  g.computeVertexNormals()
  g.computeBoundingSphere()
  cached = g
  return g
}
