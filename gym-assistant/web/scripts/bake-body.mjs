#!/usr/bin/env node
/**
 * Bakes the 3D trainer's body from the MakeHuman base mesh (CC0, see ../ASSETS.md).
 *
 *   node scripts/bake-body.mjs
 *
 * Reads   scripts/makehuman/{base.obj, default.mhskel, default_weights.mhw, targets/*.target}
 * Writes  src/three/body/bodyData.ts     the skin: positions, skin weights, muscle masks, AO (base64)
 *         src/three/body/proportions.ts  joint positions and lengths the rig is built from
 *
 * What it does: applies MakeHuman's own shape targets to get an athletic adult, scales the
 * figure to 1.75 m with the soles on y = 0, keeps the skin and eyeballs (drops helpers,
 * joint markers, teeth, tongue, lashes), folds MakeHuman's 163 bones into the 67 the figure
 * drives, and paints one soft mask per muscle group on the skin.
 * The output is committed, so the app build does not need to run this.
 */
import fs from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'

const HERE = path.dirname(fileURLToPath(import.meta.url))
const SRC = path.join(HERE, 'makehuman')
const OUT = path.join(HERE, '..', 'src', 'three', 'body')

/** The body recipe: MakeHuman targets and how much of each. */
const RECIPE = {
  height: 1.75,
  targets: {
    'caucasian-male-young': 1 / 3,
    'african-male-young': 1 / 3,
    'asian-male-young': 1 / 3,
    'universal-male-young-maxmuscle-averageweight': 0.85,
    'universal-male-young-maxmuscle-minweight': 0.15,
    'male-young-maxmuscle-averageweight-idealproportions': 0.6,
    // a trained build: chest, back, shoulders, arms and legs a little fuller, waist toned
    'torso-muscle-pectoral-incr': 0.5,
    'torso-muscle-dorsi-incr': 0.5,
    'torso-vshape-incr': 0.35,
    'stomach-tone-incr': 0.8,
    'pelvis-tone-incr': 0.5,
    'buttocks-volume-incr': 0.2,
    'measure-shoulder-dist-incr': 0.3,
    'measure-upperarm-length-incr': 0.5,
    'l-upperarm-muscle-incr': 0.6, 'r-upperarm-muscle-incr': 0.6,
    'l-upperarm-shoulder-muscle-incr': 0.6, 'r-upperarm-shoulder-muscle-incr': 0.6,
    'l-lowerarm-muscle-incr': 0.5, 'r-lowerarm-muscle-incr': 0.5,
    'l-upperleg-muscle-incr': 0.5, 'r-upperleg-muscle-incr': 0.5,
    'l-lowerleg-muscle-incr': 0.5, 'r-lowerleg-muscle-incr': 0.5,
  },
}

export const MUSCLES = [
  'neck', 'upper_traps',
  'front_delts', 'side_delts', 'rear_delts',
  'chest',
  'biceps', 'triceps', 'forearms',
  'lats', 'mid_back', 'lower_back',
  'abs', 'obliques',
  'hip_flexors', 'glutes', 'abductors', 'adductors',
  'quads', 'hamstrings', 'calves', 'shins',
]

// ---------------------------------------------------------------- small vector helpers
const sub = (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]]
const add = (a, b) => [a[0] + b[0], a[1] + b[1], a[2] + b[2]]
const mul = (a, s) => [a[0] * s, a[1] * s, a[2] * s]
const dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2]
const cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]]
const len = (a) => Math.hypot(a[0], a[1], a[2])
const norm = (a) => { const l = len(a) || 1; return [a[0] / l, a[1] / l, a[2] / l] }
const lerp = (a, b, t) => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t]
const mid = (a, b) => lerp(a, b, 0.5)
const clamp = (x, a, b) => Math.min(b, Math.max(a, x))
const smooth = (a, b, x) => { const t = clamp((x - a) / (b - a), 0, 1); return t * t * (3 - 2 * t) } // also works with a > b (falling edge)
/** 1 inside [a, b], fading to 0 over `soft` outside it. */
const band = (x, a, b, soft) => smooth(a - soft, a + soft * 0.25, x) * (1 - smooth(b - soft * 0.25, b + soft, x))
const DEG = Math.PI / 180
/** 1 where the angle (degrees) is within `half` of `centre`, fading over `soft`. */
const arc = (deg, centre, half, soft) => {
  let d = Math.abs(((deg - centre + 540) % 360) - 180)
  return 1 - smooth(half - soft * 0.25, half + soft, d)
}

