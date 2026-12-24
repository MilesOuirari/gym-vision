import { beforeEach, describe, expect, it, vi } from 'vitest'
import { diet, weights } from '../diet/store'
import { own } from './week'
import { EMPTY, load, save } from '../screens/fuel/store'
import { foodProfile } from './orders'
import { change, people } from './person'
import { type Entry, log } from './log'
import { eat, foodOf, type TodaysFood } from './plate'
import { type Given, SHORT, solve, solveDay, usualStart } from './solve'
import { todayNow } from './use'

vi.hoisted(() => {
  const kept = new Map<string, string>()
  Object.assign(globalThis, { localStorage: { getItem: (k: string) => kept.get(k) ?? null, setItem: (k: string, v: string) => { kept.set(k, v) }, removeItem: (k: string) => { kept.delete(k) }, clear: () => kept.clear() } })
})
const h = (x: number, m = 0): number => x * 60 + m
const food = (eaten: number[] = [], used = true): TodaysFood => ({ used, low: false, plates: [h(7, 30), h(12, 30), h(16, 30), h(19, 45)].map((at, index) => ({ at, index, eaten: eaten.includes(index), meal: { slot: 'lunch', items: [], totals: {} as never, targetKcal: 0 } })) })
const day = (minute: number, more: Partial<Given> = {}): Given => ({ minute, trainAt: h(18), trains: true, trained: false, lasts: 45, food: food(), weigh: false, skipped: [], ...more })
const next = (minute: number, more: Partial<Given> = {}): string => { const n = solveDay(day(minute, more)).next; return `${n.id}${n.short ? `:${n.short}` : ''} ${n.why}` }

describe('the one next step', () => {
  it('through a training day', () => {
    expect(next(h(7), { weigh: true })).toBe('weigh weigh')
    expect(next(h(7, 20))).toBe('meal0 meal_time')
    expect(next(h(10), { food: food([0]) })).toBe('train any_time')
    expect(next(h(12, 40), { food: food([0]) })).toBe('meal1 meal_time')
    expect(next(h(16, 20), { food: food([0, 1]) })).toBe('meal2 before_training')
    expect(next(h(17, 40), { food: food([0, 1]) })).toBe('train now_time')
    expect(next(h(19), { trains: false, trained: true, food: food([0, 1, 2]) })).toBe('meal3 after_training')
    expect(next(h(20, 30), { trains: false, trained: true, food: food([0, 1, 2, 3]) })).toBe('sleep grow')
    expect(next(h(23, 30))).toBe('sleep night')
  })
  it('a late evening gets the short version, the night none', () => {
    expect(next(h(21, 20), { food: food([0, 1, 2, 3]) })).toBe(`train:${SHORT} late`)
    expect(next(h(22, 20), { food: food([0, 1, 2, 3]) })).toBe('sleep night')
  })
  it('"not now" brings the next one', () => {
    expect(next(h(12, 40), { skipped: ['meal1'] })).toBe('train any_time')
    expect(next(h(10), { skipped: ['train'] })).toBe('meal1 meal_soon')
  })
  it('leaves people alone who do not log their food', () => {
    expect(next(h(12, 40), { food: food([], false) })).toBe('train any_time')
    expect(next(h(12, 40), { food: food([], false), trains: false })).toBe('rest rest')
    expect(next(h(12, 40), { food: null, trains: false })).toBe('rest rest')
  })
  it('there is always exactly one, whatever the hour', () => {
    for (let m = 0; m < 1440; m += 5) for (const trains of [true, false]) for (const trained of [false, true]) for (const f of [null, food(), food([0, 1, 2, 3])]) for (const weigh of [true, false]) {
      const s = solveDay(day(m, { trains: trains && !trained, trained, food: f, weigh }))
      expect(s.steps.filter((x) => x.state === 'now').length).toBeLessThanOrEqual(1)
      expect(s.steps.map((x) => x.id)).toContain(s.next.id)
      expect(s.next.state).not.toBe('missed')
    }
  })
  it('learns when somebody trains', () => {
    const now = new Date(2026, 5, 20, 12).getTime()
    const e = (d: number, hour: number): Entry => ({ at: new Date(2026, 5, d, hour, 45).getTime(), kind: 'gym', focus: 'full', minutes: 45, kcal: 1, items: [] })
    expect(usualStart(null, [e(19, 7), e(17, 7), e(15, 19)], undefined, now)).toBe(h(7))
    expect(usualStart(null, [e(19, 7)], h(12), now)).toBe(h(12)); expect(usualStart(h(6), [e(19, 7)], h(12), now)).toBe(h(6)); expect(usualStart(null, [], undefined, now)).toBe(h(18))
  })
})

describe('with the food tab', () => {
  beforeEach(() => { localStorage.clear(); people.set(null); own.set(null); log.set([]); diet.set(null); weights.set([]); save(EMPTY); change({ asked: true, days: [1, 2, 3, 4, 5, 6, 7] }) })
  it('needs the food questions first, then plans, and what is eaten is logged there', () => {
    expect(foodOf(todayNow())).toBeNull()
    foodProfile({ mealsPerDay: 4 })
    const f = foodOf(todayNow())!
    expect(f.plates).toHaveLength(4); expect(load().plan).not.toBeNull()
    expect(f.plates.map((p) => p.at)).toEqual([...f.plates.map((p) => p.at)].sort((a, b) => a - b))
    eat(f.plates[0].index)
    expect(foodOf(todayNow())!.plates[0].eaten).toBe(true)
    expect(Object.values(load().logs)[0].entries.length).toBeGreaterThan(0)
    eat(f.plates[0].index); expect(Object.values(load().logs)[0].done).toHaveLength(1)
  })
  it.each([3, 4, 5] as const)('every one of %s meals has its own time', (n) => {
    foodProfile({ mealsPerDay: n })
    const at = foodOf(todayNow())!.plates.map((p) => p.at)
    expect(new Set(at).size).toBe(n)
  })
  it('gives a next step from the stores alone', () => { expect(solve(todayNow(), foodOf(todayNow()), []).steps.length).toBeGreaterThan(1) })
})
