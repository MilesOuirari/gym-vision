/**
 * The equipment drawn with the figure: clean, simple shapes placed from the pose, so a bar
 * always passes through both hands and a bench is always under the body.
 */
import { useFrame } from '@react-three/fiber'
import { type RefObject, useMemo, useRef } from 'react'
import { type Group, Quaternion, Vector3 } from 'three'
import type { ExerciseAnimation, PropKind } from '../contracts/figure'
import type { FigureFrame } from './Figure'
import { type RigSolve, bendAngle, sampleRig } from './rig'
import type { FigureTheme } from './theme'
import { type V3, add, addScaled, mid, normalize, scale, sub } from './vec'

const UP = new Vector3(0, 1, 0)
const tmp = new Vector3()
const aim = (g: Group, from: V3, dir: V3): void => {
  g.position.set(from[0], from[1], from[2])
  g.quaternion.setFromUnitVectors(UP, tmp.set(dir[0], dir[1], dir[2]).normalize())
}

export const BARBELL = { length: 1.9, plate: 0.2, bar: 0.014 } as const

/** Where a bar held in both hands is: its middle and its direction (from the right hand to the left). */
function barLine(frame: FigureFrame): { center: V3; dir: V3 } | null {
  const h = frame.hands
  if (!h) return null
  const l = addScaled(h.left.palm, h.left.normal, 0.004)
  const r = addScaled(h.right.palm, h.right.normal, 0.004)
  return { center: mid(l, r), dir: normalize(sub(l, r), [1, 0, 0]) }
}

function Metal({ t, dark }: { t: FigureTheme; dark?: boolean }) {
  return <meshStandardMaterial color={dark ? t.prop.dark : t.prop.metal} roughness={dark ? 0.7 : 0.38} metalness={dark ? 0.1 : 0.55} />
}
const Pad = ({ t }: { t: FigureTheme }) => <meshStandardMaterial color={t.prop.pad} roughness={0.85} />

/** A cylinder lying along local Y, centred. */
function Rod({ r, length, children, y = 0, segments = 20 }: { r: number; length: number; y?: number; segments?: number; children: React.ReactNode }) {
  return (
    <mesh position={[0, y, 0]} castShadow receiveShadow>
      <cylinderGeometry args={[r, r, length, segments]} />
      {children}
    </mesh>
  )
}

function Barbell({ live, t }: { live: RefObject<FigureFrame | null>; t: FigureTheme }) {
  const g = useRef<Group>(null)
  useFrame(() => {
    const line = live.current && barLine(live.current)
    if (!g.current || !line) return
    aim(g.current, line.center, line.dir)
  })
  const L = BARBELL.length
  return (
    <group ref={g}>
      <Rod r={BARBELL.bar} length={L - 0.7}><Metal t={t} /></Rod>
      {[1, -1].map((s) => (
        <group key={s} position={[0, s * (L / 2 - 0.19), 0]}>
          <Rod r={0.025} length={0.38}><Metal t={t} /></Rod>
          <Rod r={0.04} length={0.03} y={-s * 0.19}><Metal t={t} /></Rod>
          <Rod r={BARBELL.plate} length={0.045} y={-s * 0.13} segments={40}><Metal t={t} dark /></Rod>
          <Rod r={BARBELL.plate * 0.42} length={0.05} y={-s * 0.13} segments={32}><meshStandardMaterial color={t.prop.accent} roughness={0.5} /></Rod>
          <Rod r={0.15} length={0.03} y={-s * 0.085} segments={36}><Metal t={t} dark /></Rod>
        </group>
      ))}
    </group>
  )
}