// ---------------------------------------------------------------- read the MakeHuman files
function readObj(file) {
  const verts = []
  const groups = {}
  let group = ''
  for (const line of fs.readFileSync(file, 'utf8').split('\n')) {
    if (line.startsWith('v ')) {
      const p = line.split(/\s+/)
      verts.push([+p[1], +p[2], +p[3]])
    } else if (line.startsWith('g ')) {
      group = line.slice(2).trim()
      groups[group] ??= []
    } else if (line.startsWith('f ')) {
      groups[group].push(line.trim().split(/\s+/).slice(1).map((s) => parseInt(s, 10) - 1))
    }
  }
  return { verts, groups }
}

function applyTarget(verts, file, weight) {
  for (const line of fs.readFileSync(file, 'utf8').split('\n')) {
    if (!line || line[0] === '#') continue
    const p = line.trim().split(/\s+/)
    if (p.length < 4) continue
    const v = verts[+p[0]]
    v[0] += +p[1] * weight
    v[1] += +p[2] * weight
    v[2] += +p[3] * weight
  }
}

const { verts: V, groups } = readObj(path.join(SRC, 'base.obj'))
for (const [name, weight] of Object.entries(RECIPE.targets)) {
  applyTarget(V, path.join(SRC, 'targets', `${name}.target`), weight)
}
const skel = JSON.parse(fs.readFileSync(path.join(SRC, 'default.mhskel'), 'utf8'))
const mhWeights = JSON.parse(fs.readFileSync(path.join(SRC, 'default_weights.mhw'), 'utf8')).weights

// ---------------------------------------------------------------- which faces we keep
const keptFaces = [...groups['body'], ...groups['helper-l-eye'], ...groups['helper-r-eye']]
const remap = new Map()
for (const f of keptFaces) for (const i of f) if (!remap.has(i)) remap.set(i, remap.size)
const N = remap.size
const srcIndex = [...remap.keys()]

// ---------------------------------------------------------------- to metres, soles on the floor
let minY = Infinity, maxY = -Infinity
for (const i of srcIndex) { minY = Math.min(minY, V[i][1]); maxY = Math.max(maxY, V[i][1]) }
const SCALE = RECIPE.height / (maxY - minY)
const rawJoint = (name) => {
  const ids = skel.joints[name]
  if (!ids) throw new Error(`no joint ${name}`)
  const c = [0, 0, 0]
  for (const i of ids) for (let k = 0; k < 3; k++) c[k] += V[i][k] / ids.length
  return c
}
const ankleZ = (rawJoint('foot.L____head')[2] + rawJoint('foot.R____head')[2]) / 2
const toWorld = (p) => [p[0] * SCALE, (p[1] - minY) * SCALE, (p[2] - ankleZ) * SCALE]
const P = srcIndex.map((i) => toWorld(V[i]))
const J = (name) => toWorld(rawJoint(name))
const head = (bone) => J(skel.bones[bone].head)
const tail = (bone) => J(skel.bones[bone].tail)

// ---------------------------------------------------------------- our bones
const BONES = ['pelvis', 'spine04', 'spine03', 'spine02', 'spine01', 'neck01', 'neck02', 'neck03', 'head']
const SIDE_BONES = [
  'clavicle', 'shoulder01', 'upperarm01', 'upperarm02', 'lowerarm01', 'lowerarm02', 'hand',
  ...[1, 2, 3, 4, 5].flatMap((f) => [1, 2, 3].map((j) => `finger${f}-${j}`)),
  'hip', 'upperleg01', 'upperleg02', 'lowerleg01', 'lowerleg02', 'foot', 'toes',
]
for (const s of ['L', 'R']) for (const b of SIDE_BONES) BONES.push(`${b}.${s}`)
const boneIndex = Object.fromEntries(BONES.map((b, i) => [b, i]))

