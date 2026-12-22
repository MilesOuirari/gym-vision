/** Shared by the free functional kit: flat bands, soft shapes, gloves and the boxing stance, keyframed movements. */
import { type ReactNode, useMemo, useRef } from 'react'
import { BufferAttribute, BufferGeometry, CatmullRomCurve3, type Group, LatheGeometry, Vector2, Vector3 } from 'three'
import { handAxes } from '../../three/skeleton'
import { add, addScaled, cross, DEG, normalize, perpendicular, sub, type V3 } from '../../three/vec'
import { type DemoPose, type DemoSolve, type FootOn, type HandOn, mixV } from '../demo'
import { facing, type Finish, Skin, type Solid, Tube, useDrive } from '../kit'

export const smooth = (x: number): number => { const c = Math.min(1, Math.max(0, x)); return c * c * (3 - 2 * c) }

/** Values at moments: eased between neighbouring keys. Keys are [moment, numbers], in order. */
export function track(keys: readonly (readonly [number, readonly number[]])[], t: number): number[] {
  if (t <= keys[0][0]) return [...keys[0][1]]
  for (let i = 1; i < keys.length; i++) {
    const [b, vb] = keys[i]
    if (t <= b) {
      const [a, va] = keys[i - 1]
      const u = smooth((t - a) / (b - a))
      return va.map((v, j) => v + (vb[j] - v) * u)
    }
  }
  return [...keys[keys.length - 1][1]]
}

// ---------------------------------------------------------------- soft shapes

/** A ball squashed to the three radii. */
export function Oval({ at = [0, 0, 0], radii, finish = 'rubber', rot = [0, 0, 0], solid = 'ignore', name = 'oval' }: { at?: V3; radii: V3; finish?: Finish; rot?: V3; solid?: Solid; name?: string }) {
  return (
    <mesh position={at as [number, number, number]} rotation={[rot[0] * DEG, rot[1] * DEG, rot[2] * DEG]} scale={radii as [number, number, number]} castShadow receiveShadow name={name} userData={{ solid }}>
      <sphereGeometry args={[1, 32, 22]} />
      <Skin of={finish} />
    </mesh>
  )
}

/** A shape turned about the Y axis from [radius, height] points, bottom to top. */
export function Turned({ at = [0, 0, 0], profile, finish = 'rubber' }: { at?: V3; profile: readonly (readonly [number, number])[]; finish?: Finish }) {
  const g = useMemo(() => new LatheGeometry(profile.map(([r, y]) => new Vector2(r, y)), 40), [JSON.stringify(profile)])
  return (
    <mesh geometry={g} position={at as [number, number, number]} castShadow receiveShadow name="turned" userData={{ solid: 'ignore' }}>
      <Skin of={finish} />
    </mesh>
  )
}

/** A flat band through moving points: `width` across `wide`, thin the other way. */
export function Ribbon({ points, wide, width = 0.045, thick = 0.006, finish = 'red', count = 48 }: {
  points: (k: number, t: number, s: DemoSolve | null) => readonly V3[]; wide: V3; width?: number; thick?: number; finish?: Finish; count?: number
}) {
  const geometry = useMemo(() => {
    const g = new BufferGeometry()
    g.setAttribute('position', new BufferAttribute(new Float32Array((count + 1) * 4 * 3), 3))
    const idx: number[] = []
    for (let i = 0; i < count; i++) for (let j = 0; j < 4; j++) {
      const a = i * 4 + j, b = i * 4 + ((j + 1) % 4), c = a + 4, e = b + 4
      idx.push(a, b, c, b, e, c)
    }
    g.setIndex(idx)
    return g
  }, [count])
  const mesh = useRef<Group>(null)
  useDrive(({ k, t, solve }) => {
    const curve = new CatmullRomCurve3(points(k, t, solve).map((p) => new Vector3(...p)), false, 'centripetal')
    const pos = geometry.attributes.position as BufferAttribute
    for (let i = 0; i <= count; i++) {
      const c = curve.getPoint(i / count)
      const tan = curve.getTangent(i / count)
      const T: V3 = [tan.x, tan.y, tan.z]
      const w = perpendicular(wide, T, [0, 0, 1])
      const n = normalize(cross(T, w))
      const corners: [number, number][] = [[1, 1], [-1, 1], [-1, -1], [1, -1]]
      corners.forEach(([u, v], j) => pos.setXYZ(i * 4 + j,
        c.x + (w[0] * u * width) / 2 + (n[0] * v * thick) / 2,
        c.y + (w[1] * u * width) / 2 + (n[1] * v * thick) / 2,
        c.z + (w[2] * u * width) / 2 + (n[2] * v * thick) / 2))
    }
    pos.needsUpdate = true
    geometry.computeVertexNormals()
  })
  return (
    <group ref={mesh}>
      <mesh geometry={geometry} frustumCulled={false} castShadow name="ribbon" userData={{ solid: 'ignore' }}>
        <Skin of={finish} />
      </mesh>
    </group>
  )
}

// ---------------------------------------------------------------- where things are on the solved body

type Side = 'left' | 'right'
/** The middle of the closed hand of a solved body. */
export function fistOf(s: DemoSolve, side: Side): V3 {
  const w = s.joints[`${side}_wrist`] as V3
  return addScaled(w, normalize(sub(w, s.joints[`${side}_elbow`] as V3)), 0.08)
}

// ---------------------------------------------------------------- boxing gloves

