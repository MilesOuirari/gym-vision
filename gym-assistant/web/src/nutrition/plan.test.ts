import { describe, expect, it } from 'vitest'
import type { Food, Profile } from '../contracts/nutrition'
import { DIET_EXCLUDES, FOODS, mealPlan, swap, targets, weekPlan } from './index'
import { stepOf } from './foods'
import { BASE, person, profileGrid } from './testing'
import type { DayPlan, PlanItem, Region } from './types'

const byId = new Map(FOODS.map((f) => [f.id, f]))
const DIETS: Profile['diet'][] = ['none', 'vegetarian', 'vegan', 'halal', 'pescatarian']
const REGIONS: Region[] = ['any', 'tunisia', 'germany']

function plan(p: Profile, options?: Parameters<typeof mealPlan>[2]): DayPlan {
  const r = mealPlan(p, FOODS, options)
  if (!r.ok) throw new Error('expected a plan, got ' + JSON.stringify(r.errors))
  return r.value
}
const items = (d: DayPlan): PlanItem[] => d.meals.flatMap((m) => m.items)
const ids = (d: DayPlan): string[] => items(d).map((i) => i.foodId)
const foodOf = (i: PlanItem): Food => {
  const f = byId.get(i.foodId)
  if (!f) throw new Error('unknown food ' + i.foodId)
  return f
}

/** Everything that must hold for any plan, checked from the plan's own numbers. */
function checkPlan(d: DayPlan, p: Profile, tag: string, repeatsAllowed = false): void {
  const t = targets(p)
  if (!t.ok) throw new Error('targets failed')
  // On target: recomputed here from the items, not taken from the plan's own flag.
  const kcal = items(d).reduce((a, i) => a + (foodOf(i).per100g.kcal * i.grams) / 100, 0)
  const protein = items(d).reduce((a, i) => a + (foodOf(i).per100g.protein * i.grams) / 100, 0)
  expect(Math.abs(kcal - t.value.calories) / t.value.calories, `${tag} kcal ${Math.round(kcal)} vs ${t.value.calories}`).toBeLessThanOrEqual(0.05)
  expect(Math.abs(protein - t.value.protein) / t.value.protein, `${tag} protein ${Math.round(protein)} vs ${t.value.protein}`).toBeLessThanOrEqual(0.1)
  expect(d.withinTolerance, tag).toBe(true)
  expect(Math.abs(d.totals.kcal - kcal), tag).toBeLessThanOrEqual(1)
  // Never under the safety floor: resting energy and the absolute floor.
  expect(kcal, `${tag} floor`).toBeGreaterThanOrEqual(t.value.floorKcal)
  expect(kcal, `${tag} resting`).toBeGreaterThanOrEqual(t.value.energy.restingKcal)
  // Diet and avoid list.
  const banned = DIET_EXCLUDES[p.diet]
  for (const i of items(d)) {
    const f = foodOf(i)
    expect(f.tags.some((x) => banned.includes(x)), `${tag}: ${f.id} breaks ${p.diet}`).toBe(false)
    expect(p.avoid.includes(f.id) || f.tags.some((x) => p.avoid.includes(x)), `${tag}: ${f.id} is on the avoid list`).toBe(false)
    // Plans never serve alcohol, sweets or sugary drinks.
    expect(f.tags.includes('alcohol') || f.tags.includes('sweet') || f.group === 'drink', `${tag}: ${f.id}`).toBe(false)
    // Practical amounts.
    expect(i.grams, `${tag}: ${f.id}`).toBeGreaterThan(0)
    const steps = i.grams / stepOf(f)
    expect(Math.abs(steps - Math.round(steps)), `${tag}: ${i.grams} g of ${f.id}`).toBeLessThan(1e-6)
  }
  // Meals.
  expect(d.meals.length, tag).toBe(p.mealsPerDay)
  for (const m of d.meals) {
    expect(m.items.length, `${tag} ${m.slot}`).toBeGreaterThan(0)
    const sum = m.items.reduce((a, i) => a + i.kcal, 0)
    expect(Math.abs(sum - m.totals.kcal), tag).toBeLessThanOrEqual(m.items.length)
  }
  // No food twice in a day (cooking oil aside), and never twice in one meal.
  const solid = ids(d).filter((id) => byId.get(id)?.group !== 'fat')
  if (!repeatsAllowed) expect(new Set(solid).size, `${tag}: a food appears twice`).toBe(solid.length)
  for (const m of d.meals) expect(new Set(m.items.map((i) => i.foodId)).size, `${tag}: twice in one meal`).toBe(m.items.length)
}