function ourBone(mh) {
  const m = /^(.*)\.([LR])$/.exec(mh)
  const base = m ? m[1] : mh
  const side = m ? m[2] : ''
  const s = (b) => `${b}.${side}`
  if (base === 'root' || base === 'spine05') return 'pelvis'
  if (['spine04', 'spine03', 'spine02', 'spine01', 'neck01', 'neck02', 'neck03'].includes(base)) return base
  if (base === 'breast') return 'spine02'
  if (['clavicle', 'shoulder01', 'upperarm01', 'upperarm02', 'lowerarm01', 'lowerarm02'].includes(base)) return s(base)
  if (base === 'wrist' || base.startsWith('metacarpal')) return s('hand')
  if (base.startsWith('finger')) return s(base)
  if (base === 'pelvis') return s('hip')
  if (['upperleg01', 'upperleg02', 'lowerleg01', 'lowerleg02', 'foot'].includes(base)) return s(base)
  if (base.startsWith('toe')) return s('toes')
  return 'head' // head, jaw and every face bone
}

const influences = Array.from({ length: N }, () => new Map())
for (const [mh, list] of Object.entries(mhWeights)) {
  const b = boneIndex[ourBone(mh)]
  if (b === undefined) throw new Error(`unmapped bone ${mh}`)
  for (const [vi, w] of list) {
    const i = remap.get(vi)
    if (i === undefined) continue
    influences[i].set(b, (influences[i].get(b) ?? 0) + w)
  }
}
const skinIndex = new Uint8Array(N * 4)
const skinWeight = new Uint8Array(N * 4)
/** Full-precision weight per bone name, for the masks below. */
const weightOf = (i, name) => influences[i].get(boneIndex[name]) ?? 0
for (let i = 0; i < N; i++) {
  let list = [...influences[i].entries()].sort((a, b) => b[1] - a[1]).slice(0, 4)
  if (!list.length) list = [[boneIndex.head, 1]]
  const total = list.reduce((s, e) => s + e[1], 0)
  let q = list.map(([, w]) => Math.round((w / total) * 255))
  q[0] += 255 - q.reduce((s, x) => s + x, 0)
  list.forEach(([b], k) => { skinIndex[i * 4 + k] = b; skinWeight[i * 4 + k] = q[k] })
  // normalise the full-precision map too
  const sum = [...influences[i].values()].reduce((s, x) => s + x, 0) || 1
  for (const [b, w] of influences[i]) influences[i].set(b, w / sum)
}

// ---------------------------------------------------------------- geometry
const quads = keptFaces.map((f) => f.map((i) => remap.get(i)))
const tris = []
for (const q of quads) { tris.push([q[0], q[1], q[2]], [q[0], q[2], q[3]]) }
const normals = P.map(() => [0, 0, 0])
for (const [a, b, c] of tris) {
  const n = cross(sub(P[b], P[a]), sub(P[c], P[a]))
  for (const i of [a, b, c]) { normals[i][0] += n[0]; normals[i][1] += n[1]; normals[i][2] += n[2] }
}
for (let i = 0; i < N; i++) normals[i] = norm(normals[i])

