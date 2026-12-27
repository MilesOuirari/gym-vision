import { describe, expect, it } from 'vitest'
import { after, bestOf, expected, firstTry, type Grain, grainOf, guess, type Known, type Lifter, MORE, mostTries, spare, TEST_REPS, type Try } from './finding'
import { firstLoad, machine, WEIGHTED } from './machines'

const JO: Lifter = { bodyKg: 75, sex: 'male', age: 30, since: 'new', push: null, pull: null, care: false }

/** Always the same row of chance, so that a run can be repeated. */
function dice(seed: number): () => number {
  let s = seed
  return () => { s = (s * 1664525 + 1013904223) % 4294967296; return s / 4294967296 }
}
const bell = (r: () => number): number => { let x = 0; for (let i = 0; i < 12; i++) x += r(); return x - 6 }

/** Does the whole search with somebody whose best is `best` and who says what they had left, `off` repetitions wrong. */
function search(id: string, best: number, p: Lifter, known: Record<string, Known>, off: () => number, grain: Grain = grainOf(id)) {
  const g = guess(machine(id), p, known)
  let load = firstTry(g, p, grain)
  const tries: Try[] = []
  for (;;) {
    const can = Math.max(0, Math.floor(30 * (best / load - 1) + 1e-9))
    const reps = Math.min(TEST_REPS, can)
    const left = reps < TEST_REPS ? 0 : Math.max(0, can - reps + off() * Math.min(1, (can - reps) / 3))
    const more = MORE[left < 0.75 ? 0 : left < 2.5 ? 1 : left < 4.5 ? 2 : left < 7.5 ? 3 : left < 12.5 ? 4 : 5]
    tries.push({ reps, load, more })
    const s = after(tries, mostTries(g), 10, p, grain)
    if (s.do !== 'again') return { load: s.load, tries, sure: s.do === 'found' && s.sure }
    load = s.load
  }
}

describe('the first guess', () => {
  it('stays near the old one for a beginner', () => {
    for (const m of WEIGHTED) expect(firstTry(guess(m, JO), JO, grainOf(m.id)), m.id).toBeLessThanOrEqual(firstLoad(m, 75) * 1.3 + grainOf(m.id).step)
  })
  it('knows that people differ', () => {
    const press = machine('seated_chest_press_machine'), legs = machine('leg_press_horizontal')
    const w: Lifter = { ...JO, sex: 'female' }
    expect(expected(press, w) / expected(press, JO)).toBeCloseTo(0.65)
    expect(expected(legs, w) / expected(legs, JO)).toBeCloseTo(0.8)
    expect(expected(press, { ...JO, since: 'years' })).toBeGreaterThan(expected(press, JO) * 1.4)
    expect(expected(press, { ...JO, push: 40 })).toBeGreaterThan(expected(press, { ...JO, push: 5 }))
    expect(expected(press, { ...JO, age: 70 })).toBeLessThan(expected(press, JO))
    expect(firstTry(guess(press, { ...JO, care: true }), { ...JO, care: true }, grainOf(press.id))).toBeLessThan(firstTry(guess(press, JO), JO, grainOf(press.id)) + 0.01)
  })
  it('learns from machines already found, most from those alike', () => {
    const m = machine('incline_chest_press_machine')
    const strong = { seated_chest_press_machine: { load: 50, reps: 10 } }
    const far = { seated_leg_curl: { load: 50, reps: 10 } }
    const plain = guess(m, JO), near = guess(m, JO, strong), leg = guess(m, JO, far)
    expect(near.best).toBeGreaterThan(plain.best * 1.5)
    expect(near.sure).toBe(true)
    expect(leg.best).toBeGreaterThan(plain.best)
    expect(leg.best).toBeLessThan(near.best)
    expect(leg.sure).toBe(false)
    // numbers without kilograms say nothing about another machine
    expect(guess(m, JO, { seated_chest_press_machine: { load: 50, reps: 10, pins: true } })).toEqual(plain)
  })
})