/** The reference man, seed 1, Tunisian cuisine. Changes only if the algorithm or the food table changes. */
const PINNED: string[][] = [
  ['160 g tabouna', '30 g turkey_breast_slices', '225 g mango', '15 g walnuts'],
  ['160 g dorade', '250 g french_fries', '250 g pumpkin', '15 g olive_oil', '175 g blueberries'],
  ['150 g kiwi', '375 g yogurt_plain_lowfat'],
  ['340 g couscous_lamb', '125 g pepper_green', '300 g melon', '60 g pita'],
]
const PINNED_KCAL = 2755

describe('mealPlan', () => {
  it('is deterministic for a given profile and seed, and changes with the seed', () => {
    const a = plan(BASE, { seed: 7, region: 'tunisia' })
    const b = plan(BASE, { seed: 7, region: 'tunisia' })
    expect(b).toEqual(a)
    const shuffled = [...FOODS].reverse()
    const c = mealPlan(BASE, shuffled, { seed: 7, region: 'tunisia' })
    expect(c.ok && c.value).toEqual(a) // the order of the table does not matter
    const others = [1, 2, 3, 4, 5].map((seed) => ids(plan(BASE, { seed, region: 'tunisia' })).join(','))
    expect(new Set(others).size).toBeGreaterThanOrEqual(4)
    expect(plan(BASE)).toEqual(plan(BASE, { seed: 1, region: 'any' })) // defaults
  })

  it('pins one plan exactly', () => {
    const d = plan(BASE, { seed: 1, region: 'tunisia' })
    expect(d.meals.map((m) => m.slot)).toEqual(['breakfast', 'lunch', 'snack', 'dinner'])
    expect(d.meals.map((m) => m.items.map((i) => `${i.grams} g ${i.foodId}`))).toEqual(PINNED)
    expect(d.target).toEqual({ kcal: 2760, protein: 128, carbs: 389, fat: 77 })
    expect(d.totals.kcal).toBe(PINNED_KCAL)
  })

  it('orders the meals for 3, 4 and 5 meals a day and gives each its share', () => {
    expect(plan(person({ mealsPerDay: 3 })).meals.map((m) => m.slot)).toEqual(['breakfast', 'lunch', 'dinner'])
    expect(plan(person({ mealsPerDay: 4 })).meals.map((m) => m.slot)).toEqual(['breakfast', 'lunch', 'snack', 'dinner'])
    const five = plan(person({ mealsPerDay: 5 }))
    expect(five.meals.map((m) => m.slot)).toEqual(['breakfast', 'snack', 'lunch', 'snack', 'dinner'])
    expect(five.meals.reduce((a, m) => a + m.targetKcal, 0)).toBeGreaterThan(2750)
    for (const m of five.meals) expect(Math.abs(m.totals.kcal - m.targetKcal) / m.targetKcal).toBeLessThan(0.35)
  })

  it('composes meals sensibly', () => {
    for (let seed = 1; seed <= 25; seed++) {
      const d = plan(BASE, { seed, region: REGIONS[seed % 3] })
      for (const m of d.meals) {
        const roles = m.items.map((i) => i.role)
        if (m.slot === 'breakfast') {
          expect(roles).toContain('breakfast_starch')
          expect(roles).toContain('breakfast_protein')
        } else if (m.slot === 'snack') {
          expect(m.items.length).toBeLessThanOrEqual(3)
        } else {
          // A mixed dish with vegetables, or a protein source with a starch and vegetables.
          const dish = roles.includes('dish')
          expect(dish || (roles.includes('protein') && roles.includes('starch')), `seed ${seed} ${m.slot}: ${roles}`).toBe(true)
          expect(roles, `seed ${seed} ${m.slot}`).toContain('vegetable')
          expect(roles.filter((r) => r === 'dish' || r === 'protein').length).toBe(1)
        }
      }
      // At least one added fat somewhere in the day, and fruit or vegetables at most meals.
      expect(items(d).some((i) => i.group === 'fat' || i.role === 'dish')).toBe(true)
      expect(items(d).filter((i) => i.group === 'fruit' || i.group === 'vegetable').length).toBeGreaterThanOrEqual(3)
    }
  })

  it('reports per-item, per-meal and per-day numbers that agree', () => {
    const d = plan(BASE, { seed: 3 })
    for (const i of items(d)) {
      const f = foodOf(i)
      expect(i.kcal).toBe(Math.round((f.per100g.kcal * i.grams) / 100))
      expect(i.portions).toBeCloseTo(i.grams / f.portion.grams, 1)
      expect(i.portionLabel).toBe(f.portion.label)
      expect(i.name).toEqual(f.name)
    }
    const fromMeals = d.meals.reduce((a, m) => a + m.totals.kcal, 0)
    expect(Math.abs(fromMeals - d.totals.kcal)).toBeLessThanOrEqual(d.meals.length)
    expect(d.deviation.kcal).toBeCloseTo((d.totals.kcal - d.target.kcal) / d.target.kcal, 2)
    expect(d.disclaimer).toMatch(/not medical advice/)
  })

  it('honours the avoid list by id and by tag', () => {
    const avoid = ['gluten', 'nuts', 'chicken_breast', 'dairy']
    for (let seed = 1; seed <= 20; seed++) {
      const p = person({ avoid })
      checkPlan(plan(p, { seed }), p, `avoid seed ${seed}`)
    }
  })

  it('favours the chosen cuisine', () => {
    const count = (region: Region, tag: string) => {
      let n = 0
      for (let seed = 1; seed <= 30; seed++) n += items(plan(BASE, { seed, region })).filter((i) => foodOf(i).tags.includes(tag)).length
      return n
    }
    const tunisianInTunisia = count('tunisia', 'tunisian')
    const tunisianInGermany = count('germany', 'tunisian')
    const germanInGermany = count('germany', 'german')
    const germanInTunisia = count('tunisia', 'german')
    expect(tunisianInTunisia).toBeGreaterThan(3 * tunisianInGermany)
    expect(germanInGermany).toBeGreaterThan(3 * germanInTunisia)
    expect(tunisianInTunisia).toBeGreaterThan(count('any', 'tunisian'))
    expect(germanInGermany).toBeGreaterThan(count('any', 'german'))
  })

  it('halal plans carry a note about buying halal meat', () => {
    expect(plan(person({ diet: 'halal' })).warnings.join(' ')).toMatch(/halal/i)
  })

  it('gives an error result for an impossible profile or when too few foods are left', () => {
    const bad = mealPlan(person({ weightKg: 0 }), FOODS)
    expect(bad.ok).toBe(false)
    const none = mealPlan(BASE, [])
    expect(none.ok).toBe(false)
    const picky = mealPlan(person({ avoid: ['fruit', 'vegetable'] }), FOODS)
    expect(picky.ok).toBe(false)
    if (!picky.ok) {
      expect(picky.errors[0].field).toBe('foods')
      expect(picky.errors[0].message).toMatch(/avoid list/)
    }
  })
})

