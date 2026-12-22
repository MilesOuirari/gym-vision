/**
 * The parts machines are built from. Every part is placed in the same space as the figure
 * (metres, x to its left, y up, z forward), as it is at the START of the rep. To make a part
 * move, wrap it in <Swing> (turns about a pivot) or <Shift> (slides), or give <Cable> a path
 * that depends on k.
 *
 * Colours say what a part is for: graphite frame, dark upholstery, bright steel rods, and a
 * light "touch" finish on everything the user holds or pushes against.
 */
import { useFrame } from '@react-three/fiber'
import { createContext, type ReactNode, type RefObject, useContext, useMemo, useRef } from 'react'
import { BufferAttribute, BufferGeometry, type Group, Matrix4, type Mesh, MeshStandardMaterial, Quaternion, type Texture, TubeGeometry, CatmullRomCurve3, Vector3 } from 'three'
import { RoundedBoxGeometry } from 'three/examples/jsm/geometries/RoundedBoxGeometry.js'
import { DEG, type V3, addScaled, cross, distance, lerp, mid, normalize, perpendicular, sub } from '../three/vec'
import type { DemoSolve } from './demo'

export interface DriveState { k: number; t: number; solve: DemoSolve | null }
export const DriveContext = createContext<RefObject<DriveState>>({ current: { k: 0, t: 0, solve: null } })
/** Runs every frame with the state of the rep: use it for anything the ready-made movers do not cover. */
export function useDrive(update: (s: DriveState) => void): void {
  const drive = useContext(DriveContext)
  useFrame(() => update(drive.current))
}

// ---------------------------------------------------------------- finishes

export type Finish = 'frame' | 'dark' | 'steel' | 'pad' | 'rubber' | 'touch' | 'accent' | 'iron' | 'wood' | 'screen' | 'mat' | 'belt' | 'red'
const FINISH: Record<Finish, { color: string; roughness: number; metalness: number; emissive?: string; env?: number }> = {
  frame: { color: '#4a545c', roughness: 0.4, metalness: 0.5, env: 0.55 },
  dark: { color: '#2b3237', roughness: 0.5, metalness: 0.4, env: 0.55 },
  steel: { color: '#c3ccd3', roughness: 0.24, metalness: 1, env: 0.6 },
  pad: { color: '#4b2f35', roughness: 0.6, metalness: 0, env: 0.35 },
  rubber: { color: '#2a2f33', roughness: 0.9, metalness: 0, env: 0.4 },
  touch: { color: '#c9b48c', roughness: 0.55, metalness: 0.05, env: 0.35 },
  accent: { color: '#7f9fbc', roughness: 0.36, metalness: 0.5, env: 0.5 },
  iron: { color: '#333a40', roughness: 0.42, metalness: 0.6, env: 0.55 },
  wood: { color: '#a07f5d', roughness: 0.7, metalness: 0, env: 0.4 },
  screen: { color: '#10202b', roughness: 0.18, metalness: 0.1, emissive: '#1f4a63' },
  mat: { color: '#38424a', roughness: 0.95, metalness: 0, env: 0.3 },
  belt: { color: '#23282c', roughness: 0.9, metalness: 0, env: 0.35 },
  red: { color: '#b04a54', roughness: 0.5, metalness: 0.05, env: 0.6 },
}
/** Soft studio reflections, made once per canvas by the player: without them metal looks like plastic. */
export const StudioContext = createContext<Texture | null>(null)
const made = new WeakMap<Texture, Map<Finish, MeshStandardMaterial>>()
const plain = new Map<Finish, MeshStandardMaterial>()
/** The shared material of a finish. */
export function Skin({ of }: { of: Finish }) {
  const studio = useContext(StudioContext)
  let set = studio ? made.get(studio) : plain
  if (!set) made.set(studio as Texture, (set = new Map()))
  let m = set.get(of)
  if (!m) {
    const f = FINISH[of]
    m = new MeshStandardMaterial({ color: f.color, roughness: f.roughness, metalness: f.metalness, emissive: f.emissive ?? '#000000', envMap: studio, envMapIntensity: f.env ?? 0.9 })
    set.set(of, m)
  }
  return <primitive object={m} attach="material" dispose={null} />
}

// ---------------------------------------------------------------- solids