// ---------------------------------------------------------------- joints and landmarks
const side = (fn) => ({ L: fn('L', 1), R: fn('R', -1) })
const joints = {
  hip: side((s) => head(`upperleg01.${s}`)),
  knee: side((s) => head(`lowerleg01.${s}`)),
  ankle: side((s) => head(`foot.${s}`)),
  shoulder: side((s) => head(`upperarm01.${s}`)),
  elbow: side((s) => head(`lowerarm01.${s}`)),
  wrist: side((s) => head(`wrist.${s}`)),
  clavicle: side((s) => head(`clavicle.${s}`)),
  ball: side((s) => mul([1, 2, 3, 4, 5].map((t) => head(`toe${t}-1.${s}`)).reduce(add), 1 / 5)),
  eye: side((s) => lerp(head(`eye.${s}`), tail(`eye.${s}`), 0.75)),
  spine: ['spine05', 'spine04', 'spine03', 'spine02', 'spine01'].map((b) => head(b)),
  neck: ['neck01', 'neck02', 'neck03'].map((b) => head(b)),
  head: head('head'),
  headTop: tail('head'),
  fingers: side((s) => [1, 2, 3, 4, 5].map((f) => [
    head(`finger${f}-1.${s}`), head(`finger${f}-2.${s}`), head(`finger${f}-3.${s}`), tail(`finger${f}-3.${s}`),
  ])),
}
// Face landmarks the camera model reports: nose tip and the ears.
const isHead = (i) => weightOf(i, 'head') > 0.9
let noseTip = null
for (let i = 0; i < N; i++) {
  if (!isHead(i) || Math.abs(P[i][0]) > 0.004) continue
  if (!noseTip || P[i][2] > noseTip[2]) noseTip = P[i]
}
const ear = { L: null, R: null }
for (let i = 0; i < N; i++) {
  if (!isHead(i)) continue
  if (!ear.L || P[i][0] > ear.L[0]) ear.L = P[i]
  if (!ear.R || P[i][0] < ear.R[0]) ear.R = P[i]
}
// The camera's "ear" is the ear opening, a little inside and ahead of the rim's widest point.
joints.nose = [0, noseTip[1], noseTip[2]]
joints.ear = { L: [ear.L[0] * 0.9, ear.L[1] - 0.012, ear.L[2] + 0.012], R: [ear.R[0] * 0.9, ear.R[1] - 0.012, ear.R[2] + 0.012] }

// Foot and hand measurements the pose solver needs.
const footVerts = []
for (let i = 0; i < N; i++) if (weightOf(i, 'foot.L') + weightOf(i, 'toes.L') > 0.6) footVerts.push(P[i])
const foot = {
  heelBack: joints.ankle.L[2] - Math.min(...footVerts.map((p) => p[2])),
  toeTip: Math.max(...footVerts.map((p) => p[2])) - joints.ankle.L[2],
  ball: joints.ball.L[2] - joints.ankle.L[2],
  ankleHeight: joints.ankle.L[1],
  halfWidth: (Math.max(...footVerts.map((p) => p[0])) - Math.min(...footVerts.map((p) => p[0]))) / 2,
}

// ---------------------------------------------------------------- muscle masks
// Coordinates around a limb: t runs 0..1 from the first joint to the second, and the angle
// around the bone is 0 at the front, +90 on the outside, 180 at the back, -90 on the inside.
function limbFrame(a, b, front, outward) {
  const axis = norm(sub(b, a))
  const f = norm(sub(front, mul(axis, dot(front, axis))))
  let lat = cross(axis, f)
  if (dot(lat, outward) < 0) lat = mul(lat, -1)
  const length = len(sub(b, a))
  return (p) => {
    const d = sub(p, a)
    const t = dot(d, axis) / length
    return { t, angle: Math.atan2(dot(d, lat), dot(d, f)) / DEG, r: Math.hypot(dot(d, lat), dot(d, f)) }
  }
}
const hipMid = mid(joints.hip.L, joints.hip.R)
const shoulderMid = mid(joints.shoulder.L, joints.shoulder.R)
const torsoHeight = shoulderMid[1] - hipMid[1]

const masks = MUSCLES.map(() => new Float32Array(N))
const M = Object.fromEntries(MUSCLES.map((m, i) => [m, masks[i]]))
const put = (name, i, v) => { if (v > M[name][i]) M[name][i] = v }