describe('mealPlan: properties over a grid of profiles', () => {
  // 1152 bodies and goals × 5 diets × 3 meal counts, with seed and cuisine rotating.
  const grid = profileGrid()
  for (const diet of DIETS) {
    it(`always lands in range, never breaks the ${diet} diet, never goes under the floor`, () => {
      let n = 0
      for (const base of grid)
        for (const mealsPerDay of [3, 4, 5] as const) {
          const p = { ...base, diet, mealsPerDay }
          n++
          checkPlan(plan(p, { seed: n, region: REGIONS[n % 3] }), p, `${diet} #${n} ${JSON.stringify(p)}`)
        }
      expect(n).toBe(grid.length * 3)
    }, 120_000)
  }

  it('also holds with body fat given, allergies set and many seeds', () => {
    let n = 0
    for (const sex of ['male', 'female'] as const)
      for (const bodyFatPercent of [10, 25, 40])
        for (const goal of ['lose_fat', 'maintain', 'build_muscle'] as const)
          for (const diet of DIETS)
            for (const avoid of [['gluten'], ['dairy', 'egg'], ['nuts', 'peanut', 'soy'], ['fish', 'tunisian']])
              for (const seed of [11, 12, 13]) {
                const p = person({ sex, bodyFatPercent, goal, diet, avoid, pace: 'fast', mealsPerDay: ((n % 3) + 3) as 3 | 4 | 5 })
                n++
                // With a short food list (say vegan and no soy) a food may come back at another meal.
                checkPlan(plan(p, { seed, region: REGIONS[n % 3] }), p, `extra #${n} ${JSON.stringify(p)}`, true)
              }
    expect(n).toBe(1080)
  }, 120_000)
})