function Dumbbells({ live, t }: { live: RefObject<FigureFrame | null>; t: FigureTheme }) {
  const left = useRef<Group>(null)
  const right = useRef<Group>(null)
  useFrame(() => {
    const h = live.current?.hands
    if (!h) return
    if (left.current) aim(left.current, addScaled(h.left.palm, h.left.normal, 0.004), h.left.across)
    if (right.current) aim(right.current, addScaled(h.right.palm, h.right.normal, 0.004), h.right.across)
  })
  return (
    <>
      {[left, right].map((ref, i) => (
        <group key={i} ref={ref}>
          <Rod r={0.014} length={0.2}><Metal t={t} /></Rod>
          {[1, -1].map((s) => (
            <group key={s} position={[0, s * 0.1, 0]}>
              <Rod r={0.052} length={0.07} segments={8}><Metal t={t} dark /></Rod>
              <Rod r={0.03} length={0.076}><meshStandardMaterial color={t.prop.accent} roughness={0.5} /></Rod>
            </group>
          ))}
        </group>
      ))}
    </>
  )
}

function Kettlebell({ live, t }: { live: RefObject<FigureFrame | null>; t: FigureTheme }) {
  const g = useRef<Group>(null)
  useFrame(() => {
    const f = live.current
    const line = f && barLine(f)
    if (!g.current || !f || !line) return
    const hang = normalize(add(
      sub(f.pose.left_wrist, f.pose.left_elbow),
      sub(f.pose.right_wrist, f.pose.right_elbow),
    ), [0, -1, 0])
    aim(g.current, line.center, hang)
  })
  return (
    <group ref={g}>
      <mesh position={[0, 0.06, 0]} rotation={[0, 0, 0]} castShadow>
        <torusGeometry args={[0.062, 0.015, 12, 28]} />
        <Metal t={t} dark />
      </mesh>
      <mesh position={[0, 0.2, 0]} castShadow>
        <sphereGeometry args={[0.105, 28, 20]} />
        <Metal t={t} dark />
      </mesh>
      <Rod r={0.107} length={0.02} y={0.2} segments={32}><meshStandardMaterial color={t.prop.accent} roughness={0.5} /></Rod>
    </group>
  )
}

/** A padded board on a simple frame. `along` is its long direction on the floor. */
function Bench({ t, center, along, top, length = 1.25, width = 0.3 }: { t: FigureTheme; center: V3; along: V3; top: number; length?: number; width?: number }) {
  const yaw = Math.atan2(along[0], along[2])
  return (
    <group position={[center[0], 0, center[2]]} rotation={[0, yaw, 0]}>
      <mesh position={[0, top - 0.035, 0]} castShadow receiveShadow>
        <boxGeometry args={[width, 0.07, length]} />
        <Pad t={t} />
      </mesh>
      {[1, -1].map((s) => (
        <group key={s} position={[0, 0, s * (length / 2 - 0.16)]}>
          <mesh position={[0, (top - 0.07) / 2, 0]} castShadow>
            <boxGeometry args={[0.05, top - 0.07, 0.05]} />
            <Metal t={t} />
          </mesh>
          <mesh position={[0, 0.02, 0]} castShadow>
            <boxGeometry args={[width + 0.16, 0.04, 0.05]} />
            <Metal t={t} />
          </mesh>
        </group>
      ))}
    </group>
  )
}

function Seat({ t, start, back }: { t: FigureTheme; start: RigSolve; back?: 'upright' | 'incline' }) {
  const j = start.joints
  const hip = mid(j.left_hip, j.right_hip)
  const shoulder = mid(j.left_shoulder, j.right_shoulder)
  const fwd: V3 = normalize([start.pelvis[6], 0, start.pelvis[8]], [0, 0, 1])
  const yaw = Math.atan2(fwd[0], fwd[2])
  const top = Math.max(0.2, hip[1] - 0.1)
  const spine = sub(shoulder, hip)
  const lean = Math.atan2(-(spine[0] * fwd[0] + spine[2] * fwd[2]), spine[1]) // backward lean of the torso
  return (
    <group position={[hip[0], 0, hip[2]]} rotation={[0, yaw, 0]}>
      <mesh position={[0, top - 0.03, 0.1]} castShadow receiveShadow>
        <boxGeometry args={[0.36, 0.06, 0.4]} />
        <Pad t={t} />
      </mesh>
      <mesh position={[0, (top - 0.06) / 2, 0.08]} castShadow>
        <boxGeometry args={[0.07, top - 0.06, 0.07]} />
        <Metal t={t} />
      </mesh>
      <mesh position={[0, 0.02, 0.08]} castShadow>
        <boxGeometry args={[0.5, 0.04, 0.5]} />
        <Metal t={t} dark />
      </mesh>
      {back && (
        <group position={[0, top, -0.1]} rotation={[back === 'incline' ? lean : Math.min(0.2, Math.max(0, lean)), 0, 0]}>
          <mesh position={[0, 0.36, -0.045]} castShadow receiveShadow>
            <boxGeometry args={[0.32, 0.7, 0.06]} />
            <Pad t={t} />
          </mesh>
          <mesh position={[0, 0.3, -0.1]} castShadow>
            <boxGeometry args={[0.06, 0.62, 0.05]} />
            <Metal t={t} />
          </mesh>
        </group>
      )}
    </group>
  )
}