/** What the clipping check (check.ts) knows about a part. `soft` parts may sink in a little; `ignore` parts are not checked. */
export type Solid = 'hard' | 'soft' | 'ignore'
export interface PartProps { finish?: Finish; solid?: Solid; name?: string }

const UP = new Vector3(0, 1, 0)
const quatTo = (dir: V3): [number, number, number, number] => {
  const q = new Quaternion().setFromUnitVectors(UP, new Vector3(...dir))
  return [q.x, q.y, q.z, q.w]
}
/** Orientation with local Y along `y` and local Z as near to `z` as possible. */
export function facing(y: V3, z: V3): [number, number, number, number] {
  const Y = normalize(y)
  const Z = perpendicular(z, Y, [0, 0, 1])
  const X = cross(Y, Z)
  const q = new Quaternion().setFromRotationMatrix(new Matrix4().makeBasis(new Vector3(...X), new Vector3(...Y), new Vector3(...Z)))
  return [q.x, q.y, q.z, q.w]
}

/** A round bar or tube between two points. */
export function Tube({ from, to, r = 0.02, finish = 'frame', solid = 'hard', name, segments = 20 }: PartProps & { from: V3; to: V3; r?: number; segments?: number }) {
  const l = distance(from, to)
  return (
    <mesh position={mid(from, to) as [number, number, number]} quaternion={quatTo(normalize(sub(to, from)))} castShadow receiveShadow name={name ?? 'tube'} userData={{ solid, cyl: [r, l] }}>
      <cylinderGeometry args={[r, r, l, segments]} />
      <Skin of={finish} />
    </mesh>
  )
}

/** A tube through several points with rounded corners: handles, bent frames, hoops. */
export function Bent({ points, r = 0.02, finish = 'frame', closed = false, tension = 0.12, name, segments }: Omit<PartProps, 'solid'> & { points: readonly V3[]; r?: number; closed?: boolean; tension?: number; segments?: number }) {
  const geometry = useMemo(
    () => new TubeGeometry(new CatmullRomCurve3(points.map((p) => new Vector3(...p)), closed, 'catmullrom', tension), segments ?? points.length * 14, r, 14, closed),
    // points are literals in the machine files; compare by value
    [JSON.stringify(points), r, closed, tension, segments],
  )
  return <mesh geometry={geometry} castShadow receiveShadow name={name ?? 'bent'} userData={{ solid: 'ignore' }}><Skin of={finish} /></mesh>
}

function useRounded(size: V3, radius: number): BufferGeometry {
  return useMemo(() => new RoundedBoxGeometry(size[0], size[1], size[2], 3, Math.min(radius, Math.min(...size) * 0.49)), [size[0], size[1], size[2], radius])
}

/** A box with softened edges. `rot` in degrees about x, y, z. */
export function Block({ at, size, rot = [0, 0, 0], radius = 0.008, finish = 'frame', solid = 'hard', name }: PartProps & { at: V3; size: V3; rot?: V3; radius?: number }) {
  const g = useRounded(size, radius)
  return (
    <mesh geometry={g} position={at as [number, number, number]} rotation={[rot[0] * DEG, rot[1] * DEG, rot[2] * DEG]} castShadow receiveShadow name={name ?? 'block'} userData={{ solid, box: size }}>
      <Skin of={finish} />
    </mesh>
  )
}

/** A rectangular frame profile between two points: `w` across, `d` deep (facing `face`). The backbone of most machines. */
export function Beam({ from, to, w = 0.06, d = 0.06, face = [0, 0, 1], finish = 'frame', solid = 'hard', name }: PartProps & { from: V3; to: V3; w?: number; d?: number; face?: V3 }) {
  const l = distance(from, to)
  const g = useRounded([w, l, d], 0.009)
  return (
    <mesh geometry={g} position={mid(from, to) as [number, number, number]} quaternion={facing(sub(to, from), face)} castShadow receiveShadow name={name ?? 'beam'} userData={{ solid, box: [w, l, d] }}>
      <Skin of={finish} />
    </mesh>
  )
}

/**
 * Upholstery. `at` is the middle of the SURFACE the body touches, `normal` points out of it
 * toward the body, `long` is the direction of its length. The cushion lies behind that surface.
 */
