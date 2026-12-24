import { describe, expect, it } from 'vitest'
import type { Profile } from '../contracts/nutrition'
import { gate } from '../diet/programme'
import { mealsOf, windowOf } from '../diet/fasting'
import { macros } from '../diet/link'
import { FOODS } from './foods'
import { planDay, swap } from './plan'
import { STYLE, STYLES } from './styles'

const P: Profile = { sex: 'male', age: 32, heightCm: 178, weightKg: 85, activity: 'moderate', trainingDays: 4, goal: 'lose_fat', pace: 'normal', diet: 'none', avoid: [], mealsPerDay: 4 }
const byId = new Map(FOODS.map((f) => [f.id, f]))
const make = (p: Profile, style: (typeof STYLES)[number], kcal: number, protein: number, pattern: Parameters<typeof mealsOf>[0], seed: number) =>
  planDay(p, { calories: kcal, ...macros(kcal, protein, style), floorKcal: Math.min(kcal, 1500) }, FOODS, { style: STYLE[style], split: mealsOf(pattern, windowOf(pattern, 720, { fajr: 330, maghrib: 1110 }), p.mealsPerDay, false), seed, region: 'any', tries: 4 })

describe('plans for every way of eating', () => {
  for (const diet of ['none', 'halal', 'pescatarian', 'vegetarian', 'vegan'] as const) for (const style of gate({ ...P, diet }, []).styles) {
    it(`${style}, ${diet}: on target, inside its rules`, () => {
      let on = 0, n = 0
      for (const [kcal, protein] of [[1600, 120], [2200, 160], [2900, 170]]) for (const pattern of ['none', 'h16', 'h18'] as const) for (const seed of [1, 2]) {
        const r = make({ ...P, diet }, style, kcal, protein, pattern, seed)
        expect(r.ok, JSON.stringify(r)).toBe(true)
        if (!r.ok) continue
        n++; if (r.value.withinTolerance) on++
        for (const m of r.value.meals) { expect(m.items.length).toBeGreaterThan(0); for (const i of m.items) { const f = byId.get(i.foodId)!; expect(STYLE[style].allow(f), `${style} ${f.id}`).toBe(true); if (diet === 'vegan') expect(f.tags).not.toContain('dairy') } }
        if (STYLE[style].carbMax) expect(r.value.totals.carbs, `${style} ${diet} ${kcal} ${pattern}`).toBeLessThanOrEqual(STYLE[style].carbMax! * 1.12)
      }
      expect(on / n, `${on} of ${n}`).toBeGreaterThan(0.9)
    })
  }
  it('keeps the style when something is swapped', () => {
    const r = make(P, 'keto', 2200, 160, 'h16', 3)
    if (!r.ok) throw new Error('no plan')
    let p = r.value
    for (let i = 0; i < 8; i++) p = swap(p, i % 3, 0, FOODS)
    for (const m of p.meals) for (const i of m.items) expect(STYLE.keto.allow(byId.get(i.foodId)!)).toBe(true)
  })
})
