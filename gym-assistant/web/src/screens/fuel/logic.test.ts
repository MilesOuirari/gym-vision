import { describe, expect, it } from 'vitest'
import { addEntry, FOODS } from '../../nutrition'
import { bmiPosition, dateKey, dec, foodName, gramMax, gramStep, int, normalize, ratio, searchFoods, slotForHour } from './logic'
import { EMPTY, KEY, load, parseStored, save, serialize } from './store'
import { ALL_TABLES, currentLang, makeT } from './strings'
import type { Stored } from './store'

const profile = { sex: 'male', age: 30, heightCm: 180, weightKg: 80, activity: 'moderate', trainingDays: 4, goal: 'maintain', pace: 'normal', diet: 'none', avoid: [], mealsPerDay: 4 } as const

describe('search', () => {
  it('finds by English name and ranks prefix matches first', () => {
    const r = searchFoods(FOODS, 'chick', 'en')
    expect(r.length).toBeGreaterThan(2)
    expect(foodName(r[0], 'en').toLowerCase().startsWith('chick')).toBe(true)
  })
  it('matches the current language and falls back to English', () => {
    expect(searchFoods(FOODS, 'hähnchen', 'de').some((f) => f.id === 'chicken_breast')).toBe(true)
    expect(searchFoods(FOODS, 'hahnchen', 'de').some((f) => f.id === 'chicken_breast')).toBe(true)
    expect(searchFoods(FOODS, 'chicken', 'de').some((f) => f.id === 'chicken_breast')).toBe(true)
    expect(searchFoods(FOODS, 'دجاج', 'ar').some((f) => f.id === 'chicken_breast')).toBe(true)
  })
  it('filters by group and returns nothing for nonsense', () => {
    expect(searchFoods(FOODS, '', 'en', 'fruit').every((f) => f.group === 'fruit')).toBe(true)
    expect(searchFoods(FOODS, 'zzzzqq', 'en')).toEqual([])
  })
  it('normalizes accents and ß', () => {
    expect(normalize('Käse Maß')).toBe('kase mass')
  })
})

describe('numbers', () => {
  it('positions BMI on the 15–40 scale and clamps', () => {
    expect(bmiPosition(15)).toBe(0)
    expect(bmiPosition(27.5)).toBeCloseTo(0.5)
    expect(bmiPosition(10)).toBe(0)
    expect(bmiPosition(60)).toBe(1)
  })
  it('ratio never returns NaN or leaves 0..1', () => {
    expect(ratio(50, 100)).toBe(0.5)
    expect(ratio(500, 100)).toBe(1)
    expect(ratio(5, 0)).toBe(0)
    expect(ratio(NaN, 10)).toBe(0)
    expect(ratio(-3, 10)).toBe(0)
  })
  it('formats with western digits', () => {
    expect(int(2450.4)).toBe('2,450')
    expect(int(NaN)).toBe('0')
    expect(dec(1.25)).toBe('1.3')
    expect(dec(2)).toBe('2')
  })
  it('picks a meal by hour and builds a local date key', () => {
    expect(slotForHour(8)).toBe('breakfast')
    expect(slotForHour(13)).toBe('lunch')
    expect(slotForHour(19)).toBe('dinner')
    expect(dateKey(new Date(2026, 0, 5))).toBe('2026-01-05')
  })
  it('gives portion limits in whole steps', () => {
    const f = FOODS[0]
    expect(gramMax(f) % gramStep(f)).toBe(0)
    expect(gramMax(f)).toBeGreaterThanOrEqual(300)
  })
})

describe('storage', () => {
  const mem = () => {
    const m = new Map<string, string>()
    return { getItem: (k: string) => m.get(k) ?? null, setItem: (k: string, v: string) => void m.set(k, v) }
  }
  it('round-trips a state', () => {
    const food = FOODS[0]
    const s: Stored = { ...EMPTY, profile: { ...profile, avoid: [] }, logs: { '2026-01-05': { entries: addEntry([], food, 100), done: [0] } } }
    const st = mem()
    save(s, st)
    const back = load(st)
    expect(back.profile?.age).toBe(30)
    expect(back.logs['2026-01-05'].entries[0].foodId).toBe(food.id)
    expect(back.logs['2026-01-05'].done).toEqual([0])
  })
  it('survives damaged or hostile data', () => {
    expect(parseStored('{not json').profile).toBeNull()
    expect(parseStored(null).profile).toBeNull()
    expect(parseStored(JSON.stringify({ profile: { ...profile, age: 3 } })).profile).toBeNull()
    const bad = parseStored(JSON.stringify({ profile, logs: { '2026-01-05': { entries: [{ foodId: 1 }], done: [] }, nope: {} } }))
    expect(bad.logs).toEqual({})
    expect(parseStored(JSON.stringify({ profile, region: 'mars' })).region).toBe('any')
  })
  it('keeps only the last two weeks of logs', () => {
    const logs: Stored['logs'] = {}
    for (let d = 1; d <= 20; d++) logs[`2026-01-${String(d).padStart(2, '0')}`] = { entries: [], done: [] }
    const out = JSON.parse(serialize({ ...EMPTY, logs })) as Stored
    expect(Object.keys(out.logs)).toHaveLength(14)
    expect(out.logs['2026-01-20']).toBeDefined()
    expect(out.logs['2026-01-01']).toBeUndefined()
  })
  it('does not throw without storage', () => {
    expect(load(undefined).profile).toBeNull()
    expect(KEY).toBe('fuel.v1')
  })
})

describe('strings', () => {
  it('has every key in every language and no leftover placeholders', () => {
    const en = Object.keys(ALL_TABLES.en)
    for (const lang of ['de', 'fr', 'ar'] as const) {
      expect(Object.keys(ALL_TABLES[lang]).sort()).toEqual(en.slice().sort())
      for (const k of en) {
        const own = (ALL_TABLES[lang] as Record<string, string>)[k]
        const ref = (ALL_TABLES.en as Record<string, string>)[k]
        expect(own.length, `${lang}.${k}`).toBeGreaterThan(0)
        expect([...own.matchAll(/\{(\w+)\}/g)].map((m) => m[1]).sort(), `${lang}.${k}`).toEqual([...ref.matchAll(/\{(\w+)\}/g)].map((m) => m[1]).sort())
      }
    }
  })
  it('interpolates and defaults to English', () => {
    expect(makeT('en')('stepOf', { a: 2, b: 4 })).toBe('Step 2 of 4')
    expect(currentLang()).toBe('en')
  })
})
