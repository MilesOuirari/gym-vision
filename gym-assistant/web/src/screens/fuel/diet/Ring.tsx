/**
 * The day as a ring on the floor around the body: the light band is the time to eat, the bone
 * blocks are the meals (as tall as their share of the calories), the warm wall is the training
 * (as tall as what it costs), and the muscles it works are lit. Now is always in front; what
 * comes next is on the side one reads towards.
 */
import { useFrame, useThree } from '@react-three/fiber'
import { type ReactNode, type RefObject, useEffect, useMemo, useRef } from 'react'
import { BufferGeometry, Color, Float32BufferAttribute, type Group, type Mesh, MeshStandardMaterial, Vector3 } from 'three'
import { clock, DAY, type Meal, type Training, type Window } from '../../../diet/fasting'
import { Stage, type StageFocus, useStage } from '../../../three/Stage'
import { theme } from '../../../three/theme'
import { Body, type Heat } from '../../../ui/BodyStage'

const R = 0.9
const BONE = '#f3efe7', EMBER = '#f58236', TRACK = '#3b444a'
const TALL = 0.62 / 1000 // metres per kcal
const FOCUS: StageFocus = { center: [0, 0.74, 0], size: [2.3, 1.62, 2.3], round: true }
const STAGE = { ...theme, stage: { ...theme.stage, ring: 0 } }

/** A curved block between two times: inner and outer radius, from the floor up to height 1 (scaled to size). */
function arc(from: number, to: number, inner: number, outer: number, dir: number, round = 0): BufferGeometry {
  const n = Math.max(3, Math.ceil(((to - from) / DAY) * 180))
  const pos: number[] = [], idx: number[] = []
  const at = (m: number): [number, number] => { const a = (m / DAY) * Math.PI * 2 * dir; return [Math.sin(a), Math.cos(a)] }
  const quad = (a: number[], b: number[], c: number[], d: number[]): void => { const i = pos.length / 3; pos.push(...a, ...b, ...c, ...d); idx.push(i, i + 1, i + 2, i, i + 2, i + 3) }
  const wide = (i: number): [number, number] => {
    // the ends of flat bands are rounded off a little
    if (!round) return [inner, outer]
    const e = Math.min(i, n - i) * ((to - from) / n) / DAY * Math.PI * 2 * R
    const h = (outer - inner) / 2, k = Math.sqrt(Math.max(0, 1 - (1 - Math.min(1, e / h)) ** 2))
    return [inner + h * (1 - k), outer - h * (1 - k)]
  }
  for (let i = 0; i < n; i++) {
    const [s0, c0] = at(from + ((to - from) * i) / n), [s1, c1] = at(from + ((to - from) * (i + 1)) / n)
    const [i0, o0] = wide(i), [i1, o1] = wide(i + 1)
    quad([s0 * o0, 1, c0 * o0], [s1 * o1, 1, c1 * o1], [s1 * i1, 1, c1 * i1], [s0 * i0, 1, c0 * i0])
    quad([s0 * o0, 0, c0 * o0], [s1 * o1, 0, c1 * o1], [s1 * o1, 1, c1 * o1], [s0 * o0, 1, c0 * o0])
    quad([s1 * i1, 0, c1 * i1], [s0 * i0, 0, c0 * i0], [s0 * i0, 1, c0 * i0], [s1 * i1, 1, c1 * i1])
  }
  for (const m of [from, to]) { const [s, c] = at(m); quad([s * inner, 0, c * inner], [s * outer, 0, c * outer], [s * outer, 1, c * outer], [s * inner, 1, c * inner]) }
  const g = new BufferGeometry()
  g.setAttribute('position', new Float32BufferAttribute(pos, 3)); g.setIndex(idx); g.computeVertexNormals()
  return g
}

function Block({ from, to, inner, outer, height, color, dir, delay, round, glow }: { from: number; to: number; inner: number; outer: number; height: number; color: string; dir: number; delay: number; round?: boolean; glow?: number }) {
  const { reducedMotion } = useStage()
  const invalidate = useThree((s) => s.invalidate)
  const ref = useRef<Mesh>(null)
  const t = useRef(0)
  const h = useRef(reducedMotion ? height : 0.0001)
  const geometry = useMemo(() => arc(from, to, inner, outer, dir, round ? 1 : 0), [from, to, inner, outer, dir, round])
  const material = useMemo(() => new MeshStandardMaterial({ color, roughness: 0.62, side: 2, emissive: new Color(color), emissiveIntensity: glow ?? 0 }), [color, glow])
  useEffect(() => () => geometry.dispose(), [geometry])
  useEffect(() => () => material.dispose(), [material])
  useEffect(() => invalidate(), [height, geometry, invalidate])
  useFrame((_, raw) => {
    const d = Math.min(raw, 0.05)
    t.current += d
    if (reducedMotion) h.current = height
    else if (t.current > delay) h.current += (height - h.current) * (1 - Math.exp(-d * 5))
    if (ref.current) ref.current.scale.y = Math.max(0.0001, h.current)
    if (Math.abs(h.current - height) > 0.001) invalidate()
  })
  return <mesh ref={ref} geometry={geometry} material={material} castShadow receiveShadow scale={[1, 0.0001, 1]} />
}

export interface RingLabel { key: string; at: number; y: number; text: string; kind: 'meal' | 'train' }