for (const [s, sx] of [['L', 1], ['R', -1]]) {
  const out = [sx, 0, 0]
  const upperArm = limbFrame(joints.shoulder[s], joints.elbow[s], sub(joints.wrist[s], joints.elbow[s]), add(out, [0, 1, 0]))
  const foreArm = limbFrame(joints.elbow[s], joints.wrist[s], sub(joints.shoulder[s], joints.elbow[s]), add(out, [0, 1, 0]))
  const thigh = limbFrame(joints.hip[s], joints.knee[s], [0, 0, 1], out)
  const shin = limbFrame(joints.knee[s], joints.ankle[s], [0, 0, 1], out)
  const w = (i, ...names) => names.reduce((sum, n) => sum + weightOf(i, `${n}.${s}`), 0)

  for (let i = 0; i < N; i++) {
    const p = P[i]
    if (p[0] * sx < -0.02) continue

    // ---- arm
    const armW = w(i, 'upperarm01', 'upperarm02', 'lowerarm01', 'lowerarm02', 'shoulder01')
    const shoulderW = armW + w(i, 'clavicle') * 0.6
    if (shoulderW > 0.05) {
      const u = upperArm(p)
      const onArm = smooth(0.15, 0.6, armW)
      put('biceps', i, onArm * band(u.t, 0.33, 0.93, 0.1) * arc(u.angle, -8, 58, 22))
      put('triceps', i, onArm * band(u.t, 0.26, 0.96, 0.1) * arc(u.angle, 172, 62, 22))
      const cap = smooth(0.1, 0.5, shoulderW) * band(u.t, -0.28, 0.42, 0.1)
      put('front_delts', i, cap * arc(u.angle, 24, 36, 20))
      put('side_delts', i, cap * arc(u.angle, 90, 34, 20))
      put('rear_delts', i, cap * arc(u.angle, 156, 36, 20))
      const f = foreArm(p)
      const onFore = smooth(0.3, 0.7, w(i, 'lowerarm01', 'lowerarm02') + w(i, 'upperarm02') * 0.3)
      put('forearms', i, onFore * band(f.t, 0.02, 0.8, 0.12) * (1 - 0.35 * smooth(0.45, 0.85, f.t)))
    }

    // ---- leg
    const legW = w(i, 'upperleg01', 'upperleg02', 'lowerleg01', 'lowerleg02')
    const hipW = legW + w(i, 'hip') + weightOf(i, 'pelvis') * 0.8
    if (hipW > 0.05) {
      const th = thigh(p)
      const onThigh = smooth(0.2, 0.6, w(i, 'upperleg01', 'upperleg02') + w(i, 'lowerleg01') * 0.5)
      put('quads', i, onThigh * band(th.t, 0.14, 0.94, 0.09) * arc(th.angle, 22, 62, 22))
      put('hamstrings', i, onThigh * band(th.t, 0.24, 0.95, 0.1) * arc(th.angle, 180, 52, 22))
      put('adductors', i, onThigh * band(th.t, 0.04, 0.6, 0.1) * arc(th.angle, -100, 30, 20))
      const onHip = smooth(0.2, 0.6, hipW)
      put('hip_flexors', i, onHip * band(th.t, -0.16, 0.1, 0.07) * arc(th.angle, 4, 34, 18))
      put('abductors', i, onHip * band(th.t, -0.3, 0.1, 0.08) * arc(th.angle, 92, 26, 18))
      put('glutes', i, onHip * band(th.t, -0.34, 0.13, 0.08) * arc(th.angle, 168, 44, 20))
      const sh = shin(p)
      const onShin = smooth(0.3, 0.7, w(i, 'lowerleg01', 'lowerleg02'))
      put('calves', i, onShin * band(sh.t, 0.04, 0.6, 0.1) * arc(sh.angle, 180, 70, 24))
      put('shins', i, onShin * band(sh.t, 0.1, 0.72, 0.1) * arc(sh.angle, 38, 24, 16))
    }

    // ---- torso: v is 0 at the hip joints and 1 at the shoulder joints; the angle is around the spine
    const torsoW = weightOf(i, 'pelvis') + weightOf(i, 'spine04') + weightOf(i, 'spine03') + weightOf(i, 'spine02') +
      weightOf(i, 'spine01') + w(i, 'clavicle') + w(i, 'hip') * 0.5 + w(i, 'shoulder01') * 0.5
    if (torsoW > 0.3) {
      const on = smooth(0.3, 0.75, torsoW)
      const v = (p[1] - hipMid[1]) / torsoHeight
      const zc = hipMid[2] + (shoulderMid[2] - hipMid[2]) * clamp(v, 0, 1) - 0.01
      const angle = Math.atan2(p[0] * sx, p[2] - zc) / DEG // 0 front, 90 side, 180 back
      put('chest', i, on * band(v, 0.67, 0.9, 0.05) * band(angle, 4, 70, 10))
      put('abs', i, on * band(v, 0.1, 0.64, 0.05) * (1 - smooth(22, 36, angle)))
      put('obliques', i, on * band(v, 0.14, 0.6, 0.07) * band(angle, 40, 128, 14))
      put('lats', i, on * band(v, 0.34, 0.8, 0.08) * band(angle, 100, 152, 14))
      put('mid_back', i, on * band(v, 0.6, 0.9, 0.06) * smooth(132, 152, angle))
      put('lower_back', i, on * band(v, 0.1, 0.46, 0.07) * smooth(124, 150, angle))
    }
    // ---- the slope from the neck to the shoulder, and the neck itself
    const neckW = weightOf(i, 'neck01') + weightOf(i, 'neck02') + weightOf(i, 'neck03')
    const yokeW = weightOf(i, 'spine01') + w(i, 'clavicle') + w(i, 'shoulder01') + neckW
    if (yokeW > 0.3) {
      const v = (p[1] - hipMid[1]) / torsoHeight
      const behind = smooth(-0.02, 0.03, shoulderMid[2] - p[2] + 0.01)
      const up = smooth(0.25, 0.7, normals[i][1])
      const inside = 1 - smooth(0.78, 0.98, Math.abs(p[0]) / Math.abs(joints.shoulder[s][0]))
      put('upper_traps', i, smooth(0.3, 0.7, yokeW) * band(v, 0.93, 1.26, 0.06) * Math.max(behind, up * 0.9) * inside * (1 - smooth(0.6, 0.95, weightOf(i, 'neck03'))))
      // the front and sides of the neck: a tube around the neck joints, below the jaw
      const radius = Math.hypot(p[0], p[2] - joints.neck[1][2])
      const front = smooth(-0.045, 0.0, p[2] - joints.neck[1][2])
      put('neck', i, front * (1 - smooth(0.062, 0.085, radius)) * band(p[1], joints.neck[0][1] - 0.035, joints.neck[2][1] + 0.005, 0.02))
    }
  }
}