function Cable({ live, t, anchor, handle }: { live: RefObject<FigureFrame | null>; t: FigureTheme; anchor: V3; handle: number }) {
  const bar = useRef<Group>(null)
  const cable = useRef<Group>(null)
  const q = useMemo(() => new Quaternion(), [])
  useFrame(() => {
    const line = live.current && barLine(live.current)
    if (!line || !bar.current || !cable.current) return
    aim(bar.current, line.center, line.dir)
    const to = sub(anchor, line.center)
    const len = Math.hypot(to[0], to[1], to[2])
    aim(cable.current, mid(anchor, line.center), scale(to, 1 / Math.max(len, 1e-6)))
    cable.current.scale.set(1, len, 1)
    void q
  })
  return (
    <>
      <group ref={bar}>
        <Rod r={0.013} length={handle}><Metal t={t} /></Rod>
        {[1, -1].map((s) => <Rod key={s} r={0.017} length={0.12} y={s * (handle / 2 - 0.06)}><Metal t={t} dark /></Rod>)}
      </group>
      <group ref={cable}>
        <mesh>
          <cylinderGeometry args={[0.004, 0.004, 1, 8]} />
          <meshStandardMaterial color={t.prop.cable} roughness={0.5} metalness={0.4} />
        </mesh>
      </group>
      <group position={[anchor[0], anchor[1], anchor[2]]}>
        <mesh rotation={[0, 0, Math.PI / 2]} castShadow>
          <cylinderGeometry args={[0.05, 0.05, 0.03, 24]} />
          <Metal t={t} dark />
        </mesh>
        <mesh position={[0, 0.07, 0]}>
          <boxGeometry args={[0.05, 0.1, 0.05]} />
          <Metal t={t} />
        </mesh>
      </group>
    </>
  )
}

function range(animation: ExerciseAnimation, pick: (s: RigSolve) => number): { min: number; max: number } {
  let min = Infinity
  let max = -Infinity
  for (let i = 0; i <= 16; i++) {
    const v = pick(sampleRig(animation, i / 16))
    min = Math.min(min, v)
    max = Math.max(max, v)
  }
  return { min, max }
}

/** True when the figure starts the rep sitting: hips low, knees bent, feet on the floor. */
export function isSeated(s: RigSolve): boolean {
  const j = s.joints
  const hip = (j.left_hip[1] + j.right_hip[1]) / 2
  const knee = bendAngle(j.left_hip, j.left_knee, j.left_ankle)
  const ankle = Math.min(j.left_ankle[1], j.right_ankle[1])
  const upright = j.left_shoulder[1] - j.left_hip[1] > 0.3
  return upright && hip > 0.33 && hip < 0.66 && knee > 55 && knee < 125 && ankle < 0.2
}

export interface ExercisePropProps {
  kind: PropKind
  animation: ExerciseAnimation
  live: RefObject<FigureFrame | null>
  theme: FigureTheme
}

