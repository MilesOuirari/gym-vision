import { describe, expect, it } from 'vitest'
import { FOODS, addEntry, dayTotals, remaining, targets } from './index'
import { BASE } from './testing'
import type { LogEntry } from './types'

const food = (id: string) => {
  const f = FOODS.find((x) => x.id === id)
  if (!f) throw new Error('no food ' + id)
  return f
}

describe('food log', () => {
  it('adds an entry without changing the old list', () => {
    const empty: LogEntry[] = []
    const one = addEntry(empty, food('chicken_breast'), 150, { meal: 'lunch', time: '2026-12-20T12:30' })
    expect(empty).toEqual([])
    expect(one).toHaveLength(1)
    expect(one[0]).toEqual({ foodId: 'chicken_breast', name: 'Chicken breast, roasted', grams: 150, kcal: 248, protein: 46.5, carbs: 0, fat: 5.4, fibre: 0, meal: 'lunch', time: '2026-12-20T12:30' })
    const two = addEntry(one, food('rice_white'), 200)
    expect(one).toHaveLength(1)
    expect(two).toHaveLength(2)
    expect(two[1].meal).toBeUndefined()
  })

  it('does not log an impossible amount', () => {
    const log = addEntry([], food('banana'), 120)
    for (const grams of [0, -50, Number.NaN, Number.POSITIVE_INFINITY, 50000, '100' as unknown as number]) expect(addEntry(log, food('banana'), grams)).toBe(log)
  })

  it('adds up a day', () => {
    let log: LogEntry[] = []
    log = addEntry(log, food('chicken_breast'), 150)
    log = addEntry(log, food('rice_white'), 200)
    log = addEntry(log, food('olive_oil'), 10)
    // 248 + 260 + 88 kcal; protein 46.5 + 5.4 + 0
    expect(dayTotals(log)).toEqual({ kcal: 596, protein: 51.9, carbs: 55.6, fat: 16, fibre: 0.8 })
    expect(dayTotals([])).toEqual({ kcal: 0, protein: 0, carbs: 0, fat: 0, fibre: 0 })
  })

  it('says what is left of the targets, and what is already over', () => {
    const t = targets(BASE)
    if (!t.ok) throw new Error('targets failed')
    const nothing = remaining(t.value, dayTotals([]))
    expect(nothing).toMatchObject({ kcal: 2760, protein: 128, carbs: 389, fat: 77, fibre: 39 })
    expect(Object.values(nothing.over).some(Boolean)).toBe(false)

    let log: LogEntry[] = []
    log = addEntry(log, food('olive_oil'), 100) // 884 kcal, 100 g fat
    const left = remaining(t.value, dayTotals(log))
    expect(left.kcal).toBe(2760 - 884)
    expect(left.fat).toBe(-23)
    expect(left.over).toEqual({ kcal: false, protein: false, carbs: false, fat: true, fibre: false })
  })
})