// Fitted shorts: from just under the navel to the middle of the thigh.
const garment = new Float32Array(N)
{
  const waistY = hipMid[1] + torsoHeight * 0.19
  const thighs = [['L', 1], ['R', -1]].map(([s, sx]) => ({ s, sx, frame: limbFrame(joints.hip[s], joints.knee[s], [0, 0, 1], [sx, 0, 0]) }))
  for (let i = 0; i < N; i++) {
    const p = P[i]
    let lower = 0
    for (const n of ['pelvis', 'spine04', 'hip.L', 'hip.R', 'upperleg01.L', 'upperleg01.R', 'upperleg02.L', 'upperleg02.R']) lower += weightOf(i, n)
    if (lower < 0.5) continue
    const th = thighs[p[0] >= 0 ? 0 : 1].frame(p)
    garment[i] = smooth(waistY + 0.01, waistY - 0.01, p[1]) * (1 - smooth(0.4, 0.46, th.t))
  }
}

// Soften every mask over the surface so muscles read as warm areas with no hard outline:
// repeated averaging with the neighbouring vertices, then a little gain to restore the middle.
{
  const near = Array.from({ length: N }, () => new Set())
  for (const q of quads) for (let k = 0; k < q.length; k++) { near[q[k]].add(q[(k + 1) % q.length]); near[q[(k + 1) % q.length]].add(q[k]) }
  const lists = near.map((set) => [...set])
  for (const m of masks) {
    let a = m, b = new Float32Array(N)
    for (let pass = 0; pass < 10; pass++) {
      for (let i = 0; i < N; i++) {
        let sum = a[i] * 2
        for (const j of lists[i]) sum += a[j]
        b[i] = sum / (lists[i].length + 2)
      }
      ;[a, b] = [b, a]
    }
    let top = 0
    for (let i = 0; i < N; i++) top = Math.max(top, a[i])
    // small muscles lose their middle to the averaging: bring every mask back to full strength
    for (let i = 0; i < N; i++) m[i] = top > 0 ? smooth(0.05, 0.72, a[i] / top) : 0
  }
}

// Keep the three strongest masks per vertex.
const muscleId = new Uint8Array(N * 3)
const muscleW = new Uint8Array(N * 3)
for (let i = 0; i < N; i++) {
  const list = masks.map((m, k) => [k, m[i]]).filter((e) => e[1] > 0.02).sort((a, b) => b[1] - a[1]).slice(0, 3)
  list.forEach(([k, v], n) => { muscleId[i * 3 + n] = k; muscleW[i * 3 + n] = Math.round(clamp(v, 0, 1) * 255) })
}

