import { describe, expect, it } from 'vitest'
import type { Profile } from '../contracts/nutrition'
import { FOODS } from '../nutrition'
import { NUTRIENTS } from '../nutrition/nutrients'
import { advise } from './advise'
import { MICROS, REFERENCE, richIn, rows, SUPPLEMENTS, tooMuch, totalsOf } from './micros'
import { validDiet } from './store'
import { dietWords, TABLES } from './words'
import { en } from './words/en'

const P: Profile = { sex: 'female', age: 30, heightCm: 168, weightKg: 72, activity: 'moderate', trainingDays: 3, goal: 'lose_fat', pace: 'normal', diet: 'none', avoid: [], mealsPerDay: 4 }
const LANGS = ['en', 'de', 'fr', 'ar'] as const

describe('the numbers behind the vitamins', () => {
  it('has a need for everything it counts, in four languages, with a source', () => {
    for (const n of NUTRIENTS) { const r = REFERENCE[n]; expect(r.male, n).toBeGreaterThan(0); expect(r.female).toBeGreaterThan(0); for (const l of LANGS) expect(r.does[l].length).toBeGreaterThan(10); expect(r.sources.length).toBeGreaterThan(0); if (r.upper !== null && r.upperFrom === 'all') expect(r.upper).toBeGreaterThan(r.male) }
  })
  it('only knows foods that exist, and no value is impossible', () => {
    const ids = new Set(FOODS.map((f) => f.id))
    for (const [id, m] of Object.entries(MICROS)) { expect(ids.has(id), id).toBe(true); for (const v of Object.values(m.per100g)) { expect(v).toBeGreaterThanOrEqual(0); expect(v).toBeLessThan(20000) } }
  })
  it('counts what is known and says when a value is not', () => {
    const t = totalsOf([{ foodId: 'orange', grams: 200 }])
    expect(t.vit_c.sum).toBeGreaterThan(60); expect(t.vit_c.known).toBeCloseTo(1, 5); expect(t.sugars.sum).toBe(0)
    const r = rows(totalsOf([{ foodId: 'bacon', grams: 50 }]), P)
    expect(r.find((x) => x.id === 'vit_c')!.state).toBe('unknown')
  })
  it('knows good sources and leaves out what is not eaten', () => {
    const ids = (d: Profile['diet']) => richIn('omega3', d, []).map((x) => x.id)
    expect(ids('none').some((x) => ['salmon', 'herring_pickled', 'mackerel', 'sardines_canned', 'sardines_grilled'].includes(x))).toBe(true)
    for (const x of richIn('calcium', 'vegan', [], 6)) expect(FOODS.find((f) => f.id === x.id)!.tags).not.toContain('dairy')
  })
  it('warns above the safe limit, but not for carrots', () => {
    expect(tooMuch([], [{ id: 'zinc', amount: 50 }]).map((x) => x.id)).toEqual(['zinc'])
    expect(tooMuch([], [{ id: 'magnesium', amount: 250 }])).toEqual([])
    expect(tooMuch([{ foodId: 'almonds', grams: 100 }], [{ id: 'magnesium', amount: 250 }])).toEqual([])
    expect(tooMuch([], [{ id: 'vitamin_d', amount: 150 }])[0].upper).toBe(100)
  })
})

describe('supplements', () => {
  it('are complete in four languages, and what to avoid has no dose', () => {
    expect(new Set(SUPPLEMENTS.map((s) => s.id)).size).toBe(SUPPLEMENTS.length)
    for (const s of SUPPLEMENTS) for (const l of LANGS) { expect(s.name[l].length).toBeGreaterThan(1); expect(s.what[l].length).toBeGreaterThan(20); expect(s.care[l].length).toBeGreaterThan(20); expect(s.dose[l].length > 0, `${s.id} ${l}`).toBe(s.grade !== 'avoid') }
  })
  it('are advised for a reason, and exist', () => {
    const list = rows(totalsOf([{ foodId: 'rice_white', grams: 500 }]), P)
    const a = advise({ profile: { ...P, diet: 'vegan' }, rows: list, strength: true, long: true, month: 0 })
    expect(a.map((x) => x.id).slice(0, 3)).toEqual(['vitamin_b12', 'vitamin_d', 'creatine'])
    for (const x of a) expect(SUPPLEMENTS.some((s) => s.id === x.id && s.grade !== 'avoid'), x.id).toBe(true)
    expect(advise({ profile: P, rows: rows(totalsOf([]), P), strength: false, long: false, month: 6 })).toEqual([])
  })
})

describe('texts and storage', () => {
  it('has every text with the same places to fill in', () => {
    const holes = (s: string) => (s.match(/\{\w+\}/g) ?? []).sort().join()
    for (const l of LANGS) for (const k of Object.keys(en) as (keyof typeof en)[]) expect(holes(TABLES[l][k]), `${l} ${k}`).toBe(holes(en[k]))
    expect(dietWords('en')('step', { a: 1, b: 4 })).toBe('Step 1 of 4')
  })
  it('survives damaged data', () => {
    expect(validDiet(null)).toBeNull(); expect(validDiet({ v: 1 })).toBeNull()
    expect(validDiet({ v: 1, startedAt: 5, style: 'x', pattern: 'omad', open: 1e9, shift: -9999, health: ['x', 'heart'] })).toMatchObject({ style: 'balanced', pattern: 'none', open: 960, shift: -400, health: ['heart'] })
  })
})