/** Extra room the equipment needs in the picture: half-width (x), height (y), and forward reach (z). */
export function propExtent(kind: PropKind): { x: number; top: number; front: number } {
  switch (kind) {
    case 'barbell': return { x: BARBELL.length / 2, top: 0, front: 0 }
    case 'cable_high': return { x: 0.6, top: 2.25, front: 0 }
    case 'cable_low': return { x: 0, top: 0, front: 1.1 }
    case 'pullup_bar': return { x: 0.7, top: 0, front: 0 }
    case 'punching_bag': return { x: 0, top: 2.2, front: 1.1 }
    case 'mat': return { x: 0.36, top: 0, front: 0 }
    default: return { x: 0, top: 0, front: 0 }
  }
}

export function ExerciseProp({ kind, animation, live, theme: t }: ExercisePropProps) {
  const start = useMemo(() => sampleRig(animation, 0), [animation])
  const info = useMemo(() => {
    const j = start.joints
    const hip = mid(j.left_hip, j.right_hip)
    const shoulder = mid(j.left_shoulder, j.right_shoulder)
    const feet = mid(j.left_ankle, j.right_ankle)
    const spine = sub(shoulder, hip)
    const lying = Math.abs(spine[1]) < 0.3
    const along: V3 = lying ? normalize([spine[0], 0, spine[2]], [0, 0, 1]) : normalize([start.pelvis[6], 0, start.pelvis[8]], [0, 0, 1])
    const handsTop = range(animation, (s) => Math.max(s.joints.left_wrist[1], s.joints.right_wrist[1])).max
    const reach = range(animation, (s) => Math.max(s.joints.left_wrist[2], s.joints.right_wrist[2])).max
    const hands = mid(j.left_wrist, j.right_wrist)
    return { hip, shoulder, feet, lying, along, handsTop, reach, hands, body: mid(hip, shoulder) }
  }, [animation, start])

  const seat = isSeated(start) && !['seat', 'bench', 'incline_bench', 'machine_seat_back', 'leg_press_sled'].includes(kind)
  const grip = Math.hypot(...(sub(start.joints.left_wrist, start.joints.right_wrist) as [number, number, number]))

  let main: React.ReactNode = null
  switch (kind) {
    case 'barbell': main = <Barbell live={live} t={t} />; break
    case 'dumbbells': main = <Dumbbells live={live} t={t} />; break
    case 'kettlebell': main = <Kettlebell live={live} t={t} />; break
    case 'bench':
      main = info.lying
        ? <Bench t={t} center={info.body} along={info.along} top={Math.min(info.hip[1], info.shoulder[1]) - 0.1} />
        : <Bench t={t} center={info.hip} along={[info.along[2], 0, -info.along[0]]} top={info.hip[1] - 0.1} length={1.1} />
      break
    case 'incline_bench': main = <Seat t={t} start={start} back="incline" />; break
    case 'seat': main = <Seat t={t} start={start} />; break
    case 'machine_seat_back': main = <Seat t={t} start={start} back="upright" />; break
    case 'cable_high':
      main = <Cable live={live} t={t} anchor={[info.hands[0], Math.max(2.0, info.handsTop + 0.42), info.hands[2]]} handle={Math.max(0.5, grip + 0.3)} />
      break
    case 'cable_low':
      main = <Cable live={live} t={t} anchor={[info.hands[0], 0.14, info.feet[2] + info.along[2] * 1.0 + 0.0]} handle={Math.max(0.3, grip + 0.16)} />
      break
    case 'pullup_bar': {
      const y = Math.max(start.joints.left_wrist[1], start.joints.right_wrist[1]) + 0.085
      main = (
        <group position={[info.hands[0], y, info.hands[2]]}>
          <mesh rotation={[0, 0, Math.PI / 2]} castShadow>
            <cylinderGeometry args={[0.016, 0.016, 1.3, 20]} />
            <Metal t={t} />
          </mesh>
          {[1, -1].map((s) => (
            <mesh key={s} position={[s * 0.62, 0.3, 0]}>
              <cylinderGeometry args={[0.016, 0.016, 0.6, 12]} />
              <Metal t={t} dark />
            </mesh>
          ))}
        </group>
      )
      break
    }
    case 'leg_press_sled': {
      const knee = mid(start.joints.left_knee, start.joints.right_knee)
      const push = normalize(sub(info.feet, knee), [0, 0, 1])
      const at = addScaled(info.feet, push, 0.09)
      main = <SledPlate live={live} t={t} start={at} push={push} />
      break
    }
    case 'punching_bag':
      main = (
        <group position={[info.feet[0], 0, info.reach + 0.11 + 0.17]}>
          <mesh position={[0, 1.22, 0]} castShadow receiveShadow>
            <capsuleGeometry args={[0.17, 0.75, 8, 28]} />
            <meshStandardMaterial color={t.prop.pad} roughness={0.75} />
          </mesh>
          <mesh position={[0, 1.22, 0]}>
            <cylinderGeometry args={[0.173, 0.173, 0.07, 28]} />
            <meshStandardMaterial color={t.prop.accent} roughness={0.6} />
          </mesh>
          <mesh position={[0, 2.1, 0]}>
            <cylinderGeometry args={[0.006, 0.006, 0.7, 6]} />
            <Metal t={t} />
          </mesh>
        </group>
      )
      break
    case 'mat': {
      const yaw = Math.atan2(info.along[0], info.along[2])
      const c = info.lying ? mid(info.body, info.feet) : info.feet
      main = (
        <mesh position={[c[0], 0.006, info.lying ? (c[2] + info.body[2]) / 2 : c[2]]} rotation={[0, yaw, 0]} receiveShadow>
          <boxGeometry args={[0.66, 0.012, 1.9]} />
          <meshStandardMaterial color={t.prop.mat} roughness={0.95} />
        </mesh>
      )
      break
    }
    case 'box': {
      const raised = Math.max(start.joints.left_ankle[1], start.joints.right_ankle[1]) > 0.22
      const h = raised ? Math.max(start.joints.left_ankle[1], start.joints.right_ankle[1]) - 0.075 : 0.42
      const at = raised
        ? (start.joints.left_ankle[1] > start.joints.right_ankle[1] ? start.joints.left_ankle : start.joints.right_ankle)
        : addScaled(info.feet, info.along, 0.55)
      main = (
        <mesh position={[raised ? info.feet[0] : at[0], h / 2, at[2] + (raised ? 0.06 : 0)]} castShadow receiveShadow>
          <boxGeometry args={[0.6, h, 0.5]} />
          <meshStandardMaterial color={t.prop.pad} roughness={0.8} />
        </mesh>
      )
      break
    }
    default: main = null
  }
  return (
    <>
      {main}
      {seat && <Seat t={t} start={start} />}
    </>
  )
}