export function Cushion({ at, normal, long, size, thick = 0.07, finish = 'pad', solid = 'soft', name, board = true }: PartProps & {
  at: V3; normal: V3; long: V3; /** [width, length] */ size: readonly [number, number]; thick?: number; board?: boolean
}) {
  const n = normalize(normal)
  const q = facing(perpendicular(long, n, [0, 1, 0]), n)
  const g = useRounded([size[0], size[1], thick], 0.028)
  const b = useRounded([size[0] * 0.9, size[1] * 0.94, 0.014], 0.005)
  return (
    <>
      <mesh geometry={g} position={addScaled(at, n, -thick / 2) as [number, number, number]} quaternion={q} castShadow receiveShadow name={name ?? 'cushion'} userData={{ solid, box: [size[0], size[1], thick], pad: true }}>
        <Skin of={finish} />
      </mesh>
      {board && (
        <mesh geometry={b} position={addScaled(at, n, -thick - 0.005) as [number, number, number]} quaternion={q} castShadow name="board" userData={{ solid: 'ignore' }}>
          <Skin of="dark" />
        </mesh>
      )}
    </>
  )
}

/** A foam roller with steel ends, from end to end. Put its axis one roller radius plus the CONTACT distance from the bone. */
export function Roller({ from, to, r = 0.055, finish = 'pad', solid = 'soft', name }: PartProps & { from: V3; to: V3; r?: number }) {
  const d = normalize(sub(to, from))
  return (
    <group>
      <Tube from={addScaled(from, d, -0.02)} to={addScaled(to, d, 0.02)} r={0.013} finish="steel" solid="ignore" />
      <mesh position={mid(from, to) as [number, number, number]} quaternion={quatTo(d)} castShadow receiveShadow name={name ?? 'roller'} userData={{ solid, cyl: [r, distance(from, to)], pad: true }}>
        <capsuleGeometry args={[r, Math.max(0.01, distance(from, to) - 2 * r * 0.55), 4, 28]} />
        <Skin of={finish} />
      </mesh>
    </group>
  )
}

/** A rubber-covered handle to hold, with collars at its ends. */
export function Handle({ from, to, r = 0.016, name }: { from: V3; to: V3; r?: number; name?: string }) {
  const d = normalize(sub(to, from))
  return (
    <group>
      <Tube from={from} to={to} r={r} finish="touch" solid="ignore" name={name ?? 'handle'} />
      <Tube from={from} to={addScaled(from, d, 0.012)} r={r * 1.35} finish="steel" solid="ignore" />
      <Tube from={addScaled(to, d, -0.012)} to={to} r={r * 1.35} finish="steel" solid="ignore" />
    </group>
  )
}

/** The disc of a joint the machine turns on. */
export function Pivot({ at, axis = [1, 0, 0], r = 0.045, width = 0.09 }: { at: V3; axis?: V3; r?: number; width?: number }) {
  const a = normalize(axis)
  return (
    <group>
      <Tube from={addScaled(at, a, -width / 2)} to={addScaled(at, a, width / 2)} r={r} finish="dark" solid="ignore" segments={28} />
      <Tube from={addScaled(at, a, -width / 2 - 0.006)} to={addScaled(at, a, width / 2 + 0.006)} r={r * 0.45} finish="steel" solid="ignore" />
    </group>
  )
}

export function Pulley({ at, axis = [1, 0, 0], r = 0.055 }: { at: V3; axis?: V3; r?: number }) {
  const a = normalize(axis)
  return (
    <group>
      <Tube from={addScaled(at, a, -0.012)} to={addScaled(at, a, 0.012)} r={r} finish="dark" solid="ignore" segments={32} />
      <Tube from={addScaled(at, a, -0.016)} to={addScaled(at, a, 0.016)} r={r * 0.3} finish="steel" solid="ignore" />
    </group>
  )
}