/** Turns the ring so that `now` is in front, and keeps the labels over their blocks. */
function Turn({ now, dir, labels, els, children }: { now: number; dir: number; labels: RingLabel[]; els: RefObject<Map<string, HTMLSpanElement>>; children: ReactNode }) {
  const { reducedMotion } = useStage()
  const { camera, size, invalidate } = useThree()
  const group = useRef<Group>(null)
  const want = -(now / DAY) * Math.PI * 2 * dir
  const angle = useRef(reducedMotion ? want : want + 0.9 * dir)
  const v = useMemo(() => new Vector3(), [])
  useEffect(() => invalidate(), [want, labels, invalidate])
  useFrame((_, raw) => {
    const d = Math.atan2(Math.sin(want - angle.current), Math.cos(want - angle.current))
    angle.current += reducedMotion ? d : d * (1 - Math.exp(-Math.min(raw, 0.05) * 3.2))
    if (Math.abs(d) > 0.001) invalidate()
    if (group.current) group.current.rotation.y = angle.current
    const placed: { x: number; y: number; w: number }[] = []
    // the nearest first: they keep their place, those behind them make room
    const all = labels.map((l) => {
      const a = (l.at / DAY) * Math.PI * 2 * dir + angle.current
      v.set(Math.sin(a) * R, l.y + 0.05, Math.cos(a) * R).project(camera)
      return { l, x: ((v.x + 1) / 2) * size.width, y: ((1 - v.y) / 2) * size.height, near: Math.cos(a) }
    }).sort((a, b) => b.near - a.near)
    for (const p of all) {
      const el = els.current?.get(p.l.key)
      if (!el) continue
      const w = el.offsetWidth / 2 + 4
      const x = Math.min(size.width - w, Math.max(w, p.x))
      let y = p.y
      for (const q of placed) if (Math.abs(q.x - x) < q.w + w && Math.abs(q.y - y) < 19) y = q.y - 19
      placed.push({ x, y, w })
      el.style.transform = `translate(${x}px, ${y}px) translate(-50%, -100%)`
      el.style.opacity = p.near < -0.35 && Math.abs(p.x - size.width / 2) < 46 ? '0' : p.near < 0 ? '0.72' : '1'
    }
  })
  return <group ref={group}>{children}</group>
}

export function DayRing({ window: w, meals, kcal, training, cost, heat, now, rtl, reduced, label, trainLabel, className }: {
  window: Window; meals: readonly Meal[]; kcal: number; training: Training | null; cost: number; heat: Heat; now: number; rtl: boolean; reduced: boolean; label: string; trainLabel: string; className?: string
}) {
  const dir = rtl ? -1 : 1
  const els = useRef(new Map<string, HTMLSpanElement>())
  const labels = useMemo<RingLabel[]>(() => [
    ...meals.map((m, i): RingLabel => ({ key: `m${i}`, at: m.at, y: Math.max(0.05, m.share * kcal * TALL), text: clock(m.at), kind: 'meal' })),
    ...(training ? [{ key: 't', at: training.at + training.minutes / 2, y: Math.max(0.08, cost * TALL) + 0.02, text: `${trainLabel} ${clock(training.at)}`, kind: 'train' as const }] : []),
  ], [meals, kcal, training, cost, trainLabel])
  return (
    <div className={`dr ${className ?? ''}`} role="img" aria-label={label} dir="ltr">
      <Stage viewAngle={0} elevation={27} focus={FOCUS} orbit="horizontal" paused={reduced} reducedMotion={reduced} theme={STAGE}>
        <Body heat={heat} yaw={0} sweep drift />
        <Turn now={now} dir={dir} labels={labels} els={els}>
          <Block from={0} to={DAY - 0.01} inner={R - 0.022} outer={R + 0.022} height={0.006} color={TRACK} dir={dir} delay={0} />
          {Array.from({ length: 24 }, (_, h) => <Block key={h} from={h * 60 - 1.5} to={h * 60 + 1.5} inner={R + 0.1} outer={R + (h % 6 ? 0.125 : 0.165)} height={0.004} color={h % 6 ? TRACK : '#8f8d87'} dir={dir} delay={0} />)}
          <Block from={w.open} to={w.close} inner={R - 0.06} outer={R + 0.06} height={0.016} color="#77787a" dir={dir} delay={0.15} round />
          {meals.map((m, i) => <Block key={i} from={m.at - 14} to={m.at + 22} inner={R - 0.06} outer={R + 0.06} height={Math.max(0.03, m.share * kcal * TALL)} color={BONE} dir={dir} delay={0.35 + i * 0.12} glow={0.04} />)}
          {training && <Block from={training.at} to={training.at + Math.max(25, training.minutes)} inner={R - 0.075} outer={R + 0.075} height={Math.max(0.05, cost * TALL)} color={EMBER} dir={dir} delay={0.7} glow={0.35} />}
        </Turn>
        <mesh position={[0, 0.02, R + 0.24]} rotation={[-Math.PI / 2, 0, Math.PI]} renderOrder={3}>
          <circleGeometry args={[0.055, 3, -Math.PI / 6 + Math.PI / 3 * 2]} />
          <meshBasicMaterial color={BONE} />
        </mesh>
      </Stage>
      <div className="dr-labels" aria-hidden="true">
        {labels.map((l) => <span key={l.key} className={`dr-l is-${l.kind}`} ref={(el) => { if (el) els.current.set(l.key, el); else els.current.delete(l.key) }}>{l.text}</span>)}
      </div>
    </div>
  )
}
