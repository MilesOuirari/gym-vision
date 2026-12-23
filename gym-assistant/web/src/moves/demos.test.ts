/** The checks every movement has to pass; the same as for the machines (src/machines/demos.test.ts). */
import { describe, expect, it } from 'vitest'
import { JOINTS, type JointName } from '../contracts/body'
import { BODY, type MachineDemo, type Measure, measure } from '../machines/demo'
import { BONE_COUNT, solveSkin } from '../three/skeleton'
import { distance, type V3 } from '../three/vec'
import { MOVES } from './list'

const files = import.meta.glob<{ demo: MachineDemo }>('./demos/*.tsx', { eager: true })
const all = Object.entries(files).map(([path, m]) => [path.replace(/^.*\/|\.tsx$/g, ''), m.demo] as const)
const own = MOVES.filter((x) => !x.demo).map((x) => x.id)
/** What a healthy, trained joint can do, degrees. */
const LIMITS: readonly [Measure, number, number][] = [
  ['elbow', -1, 152], ['knee', -1, 158], ['hip', -32, 150], ['hip_out', -35, 66], ['ankle', -46, 70], ['spine', -42, 66], ['twist', -58, 58], ['wrist', -92, 82],
]

describe.each(all)('%s', (id, d) => {
  const seconds = d.animation.durationMs / 1000
  const m = MOVES.find((x) => x.id === id)
  it('is a movement of the list and shows it as what it is', () => {
    expect(m, 'in list.ts').toBeDefined()
    expect(d.id).toBe(id)
    if (m?.hold) expect(d.cycle, 'a hold is shown held: cycle, with only breathing').toBeGreaterThanOrEqual(4)
    else if (m && !m.timed) expect(d.cycle, 'a repetition has a tempo, not a cycle').toBeUndefined()
    if (m?.sides) expect(d.works, 'one-sided: say which side works').toBeDefined()
    // the muscles that light up are the ones the list names
    const lit = Object.entries(d.muscles).filter(([, v]) => (v ?? 0) >= 0.6).map(([x]) => x)
    expect(lit.length).toBeGreaterThan(0)
    expect(lit).toContain(m?.main[0])
  })
  it('reaches everything it holds or stands on', () => {
    const worst = new Map<string, number>()
    for (let i = 0; i < 60; i++) for (const x of d.solve(i / 60).misses) worst.set(x.limb, Math.max(worst.get(x.limb) ?? 0, x.cm))
    expect([...worst].filter(([, cm]) => cm > 1.2), 'limbs that cannot reach (cm)').toEqual([])
  })
  it('moves the right joints through the right range', () => {
    expect(d.expect.length).toBeGreaterThan(0)
    for (const e of d.expect) {
      const a = measure(d.solve(0), e.joint, e.side), b = measure(d.solve(d.peakT), e.joint, e.side)
      const what = `${e.side ?? 'left'} ${e.joint}`
      expect(a, `${what} at the start`).toBeGreaterThanOrEqual(e.start[0])
      expect(a, `${what} at the start`).toBeLessThanOrEqual(e.start[1])
      expect(b, `${what} at the turning point`).toBeGreaterThanOrEqual(e.end[0])
      expect(b, `${what} at the turning point`).toBeLessThanOrEqual(e.end[1])
      expect(Math.max(e.start[1] - e.start[0], e.end[1] - e.end[0]), 'an expected range should be at most 45° wide').toBeLessThanOrEqual(45)
    }
  })
  it('keeps a real body, on the floor, without jumps', () => {
    const [lo, hi] = d.bounds
    const STEPS = 120
    const wrong = new Set<string>()
    let before = d.solve(1 - 1 / STEPS).joints as Record<JointName, V3>
    let fastest = 0
    for (let i = 0; i < STEPS; i++) {
      const s = d.solve(i / STEPS)
      const j = s.joints as Record<JointName, V3>
      for (const n of JOINTS) {
        const p = j[n]
        if (!p.every(Number.isFinite)) wrong.add(`${n} is not a number`)
        if (p[1] < 0.015) wrong.add(`${n} below the floor`)
        fastest = Math.max(fastest, (distance(p, before[n]) * STEPS) / seconds)
        for (let c = 0; c < 3; c++) if (p[c] < lo[c] - 0.03 || p[c] > hi[c] + 0.03) wrong.add(`${n} outside bounds along ${'xyz'[c]}`)
      }
      for (const side of ['left', 'right'] as const) {
        if (Math.abs(distance(j[`${side}_shoulder`], j[`${side}_elbow`]) - BODY.upperArm) > 5e-4) wrong.add(`${side} upper arm changes length`)
        if (Math.abs(distance(j[`${side}_hip`], j[`${side}_knee`]) - BODY.thigh) > 5e-4) wrong.add(`${side} thigh changes length`)
        for (const [what, least, most] of LIMITS) { const v = measure(s, what, side); if (v < least || v > most) wrong.add(`${side} ${what} outside ${least}…${most}°`) }
      }
      before = j
    }
    expect([...wrong].slice(0, 8)).toEqual([])
    const buf = new Float32Array(BONE_COUNT * 16)
    const M = 240
    const grip = (t: number) => { const s = d.solve(t); return solveSkin(s.joints, s.hints, buf) }
    let held = grip(1 - 1 / M), spin = 0
    for (let i = 0; i < M; i++) {
      const now = grip(i / M)
      for (const side of ['left', 'right'] as const) for (const v of ['normal', 'fingers'] as const) spin = Math.max(spin, (distance(now[side][v], held[side][v]) * 57.3 * M) / seconds)
      held = now
    }
    expect(spin, 'fastest turn of a hand, degrees per second').toBeLessThan(1500)
    expect(fastest, 'fastest joint, m/s').toBeLessThan(d.cycle ? 9 : 5)
  })
})

it('no file without a movement', () => { expect(all.map(([id]) => id).filter((id) => !own.includes(id))).toEqual([]) })