/** Weight plates on a peg. `at` is the inner face of the first plate, `dir` points outward along the peg. */
export function Plates({ at, dir = [1, 0, 0], count = 2, r = 0.2, thick = 0.035, peg = true }: { at: V3; dir?: V3; count?: number; r?: number; thick?: number; peg?: boolean }) {
  const d = normalize(dir)
  return (
    <group>
      {peg && <Tube from={addScaled(at, d, -0.03)} to={addScaled(at, d, count * (thick + 0.006) + 0.08)} r={0.022} finish="steel" />}
      {Array.from({ length: count }, (_, i) => {
        const a = addScaled(at, d, i * (thick + 0.006))
        return (
          <group key={i}>
            <Tube from={a} to={addScaled(a, d, thick)} r={r} finish="iron" segments={44} name="plate" />
            <Tube from={addScaled(a, d, -0.001)} to={addScaled(a, d, thick + 0.001)} r={r * 0.62} finish="dark" solid="ignore" segments={40} />
            <Tube from={addScaled(a, d, -0.003)} to={addScaled(a, d, thick + 0.004)} r={r * 0.2} finish="steel" solid="ignore" segments={24} />
          </group>
        )
      })}
    </group>
  )
}

/** Machine feet: cross-bars on the floor with rubber ends. */
export function FloorBar({ from, to, w = 0.07, h = 0.05 }: { from: readonly [number, number]; to: readonly [number, number]; w?: number; h?: number }) {
  const a: V3 = [from[0], h / 2 + 0.006, from[1]]
  const b: V3 = [to[0], h / 2 + 0.006, to[1]]
  const d = normalize(sub(b, a))
  return (
    <group>
      <Beam from={a} to={b} w={w} d={h} face={[0, 1, 0]} />
      <Beam from={addScaled(a, d, -0.012)} to={addScaled(a, d, 0.03)} w={w + 0.012} d={h + 0.01} face={[0, 1, 0]} finish="rubber" />
      <Beam from={addScaled(b, d, -0.03)} to={addScaled(b, d, 0.012)} w={w + 0.012} d={h + 0.01} face={[0, 1, 0]} finish="rubber" />
    </group>
  )
}

/** A ribbed plate for the feet. `at` is the middle of the surface, `normal` points toward the foot, `long` along the plate's height. */
export function FootPlate({ at, normal, long, size, solid = 'hard' }: { at: V3; normal: V3; long: V3; size: readonly [number, number]; solid?: Solid }) {
  const n = normalize(normal)
  const l = perpendicular(long, n, [0, 1, 0])
  const x = cross(l, n)
  const rows = Math.max(3, Math.round(size[1] / 0.07))
  return (
    <group>
      <mesh position={addScaled(at, n, -0.014) as [number, number, number]} quaternion={facing(l, n)} castShadow receiveShadow name="footplate" userData={{ solid, box: [size[0], size[1], 0.024] }}>
        <boxGeometry args={[size[0], size[1], 0.024]} />
        <Skin of="touch" />
      </mesh>
      {Array.from({ length: rows }, (_, i) => {
        const c = addScaled(addScaled(at, l, ((i + 0.5) / rows - 0.5) * size[1]), n, -0.001)
        return <Tube key={i} from={addScaled(c, x, -size[0] * 0.46)} to={addScaled(c, x, size[0] * 0.46)} r={0.003} finish="dark" solid="ignore" segments={6} />
      })}
    </group>
  )
}

// ---------------------------------------------------------------- movers

/** Turns its children about an axis through `pivot`. Write the children where they are at the start of the rep; `angle` is how far they have turned since (degrees, right-handed). */
export function Swing({ pivot, axis = [1, 0, 0], angle, children }: { pivot: V3; axis?: V3; angle: (k: number, t: number) => number; children: ReactNode }) {
  const g = useRef<Group>(null)
  const ax = useMemo(() => new Vector3(...normalize(axis)), [axis[0], axis[1], axis[2]])
  useDrive(({ k, t }) => { g.current?.quaternion.setFromAxisAngle(ax, angle(k, t) * DEG) })
  return (
    <group ref={g} position={pivot as [number, number, number]}>
      <group position={[-pivot[0], -pivot[1], -pivot[2]]}>{children}</group>
    </group>
  )
}

/** Slides its children. `by` is how far they have moved since the start of the rep. */
export function Shift({ by, children }: { by: (k: number, t: number) => V3; children: ReactNode }) {
  const g = useRef<Group>(null)
  useDrive(({ k, t }) => { const d = by(k, t); g.current?.position.set(d[0], d[1], d[2]) })
  return <group ref={g}>{children}</group>
}