function SledPlate({ live, t, start, push }: { live: RefObject<FigureFrame | null>; t: FigureTheme; start: V3; push: V3 }) {
  const g = useRef<Group>(null)
  const feet0 = useRef<V3 | null>(null)
  useFrame(() => {
    const f = live.current
    if (!f || !g.current) return
    const feet = mid(f.pose.left_ankle, f.pose.right_ankle)
    feet0.current ??= feet
    const d = sub(feet, feet0.current)
    const along = d[0] * push[0] + d[1] * push[1] + d[2] * push[2]
    aim(g.current, addScaled(start, push, along), push)
  })
  return (
    <>
      <group ref={g}>
        <mesh castShadow receiveShadow>
          <boxGeometry args={[0.6, 0.04, 0.5]} />
          <Metal t={t} dark />
        </mesh>
      </group>
      <RailPair t={t} from={addScaled(start, push, -0.9)} dir={push} />
    </>
  )
}

function RailPair({ t, from, dir }: { t: FigureTheme; from: V3; dir: V3 }) {
  const g = useRef<Group>(null)
  useFrame(() => { if (g.current) aim(g.current, addScaled(from, dir, 0.9), dir) })
  return (
    <group ref={g}>
      {[1, -1].map((s) => (
        <mesh key={s} position={[s * 0.36, 0, 0]}>
          <cylinderGeometry args={[0.018, 0.018, 2.2, 12]} />
          <Metal t={t} />
        </mesh>
      ))}
    </group>
  )
}