// ---------------------------------------------------------------- ambient occlusion per vertex
// Short rays over the hemisphere of each vertex, against the bind-pose skin. Short, so it
// captures creases (chin, armpits, between muscles, eye sockets) and stays true when posed.
function bakeAO() {
  const CELL = 0.03, REACH = 0.16, RAYS = 40
  const key = (x, y, z) => `${x},${y},${z}`
  const grid = new Map()
  const cell = (v) => Math.floor(v / CELL)
  tris.forEach(([a, b, c], ti) => {
    const lo = [0, 1, 2].map((k) => cell(Math.min(P[a][k], P[b][k], P[c][k])))
    const hi = [0, 1, 2].map((k) => cell(Math.max(P[a][k], P[b][k], P[c][k])))
    for (let x = lo[0]; x <= hi[0]; x++) for (let y = lo[1]; y <= hi[1]; y++) for (let z = lo[2]; z <= hi[2]; z++) {
      const k = key(x, y, z)
      let list = grid.get(k)
      if (!list) grid.set(k, (list = []))
      list.push(ti)
    }
  })
  const hit = (o, d, ti) => {
    const [a, b, c] = tris[ti]
    const e1 = sub(P[b], P[a]), e2 = sub(P[c], P[a])
    const h = cross(d, e2)
    const det = dot(e1, h)
    if (Math.abs(det) < 1e-12) return Infinity
    const s = sub(o, P[a])
    const u = dot(s, h) / det
    if (u < 0 || u > 1) return Infinity
    const q = cross(s, e1)
    const v = dot(d, q) / det
    if (v < 0 || u + v > 1) return Infinity
    const t = dot(e2, q) / det
    return t > 1e-4 ? t : Infinity
  }
  // A fixed, well-spread set of directions on the hemisphere (cosine weighted).
  const dirs = []
  for (let k = 0; k < RAYS; k++) {
    const u = (k + 0.5) / RAYS
    const phi = k * 2.399963
    const r = Math.sqrt(u)
    dirs.push([r * Math.cos(phi), r * Math.sin(phi), Math.sqrt(1 - u)])
  }
  const ao = new Float32Array(N)
  const stamp = new Int32Array(tris.length).fill(-1)
  let rayId = 0
  for (let i = 0; i < N; i++) {
    const n = normals[i]
    const t1 = norm(cross(n, Math.abs(n[1]) < 0.9 ? [0, 1, 0] : [1, 0, 0]))
    const t2 = cross(n, t1)
    const o = add(P[i], mul(n, 0.002))
    let open = 0
    for (const d0 of dirs) {
      const d = norm(add(add(mul(t1, d0[0]), mul(t2, d0[1])), mul(n, d0[2])))
      rayId++
      let nearest = Infinity
      const steps = Math.ceil(REACH / (CELL * 0.5))
      let last = ''
      for (let sIdx = 0; sIdx <= steps && nearest === Infinity; sIdx++) {
        const q = add(o, mul(d, (sIdx * REACH) / steps))
        const k = key(cell(q[0]), cell(q[1]), cell(q[2]))
        if (k === last) continue
        last = k
        const list = grid.get(k)
        if (!list) continue
        for (const ti of list) {
          if (stamp[ti] === rayId) continue
          stamp[ti] = rayId
          const t = hit(o, d, ti)
          if (t < nearest) nearest = t
        }
      }
      open += nearest >= REACH ? 1 : Math.pow(nearest / REACH, 0.7)
    }
    ao[i] = open / RAYS
  }
  // One smoothing pass over neighbours removes the speckle of so few rays.
  const nbr = Array.from({ length: N }, () => new Set())
  for (const q of quads) for (let k = 0; k < 4; k++) { nbr[q[k]].add(q[(k + 1) % 4]); nbr[q[(k + 1) % 4]].add(q[k]) }
  const out = new Float32Array(N)
  for (let i = 0; i < N; i++) {
    let s = ao[i] * 2, c = 2
    for (const j of nbr[i]) { s += ao[j]; c++ }
    out[i] = s / c
  }
  return out
}
const ao = bakeAO()