/** Puts its children (drawn around the origin, long side along local Y, front along local Z) at a place and direction that change through the rep. */
export function Carry({ at, along = () => [0, 1, 0], front = () => [0, 0, 1], children }: {
  at: (k: number, t: number, s: DemoSolve | null) => V3; along?: (k: number, t: number, s: DemoSolve | null) => V3; front?: (k: number, t: number, s: DemoSolve | null) => V3; children: ReactNode
}) {
  const g = useRef<Group>(null)
  useDrive(({ k, t, solve }) => {
    if (!g.current) return
    const p = at(k, t, solve)
    g.current.position.set(p[0], p[1], p[2])
    g.current.quaternion.set(...facing(along(k, t, solve), front(k, t, solve)))
  })
  return <group ref={g}>{children}</group>
}

/** Mirrors a part to the other side: draw the left one, get both. */
export function Both({ children }: { children: (side: 1 | -1) => ReactNode }) {
  return <>{children(1)}{children(-1)}</>
}

/** A cable (or belt, chain, rope) through points that may move. */
export function Cable({ path, r = 0.0045, finish = 'steel' }: { path: (k: number, t: number, s: DemoSolve | null) => readonly V3[]; r?: number; finish?: Finish }) {
  const g = useRef<Group>(null)
  const n = useMemo(() => path(0, 0, null).length - 1, [])
  const q = useMemo(() => new Quaternion(), [])
  const d = useMemo(() => new Vector3(), [])
  useDrive(({ k, t, solve }) => {
    if (!g.current) return
    const p = path(k, t, solve)
    g.current.children.forEach((m, i) => {
      const a = p[i], b = p[i + 1]
      if (!a || !b) return
      const l = distance(a, b)
      m.position.set((a[0] + b[0]) / 2, (a[1] + b[1]) / 2, (a[2] + b[2]) / 2)
      if (l > 1e-5) m.quaternion.copy(q.setFromUnitVectors(UP, d.set((b[0] - a[0]) / l, (b[1] - a[1]) / l, (b[2] - a[2]) / l)))
      m.scale.set(1, Math.max(l, 1e-4), 1)
    })
  })
  return (
    <group ref={g}>
      {Array.from({ length: n }, (_, i) => (
        <mesh key={i} name="cable" castShadow userData={{ solid: 'ignore' }}>
          <cylinderGeometry args={[r, r, 1, 8]} />
          <Skin of={finish} />
        </mesh>
      ))}
    </group>
  )
}

/** A soft rope or band as one smooth curve through moving points (battle ropes, jump rope, resistance bands). */
export function Rope({ points, r = 0.012, finish = 'rubber', count = 40 }: { points: (k: number, t: number, s: DemoSolve | null) => readonly V3[]; r?: number; finish?: Finish; count?: number }) {
  const mesh = useRef<Mesh>(null)
  const RING = 8
  const geometry = useMemo(() => {
    const g = new BufferGeometry()
    g.setAttribute('position', new BufferAttribute(new Float32Array((count + 1) * RING * 3), 3))
    g.setAttribute('normal', new BufferAttribute(new Float32Array((count + 1) * RING * 3), 3))
    const idx: number[] = []
    for (let i = 0; i < count; i++) for (let j = 0; j < RING; j++) {
      const a = i * RING + j, b = i * RING + ((j + 1) % RING), c = a + RING, e = b + RING
      idx.push(a, b, c, b, e, c)
    }
    g.setIndex(idx)
    return g
  }, [count])
  const curve = useMemo(() => new CatmullRomCurve3([], false, 'centripetal'), [])
  useDrive(({ k, t, solve }) => {
    curve.points = points(k, t, solve).map((p) => new Vector3(...p))
    const pos = geometry.attributes.position as BufferAttribute
    const nor = geometry.attributes.normal as BufferAttribute
    let side: V3 = [1, 0, 0]
    for (let i = 0; i <= count; i++) {
      const c = curve.getPoint(i / count)
      const tan = curve.getTangent(i / count)
      const T: V3 = normalize([tan.x, tan.y, tan.z])
      side = perpendicular(side, T, [0, 1, 0])
      const up = cross(T, side)
      for (let j = 0; j < RING; j++) {
        const a = (j / RING) * Math.PI * 2
        const n: V3 = [side[0] * Math.cos(a) + up[0] * Math.sin(a), side[1] * Math.cos(a) + up[1] * Math.sin(a), side[2] * Math.cos(a) + up[2] * Math.sin(a)]
        pos.setXYZ(i * RING + j, c.x + n[0] * r, c.y + n[1] * r, c.z + n[2] * r)
        nor.setXYZ(i * RING + j, n[0], n[1], n[2])
      }
    }
    pos.needsUpdate = true
    nor.needsUpdate = true
  })
  return <mesh ref={mesh} geometry={geometry} frustumCulled={false} castShadow name="rope" userData={{ solid: 'ignore' }}><Skin of={finish} /></mesh>
}

