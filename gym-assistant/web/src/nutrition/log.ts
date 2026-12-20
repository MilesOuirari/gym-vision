import type { Food } from '../contracts/nutrition'
import { ZERO, addNutrients, nutrientsOf, roundNutrients } from './foods'
import type { LogEntry, MealSlot, Nutrients, Remaining } from './types'

/**
 * Adds `grams` of a food to a day's log and returns a NEW list (the old one is not changed).
 * An amount that is not a number, is zero or negative, or is above 5 kg is not logged: the
 * original list comes back unchanged, so a slip of the finger cannot put NaN in the totals.
 */
export function addEntry(entries: LogEntry[], food: Food, grams: number, extra?: { meal?: MealSlot; time?: string }): LogEntry[] {
  if (typeof grams !== 'number' || !Number.isFinite(grams) || grams <= 0 || grams > 5000) return entries
  const entry: LogEntry = { foodId: food.id, name: food.name.en, grams, ...roundNutrients(nutrientsOf(food, grams)) }
  if (extra?.meal) entry.meal = extra.meal
  if (extra?.time) entry.time = extra.time
  return [...entries, entry]
}

/** What a day's log adds up to. */
export function dayTotals(entries: LogEntry[]): Nutrients {
  return roundNutrients(entries.reduce((a, e) => addNutrients(a, e), ZERO))
}

/**
 * What is left of the day's targets after `totals`. A negative number means the target is
 * already passed; `over` says so per value. Pass the result of `targets(profile)`.
 */
export function remaining(t: { calories: number; protein: number; carbs: number; fat: number; fibre: number }, totals: Nutrients): Remaining {
  const left = roundNutrients({
    kcal: t.calories - totals.kcal,
    protein: t.protein - totals.protein,
    carbs: t.carbs - totals.carbs,
    fat: t.fat - totals.fat,
    fibre: t.fibre - totals.fibre,
  })
  return { ...left, over: { kcal: left.kcal < 0, protein: left.protein < 0, carbs: left.carbs < 0, fat: left.fat < 0, fibre: left.fibre < 0 } }
}