// ---------------------------------------------------------------- pack
const lo = [Infinity, Infinity, Infinity], hi = [-Infinity, -Infinity, -Infinity]
for (const p of P) for (let k = 0; k < 3; k++) { lo[k] = Math.min(lo[k], p[k]); hi[k] = Math.max(hi[k], p[k]) }
const pos = new Uint16Array(N * 3)
for (let i = 0; i < N; i++) for (let k = 0; k < 3; k++) pos[i * 3 + k] = Math.round(((P[i][k] - lo[k]) / (hi[k] - lo[k])) * 65535)
const quadIndex = new Uint16Array(quads.flat())
const extra = new Uint8Array(N * 8) // muscle ids ×3, AO, muscle weights ×3, spare
for (let i = 0; i < N; i++) {
  extra.set(muscleId.subarray(i * 3, i * 3 + 3), i * 8)
  extra[i * 8 + 3] = Math.round(clamp(ao[i], 0, 1) * 255)
  extra.set(muscleW.subarray(i * 3, i * 3 + 3), i * 8 + 4)
  extra[i * 8 + 7] = Math.round(clamp(garment[i], 0, 1) * 255)
}
const parts = [pos, quadIndex, skinIndex, skinWeight, extra].map((a) => Buffer.from(a.buffer, a.byteOffset, a.byteLength))
const blob = Buffer.concat(parts)

const r = (x) => Math.round(x * 1e5) / 1e5
const rv = (v) => v.map(r)
const deep = (o) => typeof o === 'number' ? r(o) : Array.isArray(o) ? o.map(deep) : Object.fromEntries(Object.entries(o).map(([k, v]) => [k, deep(v)]))

const banner = `// GENERATED by scripts/bake-body.mjs from the MakeHuman base mesh (CC0). Do not edit by hand.\n`
fs.mkdirSync(OUT, { recursive: true })
fs.writeFileSync(path.join(OUT, 'proportions.ts'), `${banner}
/** Where the joints of the body mesh are in its rest pose (metres; x left, y up, z forward). */
export const BIND = ${JSON.stringify(deep(joints))} as const

/** Sizes of the foot, measured on the mesh (metres, from the ankle joint). */
export const FOOT = ${JSON.stringify(deep(foot))} as const
`)
fs.writeFileSync(path.join(OUT, 'bodyData.ts'), `${banner}
export const BODY_META = ${JSON.stringify({
  vertices: N,
  quads: quads.length,
  bones: BONES,
  muscles: MUSCLES,
  boundsMin: rv(lo),
  boundsMax: rv(hi),
})} as const

/** positions u16×3 · quads u16×4 · skin index u8×4 · skin weight u8×4 · [muscle id ×3, AO, muscle weight ×3, shorts] u8×8 */
export const BODY_BLOB = '${blob.toString('base64')}'
`)

console.log(`vertices ${N}, triangles ${tris.length}, bones ${BONES.length}, blob ${(blob.length / 1024).toFixed(0)} KB`)
console.log('height', r(Math.max(...P.map((p) => p[1]))))
const L = (a, b) => r(len(sub(a, b)))
console.log('thigh', L(joints.hip.L, joints.knee.L), 'shin', L(joints.knee.L, joints.ankle.L), 'upper arm', L(joints.shoulder.L, joints.elbow.L), 'forearm', L(joints.elbow.L, joints.wrist.L))
console.log('hip', rv(joints.hip.L), 'shoulder', rv(joints.shoulder.L), 'ankle', rv(joints.ankle.L), 'knee', rv(joints.knee.L))
console.log('elbow', rv(joints.elbow.L), 'wrist', rv(joints.wrist.L), 'nose', rv(joints.nose), 'ear', rv(joints.ear.L), 'eye', rv(joints.eye.L))
console.log('foot', deep(foot), 'ball', rv(joints.ball.L))
console.log('mask coverage', MUSCLES.map((m) => `${m}:${M[m].reduce((s, x) => s + (x > 0.5 ? 1 : 0), 0)}`).join(' '))