// ---------------------------------------------------------------- assemblies

/**
 * A pin-loaded weight stack in its tower. `at` is the middle of its footprint on the floor.
 * The chosen plates rise by `lift(k)` metres; the cable leaves from the top of the stack.
 */
export function WeightStack({ at, height = 1.55, plates = 14, chosen = 6, lift, yaw = 0, width = 0.24, depth = 0.14, tower = true }: {
  at: readonly [number, number]; height?: number; plates?: number; chosen?: number; lift: (k: number, t: number) => number; yaw?: number; width?: number; depth?: number; tower?: boolean
}) {
  const PLATE = 0.034
  const GAP = 0.004
  const base = 0.12
  const top = base + plates * (PLATE + GAP)
  const cut = plates - chosen
  const plate = (i: number): ReactNode => (
    <group key={i}>
      <Block at={[0, base + i * (PLATE + GAP) + PLATE / 2, 0]} size={[width, PLATE, depth]} radius={0.004} finish="iron" name="stack" />
      <Block at={[0, base + i * (PLATE + GAP) + PLATE / 2, depth / 2]} size={[0.035, 0.014, 0.004]} radius={0.001} finish="touch" solid="ignore" />
    </group>
  )
  const x = width / 2 + 0.045
  return (
    <group position={[at[0], 0, at[1]]} rotation={[0, yaw * DEG, 0]}>
      {[1, -1].map((s) => <Tube key={s} from={[s * width * 0.32, 0.06, 0]} to={[s * width * 0.32, height - 0.04, 0]} r={0.011} finish="steel" />)}
      {Array.from({ length: cut }, (_, i) => plate(i))}
      <Shift by={(k, t) => [0, lift(k, t), 0]}>
        {Array.from({ length: chosen }, (_, i) => plate(cut + i))}
        <Block at={[0, top + 0.016, 0]} size={[width * 0.94, 0.03, depth * 0.9]} finish="dark" name="stack" />
        <Tube from={[0, top + 0.03, 0]} to={[0, top + 0.09, 0]} r={0.012} finish="steel" />
        <Tube from={[0, base + cut * (PLATE + GAP) + PLATE / 2, depth / 2]} to={[0, base + cut * (PLATE + GAP) + PLATE / 2, depth / 2 + 0.045]} r={0.009} finish="red" solid="ignore" />
      </Shift>
      <Cable path={(k, t) => [[0, top + 0.09 + lift(k, t), 0], [0, height - 0.05, 0]]} />
      {tower && (
        <>
          {[1, -1].map((s) => <Beam key={s} from={[s * x, 0, 0]} to={[s * x, height, 0]} w={0.045} d={0.08} />)}
          <Beam from={[-x - 0.022, height, 0]} to={[x + 0.022, height, 0]} w={0.08} d={0.05} face={[0, 1, 0]} />
          <Beam from={[-x - 0.022, 0.035, 0]} to={[x + 0.022, 0.035, 0]} w={depth + 0.12} d={0.06} face={[0, 1, 0]} />
        </>
      )}
    </group>
  )
}
/** Height of the cable's top point on a WeightStack: run your own cable from [x, stackTop(height), z]. */
export const stackTop = (height = 1.55): number => height - 0.05

// ---------------------------------------------------------------- free weights, drawn around the origin along local Y (use inside <Carry>)

