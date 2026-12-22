/**
 * Every machine demonstration must show the right movement. For one: npx vitest run src/machines/demos.test.ts -t "leg_press_45"
 */
import { describe, expect, it } from 'vitest'
import equipment from '../data/equipment.json'
import { JOINTS, type JointName } from '../contracts/body'
import { distance, type V3 } from '../three/vec'
import { BONE_COUNT, solveSkin } from '../three/skeleton'
import { BODY, type MachineDemo, type Measure, measure } from './demo'

const files = import.meta.glob<{ demos: readonly MachineDemo[] }>('./demos/*.tsx', { eager: true })
const all = Object.entries(files).map(([path, m]) => ({ id: path.replace(/^.*\/|\.tsx$/g, ''), demos: m.demos }))
interface Item { id: string; primaryMuscles?: readonly string[]; secondaryMuscles?: readonly string[] }
const items = ((equipment as unknown as { equipment?: Item[] }).equipment ?? (equipment as unknown as Item[])) as Item[]
const catalogue = new Map(items.map((e) => [e.id, e]))
const N = 60
/** What a healthy joint can do, degrees; no demonstration may show more. */
const LIMITS: readonly [Measure, number, number][] = [
  ['elbow', -1, 152], ['knee', -1, 155], ['hip', -32, 142], ['hip_out', -35, 64], ['ankle', -46, 68], ['spine', -42, 66], ['twist', -58, 58], ['wrist', -82, 82],
]

describe.each(all)('$id', ({ id, demos }) => {
  it('belongs to a piece of equipment and has demos with their own ids', () => {
    expect(catalogue.has(id)).toBe(true)
    expect(demos.length).toBeGreaterThan(0)
    expect(new Set(demos.map((d) => d.id)).size).toBe(demos.length)
  })
  it.each(demos.map((d) => [d.id, d] as const))('%s: hands and feet are on the machine all the way', (_, d) => {
    const worst = new Map<string, number>()
    for (let i = 0; i < N; i++) for (const m of d.solve(i / N).misses) worst.set(m.limb, Math.max(worst.get(m.limb) ?? 0, m.cm))
    expect([...worst].filter(([, cm]) => cm > 1.2), 'limbs that cannot reach (cm)').toEqual([])
  })
  it.each(demos.map((d) => [d.id, d] as const))('%s: the right joints move, through the right range', (_, d) => {
    expect(d.expect.length).toBeGreaterThan(0)
    for (const e of d.expect) {
      const a = measure(d.solve(0), e.joint, e.side)
      const b = measure(d.solve(d.peakT), e.joint, e.side)
      const what = `${e.side ?? 'left'} ${e.joint}`
      expect(a, `${what} at the start`).toBeGreaterThanOrEqual(e.start[0])
      expect(a, `${what} at the start`).toBeLessThanOrEqual(e.start[1])
      expect(b, `${what} at the turning point`).toBeGreaterThanOrEqual(e.end[0])
      expect(b, `${what} at the turning point`).toBeLessThanOrEqual(e.end[1])
      expect(Math.max(e.start[1] - e.start[0], e.end[1] - e.end[0]), 'an expected range should be at most 45° wide').toBeLessThanOrEqual(45)
    }
  })
  it.each(demos.map((d) => [d.id, d] as const))('%s: the body stays a body', (_, d) => {
    const [lo, hi] = d.bounds
    const STEPS = 120
    const wrong = new Set<string>()
    let before = d.solve(1 - 1 / STEPS).joints
    const seconds = d.animation.durationMs / 1000
    let fastest = 0
    for (let i = 0; i < STEPS; i++) {
      const s = d.solve(i / STEPS)
      const j = s.joints as Record<JointName, V3>
      for (const n of JOINTS) {
        const p = j[n]
        if (!p.every(Number.isFinite)) wrong.add(`${n} is not a number`)
        if (p[1] < 0.015) wrong.add(`${n} below the floor`)
        fastest = Math.max(fastest, (distance(p, before[n] as V3) * STEPS) / seconds)
        for (let c = 0; c < 3; c++) if (p[c] < lo[c] - 0.03 || p[c] > hi[c] + 0.03) wrong.add(`${n} outside bounds along ${'xyz'[c]}`)
      }
      for (const side of ['left', 'right'] as const) {
        if (Math.abs(distance(j[`${side}_shoulder`], j[`${side}_elbow`]) - BODY.upperArm) > 5e-4) wrong.add(`${side} upper arm changes length`)
        if (Math.abs(distance(j[`${side}_hip`], j[`${side}_knee`]) - BODY.thigh) > 5e-4) wrong.add(`${side} thigh changes length`)
        for (const [m, lo, hi] of LIMITS) {
          const v = measure(s, m, side)
          if (v < lo || v > hi) wrong.add(`${side} ${m} outside ${lo}…${hi}°`)
        }
      }
      before = j
    }
    expect([...wrong].slice(0, 8)).toEqual([])
    // a jump (also across the loop) shows up as an impossible speed
    // nor may a hand spin round on its handle: fast punches turn at up to about 900°/s
    const buf = new Float32Array(BONE_COUNT * 16)
    const M = 240
    const grip = (t: number) => { const s = d.solve(t); return solveSkin(s.joints, s.hints, buf) }
    let held = grip(1 - 1 / M)
    let spin = 0
    for (let i = 0; i < M; i++) {
      const now = grip(i / M)
      for (const side of ['left', 'right'] as const) for (const v of ['normal', 'fingers'] as const) spin = Math.max(spin, (distance(now[side][v], held[side][v]) * 57.3 * M) / seconds)
      held = now
    }
    expect(spin, 'fastest turn of a hand, degrees per second').toBeLessThan(1500)
    expect(fastest, 'fastest joint, m/s').toBeLessThan(d.cycle ? 9 : 4.5)
  })
  it.each(demos.map((d) => [d.id, d] as const))('%s: lights the muscles the equipment is for, and is named', (_, d) => {
    const mine = Object.entries(d.muscles).filter(([, v]) => (v ?? 0) >= 0.7).map(([m]) => m)
    expect(mine.length, 'at least one main mover (≥ 0.7)').toBeGreaterThan(0)
    const listed = [...(catalogue.get(id)?.primaryMuscles ?? []), ...(demos[0] === d ? [] : catalogue.get(id)?.secondaryMuscles ?? [])]
    if (listed.length) expect(mine.some((m) => listed.includes(m)), `one of ${mine.join(', ')} among ${listed.join(', ')}`).toBe(true)
    for (const l of ['en', 'de', 'fr', 'ar'] as const) expect((d.name[l] ?? '').length, `name in ${l}`).toBeGreaterThan(2)
  })
})

it('every piece of equipment has a demonstration', () => {
  const have = new Set(all.map((a) => a.id))
  expect(items.map((e) => e.id).filter((id) => !have.has(id))).toEqual([])
})