function Glove({ side }: { side: Side }) {
  const g = useRef<Group>(null)
  const sx = side === 'left' ? 1 : -1
  useDrive(({ solve }) => {
    if (!g.current || !solve) return
    const w = solve.joints[`${side}_wrist`] as V3
    const fore = normalize(sub(w, solve.joints[`${side}_elbow`] as V3))
    const hint = solve.hints.hand?.[side]
    const a = handAxes(side === 'left' ? 'L' : 'R', fore, (hint?.axis ?? [0, 1, 0]) as V3, (hint?.palm ?? [-sx, 0, 0]) as V3, 0, hint?.thumb)
    g.current.position.set(w[0], w[1], w[2])
    g.current.quaternion.set(...facing(a.fingers, a.normal))
  })
  // local: Y toward the knuckles, Z out of the palm; the thumb is on −X for the left hand
  const t = -sx
  return (
    <group ref={g}>
      <Oval at={[0, 0.085, 0.012]} radii={[0.07, 0.088, 0.064]} finish="red" name="glove" />
      <Oval at={[0, 0.045, 0.005]} radii={[0.058, 0.07, 0.05]} finish="red" name="glove" />
      <Oval at={[t * 0.052, 0.062, 0.035]} radii={[0.03, 0.055, 0.032]} rot={[0, 0, t * 14]} finish="red" name="glove" />
      <Tube from={[0, -0.085, 0]} to={[0, 0.02, 0]} r={0.046} finish="red" solid="ignore" />
      <Tube from={[0, -0.062, 0]} to={[0, -0.022, 0]} r={0.049} finish="touch" solid="ignore" />
      <Tube from={[0, -0.09, 0]} to={[0, -0.082, 0]} r={0.048} finish="dark" solid="ignore" />
    </group>
  )
}
export const Gloves = () => <><Glove side="left" /><Glove side="right" /></>

// ---------------------------------------------------------------- the boxing stance (left foot leads)

export const FIST_R = 0.02
/** A closed hand travelling from the guard (e 0) to a straight punch (e 1); written in real coordinates. */
export function punching(side: Side, guard: V3, target: V3, e: number, elbowOut = 0.15): HandOn {
  const sx = side === 'left' ? 1 : -1
  return {
    hand: mixV(guard, target, e),
    axis: mixV([0, 1, -0.2], [sx, 0.1, 0], e),
    palm: mixV([-sx, 0, -0.2], [0, -1, 0], e),
    elbow: [sx * (0.55 + elbowOut * e), -1 + 0.7 * e, -0.05],
    curl: 'fist',
  }
}
/** The guard: fists by the chin. */
export const GUARD: { left: V3; right: V3 } = { left: [0.085, 1.45, 0.325], right: [-0.085, 1.47, 0.18] }

/** Feet of the stance. `pivot` 0…1 turns the rear heel out and up (cross), `lead` the same for the front foot (hook). */
export function stanceFeet(pivot = 0, lead = 0): { left: FootOn; right: FootOn } {
  const turn = (deg: number): V3 => [Math.sin(deg * DEG), 0, Math.cos(deg * DEG)]
  const lifted = (at: V3, deg: number, lift: number): FootOn => {
    const f = turn(deg)
    const a = lift * DEG
    return { foot: at, at: 'ball', forward: [f[0] * Math.cos(a), -Math.sin(a), f[2] * Math.cos(a)], up: [f[0] * Math.sin(a), Math.cos(a), f[2] * Math.sin(a)], knee: add(f, [0, 0.15, 0]) }
  }
  return {
    left: lifted([0.14, 0, 0.3], -15 - 40 * lead, 12 * lead),
    right: lifted([-0.2, 0, -0.14], -50 + 32 * pivot, 6 + 24 * pivot),
  }
}

/** The body in the stance: `yaw` turns hips and shoulders (− shows the lead shoulder), the head stays on the target. */
export function stance(yaw: number, o: { hips?: V3; chest?: number } = {}): Omit<DemoPose, 'arms' | 'legs'> {
  const chest = o.chest ?? -4
  return {
    hips: o.hips ?? [0, 0.875, 0.02],
    pelvis: { yaw, pitch: 3 },
    spine: { yaw: chest, pitch: 8 },
    head: { yaw: -(yaw + chest) * 0.85, pitch: 4 },
  }
}

/** A damped swing that starts at moment `hit` (0..1 of the rep of `seconds`) and has died by the end of it. */
export function knock(t: number, hit: number, seconds: number, hz = 1.3): number {
  const u = t - Math.floor(t)
  if (u < hit) return 0
  const s = (u - hit) * seconds
  return Math.sin(s * hz * Math.PI * 2) * Math.exp(-1.8 * s) * (1 - smooth((u - 0.85) / 0.15))
}

/** A floor-standing frame with an arm reaching forward-over, for hanging things from. The post stands at `z`. */
export function HangingFrame({ z, top, to, children }: { z: number; top: number; to: number; children?: ReactNode }) {
  return (
    <group>
      <Tube from={[0, 0.03, z]} to={[0, top, z]} r={0.045} />
      <Tube from={[0, top, z + 0.03]} to={[0, top, to - 0.06]} r={0.035} />
      <Tube from={[0, top - 0.45, z]} to={[0, top - 0.02, z - 0.4]} r={0.022} />
      <Tube from={[-0.5, 0.035, z + 0.35]} to={[0, 0.035, z]} r={0.035} />
      <Tube from={[0.5, 0.035, z + 0.35]} to={[0, 0.035, z]} r={0.035} />
      <Tube from={[0, 0.035, z]} to={[0, 0.035, z - 0.3]} r={0.035} />
      {children}
    </group>
  )
}