export function BarbellShape({ length = 1.9, plate = 0.2, count = 1, r = 0.014 }: { length?: number; plate?: number; count?: number; r?: number }) {
  const sleeve = length / 2 - 0.38
  return (
    <group>
      <Tube from={[0, -length / 2 + 0.36, 0]} to={[0, length / 2 - 0.36, 0]} r={r} finish="steel" />
      {[1, -1].map((s) => (
        <group key={s}>
          <Tube from={[0, s * sleeve, 0]} to={[0, (s * length) / 2, 0]} r={0.025} finish="steel" />
          <Tube from={[0, s * sleeve, 0]} to={[0, s * (sleeve + 0.03), 0]} r={0.038} finish="steel" />
          {plate > 0 && <Plates at={[0, s * (sleeve + 0.035), 0]} dir={[0, s, 0]} count={count} r={plate} peg={false} />}
          {plate > 0 && <Tube from={[0, s * (sleeve + 0.045 + count * 0.041), 0]} to={[0, s * (sleeve + 0.075 + count * 0.041), 0]} r={0.036} finish="accent" />}
        </group>
      ))}
    </group>
  )
}

export function DumbbellShape({ head = 0.055, grip = 0.13, headLength = 0.075, hex = true }: { head?: number; grip?: number; headLength?: number; hex?: boolean }) {
  return (
    <group>
      <Tube from={[0, -grip / 2, 0]} to={[0, grip / 2, 0]} r={0.015} finish="steel" solid="ignore" />
      {[1, -1].map((s) => (
        <group key={s}>
          <Tube from={[0, (s * grip) / 2, 0]} to={[0, s * (grip / 2 + headLength), 0]} r={head} finish="iron" segments={hex ? 6 : 28} name="dumbbell" />
          <Tube from={[0, s * (grip / 2 + headLength), 0]} to={[0, s * (grip / 2 + headLength + 0.003), 0]} r={head * 0.55} finish="accent" solid="ignore" />
        </group>
      ))}
    </group>
  )
}

/** Hangs from its handle: the handle's middle is the origin, the bell hangs along −Y, the handle runs along local X. */
export function KettlebellShape({ size = 0.1 }: { size?: number }) {
  return (
    <group>
      <Bent points={[[-0.052, -0.085, 0], [-0.062, -0.03, 0], [-0.045, 0, 0], [0.045, 0, 0], [0.062, -0.03, 0], [0.052, -0.085, 0]]} r={0.0155} finish="iron" tension={0.4} />
      <mesh position={[0, -0.075 - size, 0]} castShadow receiveShadow name="bell" userData={{ solid: 'hard', ball: size }}>
        <sphereGeometry args={[size, 32, 24]} />
        <Skin of="iron" />
      </mesh>
      <Tube from={[0, -0.075 - size, -size - 0.001]} to={[0, -0.075 - size, size + 0.001]} r={size * 0.42} finish="accent" solid="ignore" />
    </group>
  )
}

export function Ball({ at = [0, 0, 0], r, finish = 'rubber', solid = 'hard', seams = false }: { at?: V3; r: number; finish?: Finish; solid?: Solid; seams?: boolean }) {
  return (
    <group position={at as [number, number, number]}>
      <mesh castShadow receiveShadow name="ball" userData={{ solid, ball: r }}>
        <sphereGeometry args={[r, 40, 28]} />
        <Skin of={finish} />
      </mesh>
      {seams && [0, 60, 120].map((a) => (
        <mesh key={a} rotation={[0, a * DEG, 0]} userData={{ solid: 'ignore' }}>
          <torusGeometry args={[r, 0.0035, 6, 60]} />
          <Skin of="accent" />
        </mesh>
      ))}
    </group>
  )
}

export function Mat({ at = [0, 0], size = [0.62, 1.85], yaw = 0 }: { at?: readonly [number, number]; size?: readonly [number, number]; yaw?: number }) {
  return <Block at={[at[0], 0.006, at[1]]} size={[size[0], 0.012, size[1]]} rot={[0, yaw, 0]} radius={0.004} finish="mat" solid="ignore" name="mat" />
}

/** A console with a lit screen, facing `normal`. */
export function Console({ at, normal, size = [0.34, 0.22] }: { at: V3; normal: V3; size?: readonly [number, number] }) {
  const n = normalize(normal)
  const q = facing(perpendicular([0, 1, 0], n, [0, 1, 0]), n)
  return (
    <group position={at as [number, number, number]} quaternion={q}>
      <Block at={[0, 0, -0.02]} size={[size[0], size[1], 0.04]} radius={0.015} finish="dark" name="console" />
      <Block at={[0, 0, 0.002]} size={[size[0] * 0.88, size[1] * 0.8, 0.004]} radius={0.002} finish="screen" solid="ignore" />
    </group>
  )
}

export { lerp }
