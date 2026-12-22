import { describe, expect, it } from 'vitest'
import type { MealEstimate } from '../../contracts/bridge'
import { FOODS } from '../../nutrition'
import { cover, entriesOf, moved, plateIn, range, setGrams, stepGrams, suggestions, toggle, totals } from './photo'

const food = (id: string) => FOODS.find((f) => f.id === id)!
const est: MealEstimate = { type: 'meal', known: true, grams: 400, kcal: 600, protein: 30, carbs: 70, fat: 20, matches: [{ id: 'salmon', confidence: 0.4 }, { id: 'nope', confidence: 0.2 }, { id: 'rice_white', confidence: 0.1 }], ms: 100 }
const sum = (p: { grams: number }[]) => p.reduce((s, x) => s + x.grams, 0)

describe('naming what is on the plate', () => {
  it('keeps the weight of the plate while foods are added and taken off', () => {
    let p = toggle([], food('salmon'), 400)
    expect(p.map((x) => x.grams)).toEqual([400])
    p = toggle(p, food('rice_white'), 400)
    p = toggle(p, food('broccoli'), 400)
    expect(p).toHaveLength(3)
    expect(sum(p)).toBeCloseTo(400)
    p = toggle(setGrams(p, 'salmon', 200), food('broccoli'), 400)
    expect(p.map((x) => x.food.id)).toEqual(['salmon', 'rice_white'])
    expect(sum(p)).toBeGreaterThan(400)
    expect(toggle(toggle([], food('salmon'), 400), food('salmon'), 400)).toEqual([])
  })

  it('uses the picture until a food is named, then the food list', () => {
    expect(totals(est, [])).toMatchObject({ kcal: 600, grams: 400 })
    const named = totals(est, [{ food: food('chicken_breast'), grams: 200 }])
    expect(named.kcal).toBeCloseTo(330)
    expect(named.grams).toBe(200)
  })

  it('steps on round numbers', () => {
    expect([stepGrams(133, 1), stepGrams(133, -1), stepGrams(100, -1), stepGrams(95, 1), stepGrams(5, -1), stepGrams(140, 1), stepGrams(140, -1)]).toEqual([140, 130, 95, 100, 5, 150, 130])
  })

  it('writes log lines the store accepts', () => {
    const one = entriesOf(est, [], 'Meal from a photo', 'lunch', 't')
    expect(one).toHaveLength(1)
    expect(one[0]).toMatchObject({ foodId: 'photo', name: 'Meal from a photo', grams: 400, kcal: 600, meal: 'lunch' })
    const two = entriesOf(est, toggle(toggle([], food('salmon'), 400), food('rice_white'), 400), 'x', 'dinner', 't')
    expect(two.map((e) => e.foodId)).toEqual(['salmon', 'rice_white'])
    expect(two.every((e) => Number.isFinite(e.kcal) && e.grams === 200)).toBe(true)
  })

  it('offers known foods only, the chosen ones first', () => {
    expect(suggestions(est.matches, FOODS, []).map((f) => f.id)).toEqual(['salmon', 'rice_white'])
    expect(suggestions(est.matches, FOODS, [{ food: food('apple'), grams: 1 }]).map((f) => f.id)).toEqual(['apple', 'salmon', 'rice_white'])
  })

  it('shows a span around the number', () => {
    const [a, b] = range(600)
    expect(a).toBeLessThan(600)
    expect(b).toBeGreaterThan(600)
    expect(range(0)).toEqual([0, 0])
  })
})

describe('the picture under the guide', () => {
  const g = { x: 40, y: 100, size: 320 }
  it('fills the page and finds the plate in it', () => {
    const p = cover(900, 1200, 400, 800)
    expect(p.w).toBe(600)
    expect(p.x).toBe(-100)
    expect(plateIn(p, g)).toEqual({ x: 140 / 600, y: 100 / 600, size: 320 / 600 })
  })

  it('zooms about the fingers and stays within reason', () => {
    const p = cover(900, 1200, 400, 800)
    const q = moved(p, 2, 200, 260, 0, 0, g)
    expect((200 - q.x) / q.w).toBeCloseTo((200 - p.x) / p.w)
    expect((260 - q.y) / q.w).toBeCloseTo((260 - p.y) / p.w)
    expect(moved(p, 0.001, 0, 0, 0, 0, g).w).toBeCloseTo(256)
    expect(moved(p, 1, 0, 0, 5, -7, g)).toEqual({ x: p.x + 5, y: p.y - 7, w: p.w })
  })
})