describe('weekPlan', () => {
  it('gives seven days on target, deterministically', () => {
    for (const diet of DIETS) {
      const p = person({ diet, goal: 'lose_fat' })
      const w = weekPlan(p, FOODS, { seed: 5, region: 'germany' })
      expect(w.ok).toBe(true)
      if (!w.ok) return
      expect(w.value.days).toHaveLength(7)
      w.value.days.forEach((d, i) => checkPlan(d, p, `${diet} day ${i + 1}`))
      expect(weekPlan(p, FOODS, { seed: 5, region: 'germany' })).toEqual(w)
      expect(Math.abs(w.value.averages.kcal - w.value.days[0].target.kcal) / w.value.days[0].target.kcal).toBeLessThan(0.03)
    }
  })

  it('has variety across the week', () => {
    for (const diet of DIETS)
      for (const region of REGIONS) {
        const w = weekPlan(person({ diet }), FOODS, { seed: 2, region })
        if (!w.ok) throw new Error('week failed')
        const tag = `${diet} ${region}`
        expect(w.value.distinctFoods, tag).toBeGreaterThanOrEqual(45)
        // No two days are the same, and the main item of lunch and dinner does not repeat on consecutive days.
        expect(new Set(w.value.days.map((d) => ids(d).join(','))).size, tag).toBe(7)
        const mains = w.value.days.map((d) => items(d).filter((i) => i.role === 'protein' || i.role === 'dish').map((i) => i.foodId))
        for (let d = 1; d < 7; d++) expect(mains[d].filter((id) => mains[d - 1].includes(id)), `${tag} day ${d + 1}`).toEqual([])
        expect(new Set(mains.flat()).size, tag).toBeGreaterThanOrEqual(7)
      }
  })

  it('gives an error result for an impossible profile', () => {
    expect(weekPlan(person({ age: 200 }), FOODS).ok).toBe(false)
  })
})

describe('swap', () => {
  it('exchanges one item for a comparable food and keeps the day on target', () => {
    let swaps = 0
    for (const diet of DIETS)
      for (const goal of ['lose_fat', 'maintain', 'build_muscle'] as const)
        for (const seed of [1, 2, 3]) {
          const p = person({ diet, goal, mealsPerDay: ((seed % 3) + 3) as 3 | 4 | 5 })
          const before = plan(p, { seed, region: REGIONS[seed % 3] })
          before.meals.forEach((meal, m) =>
            meal.items.forEach((item, i) => {
              const after = swap(before, m, i, FOODS)
              if (after === before) return // nothing comparable: plan untouched
              swaps++
              const tag = `${diet} ${goal} seed ${seed}: ${item.foodId}`
              const replaced = after.meals[m].items[i]
              expect(replaced.foodId, tag).not.toBe(item.foodId)
              expect(replaced.group, tag).toBe(item.group)
              expect(replaced.role, tag).toBe(item.role)
              expect(replaced.swappedFrom, tag).toEqual([item.foodId])
              // Close in calories: the new item carries about the same energy.
              expect(Math.abs(replaced.kcal - item.kcal), `${tag} → ${replaced.foodId}`).toBeLessThanOrEqual(Math.max(60, 0.35 * item.kcal))
              // Every other item is the same food as before.
              after.meals.forEach((am, mi) => am.items.forEach((ai, ii) => (mi === m && ii === i) || expect(ai.foodId, tag).toBe(before.meals[mi].items[ii].foodId)))
              expect(ids(before).includes(replaced.foodId), tag).toBe(false)
              checkPlan(after, p, tag)
            }),
          )
        }
    expect(swaps).toBeGreaterThan(400)
  }, 120_000)

  it('does not change the plan it was given', () => {
    const before = plan(BASE, { seed: 4 })
    const copy = JSON.parse(JSON.stringify(before))
    swap(before, 1, 0, FOODS)
    expect(before).toEqual(copy)
  })

  it('offers a new food each time instead of swapping back', () => {
    let d = plan(BASE, { seed: 4 })
    const seen = [d.meals[1].items[0].foodId]
    for (let n = 0; n < 4; n++) {
      d = swap(d, 1, 0, FOODS)
      seen.push(d.meals[1].items[0].foodId)
    }
    expect(new Set(seen).size).toBe(5)
    expect(d.meals[1].items[0].swappedFrom).toEqual(seen.slice(0, 4))
    expect(d.withinTolerance).toBe(true)
  })

  it('is deterministic', () => {
    const d = plan(BASE, { seed: 9 })
    expect(swap(d, 0, 0, FOODS)).toEqual(swap(d, 0, 0, FOODS))
  })

  it('returns the same plan object when there is nothing to swap', () => {
    const d = plan(BASE)
    expect(swap(d, 99, 0, FOODS)).toBe(d)
    expect(swap(d, 0, 99, FOODS)).toBe(d)
    expect(swap(d, -1, 0, FOODS)).toBe(d)
    expect(swap(d, 0, 0, [])).toBe(d)
    // Only the plan's own foods available: no alternative exists.
    expect(swap(d, 0, 0, FOODS.filter((f) => ids(d).includes(f.id)))).toBe(d)
  })
})