describe('a test set', () => {
  const g = grainOf('seated_chest_press_machine')
  const t = (load: number, reps: number, more: number): Try => ({ load, reps, more })
  it('goes up, less for who needs care, when it was far too light', () => {
    expect(after([t(40, 6, 15)], 3, 10, JO, g)).toEqual({ do: 'again', load: 57.5, way: 'up' })
    expect(after([t(40, 6, 10)], 3, 10, JO, g)).toEqual({ do: 'again', load: 47.5, way: 'up' })
    expect(after([t(40, 6, 15)], 3, 10, { ...JO, care: true }, g)).toEqual({ do: 'again', load: 50, way: 'up' })
    expect(after([t(5, 6, 10)], 3, 10, JO, { step: 5, least: 5 })).toEqual({ do: 'again', load: 10, way: 'up' })
  })
  it('gives the weight once the answer says something', () => {
    expect(after([t(40, 6, 6)], 3, 10, { ...JO, since: 'some' }, g)).toEqual({ do: 'found', load: 40, sure: true })
    expect(after([t(40, 6, 0)], 3, 10, { ...JO, since: 'some' }, g)).toEqual({ do: 'found', load: 32.5, sure: true })
  })
  it('goes back down when it was far too heavy', () => {
    const s = after([t(40, 2, 0)], 3, 10, JO, g)
    expect(s.do).toBe('again')
    expect(s.load).toBeLessThanOrEqual(32.5)
  })
  it('says so when the lightest is too heavy', () => {
    expect(after([t(20, 3, 0)], 3, 10, JO, { step: 2.5, least: 20 })).toEqual({ do: 'least', load: 20 })
  })
  it('stops after the last one', () => {
    expect(after([t(10, 6, 15), t(15, 6, 15), t(20, 6, 15)], 3, 10, JO, g)).toEqual({ do: 'found', load: 22.5, sure: false })
    expect(after([t(10, 6, 15), t(40, 6, 10)], 2, 10, JO, g)).toEqual({ do: 'found', load: 42.5, sure: false })
  })
})

const SHOW = !!(globalThis as { process?: { env: Record<string, string> } }).process?.env.SHOW
describe('over many people', () => {
  // Their real best differs from what is expected of them (spread 35 %), and they are 1 repetition too careful, give or take 2.
  const run = (known: boolean) => {
    const r = dice(7), rows: { off: number; old: number; tests: number; hardest: number; sure: boolean }[] = []
    for (let i = 0; i < 4000; i++) {
      const m = WEIGHTED[Math.floor(r() * WEIGHTED.length)]
      const p: Lifter = { bodyKg: 50 + r() * 55, sex: r() < 0.5 ? 'male' : 'female', age: 18 + Math.floor(r() * 45), since: (['new', 'some', 'years'] as const)[Math.floor(r() * 3)], push: null, pull: null, care: false }
      // the expectation is low on purpose: people are on average 30 % above it
      const self = Math.log(1.3) + bell(r) * 0.28
      const best = (x: typeof m): number => Math.max(grainOf(x.id).least * 1.5, expected(x, p) * Math.exp(self + bell(r) * 0.2))
      const found: Record<string, Known> = {}
      if (known) for (const x of WEIGHTED.filter((y) => y.job === m.job && y.id !== m.id).slice(0, 2)) found[x.id] = { load: best(x) / (1 + (10 + spare(p)) / 30), reps: 10 }
      const top = best(m)
      const s = search(m.id, top, p, found, () => -1 + bell(r) * 2)
      const ideal = top / (1 + (10 + spare(p)) / 30)
      if (ideal < grainOf(m.id).least * 1.5) continue
      rows.push({ off: s.load / ideal - 1, old: firstLoad(m, p.bodyKg) / ideal - 1, tests: s.tries.length, hardest: Math.max(...s.tries.map((x) => x.load / top)), sure: s.sure })
    }
    const mean = (f: (x: typeof rows[0]) => number): number => rows.reduce((a, x) => a + f(x), 0) / rows.length
    return { n: rows.length, off: mean((x) => Math.abs(x.off)), old: mean((x) => Math.abs(x.old)), close: mean((x) => Number(Math.abs(x.off) <= 0.15)), oldClose: mean((x) => Number(Math.abs(x.old) <= 0.15)), heavy: mean((x) => Number(x.off > 0.15)), light: mean((x) => Number(x.off < -0.15)), tests: mean((x) => x.tests), hardest: mean((x) => Number(x.hardest > 0.9)), over: mean((x) => Number(x.hardest > 1)), sure: mean((x) => Number(x.sure)) }
  }
  const alone = run(false), after3 = run(true)
  if (SHOW) console.log(JSON.stringify({ alone, after3 }, (_k, v) => (typeof v === 'number' ? Math.round(v * 1000) / 1000 : v), 1))
  it('is far closer than the old guess, seldom too heavy', () => {
    expect(alone.off).toBeLessThan(alone.old * 0.3)
    expect(alone.heavy).toBeLessThan(0.05)
    expect(alone.hardest).toBeLessThan(0.05)
  })
  it('needs fewer test sets once something alike is found', () => { expect(after3.tests).toBeLessThan(alone.tests) })
})

it('calculates the best single lift from a set', () => { expect(bestOf(60, 10)).toBeCloseTo(80) })
