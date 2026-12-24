/** What is eaten today and what is logged already, read from and written to the food tab's own store. */
import { mealsOf, windowOf } from '../diet/fasting'
import { diet, weights } from '../diet/store'
import { dietDay, planKey, plateFor } from '../diet/today'
import { addEntry, FOODS, mealPlan } from '../nutrition'
import type { PlanMeal } from '../nutrition/types'
import { dateKey } from '../screens/fuel/logic'
import { load, save } from '../screens/fuel/store'
import type { Today } from './use'

export interface Plate { meal: PlanMeal; index: number; /** Minutes after midnight; past 1440 in Ramadan. */ at: number; eaten: boolean }
export interface TodaysFood { plates: Plate[]; /** Somebody who logs, or has only just begun: worth reminding. */ used: boolean; low: boolean }

const TOLD_DAYS = 4
/** Null until the food questions are answered. A plan that is missing is made, and kept for the food tab. */
export function foodOf(t: Today, now = Date.now()): TodaysFood | null {
  let s = load()
  if (!s.profile) return null
  const day = dateKey(new Date(now))
  const d = diet.get()
  const x = d ? dietDay(d, s.profile, t, t.log, weights.get(), now) : null
  const done = s.logs[day] ?? { entries: [], done: [] }
  if (x) {
    const key = planKey(x, day)
    if (!s.plan || (s.planFor !== key && !(done.done.length && s.planFor?.startsWith(day)))) {
      const seed = Math.floor(x.today.at / 86_400_000) % 9973
      s = { ...s, seed, plan: plateFor(x, seed, s.region) ?? s.plan, planFor: key }
      save(s)
    }
  } else if (!s.plan) {
    const r = mealPlan(s.profile!, FOODS, { seed: s.seed, region: s.region })
    if (r.ok) { s = { ...s, plan: r.value }; save(s) }
  }
  if (!s.plan) return null
  const times = x?.meals ?? mealsOf('none', windowOf('none', 450, { fajr: 330, maghrib: 1110 }), s.profile!.mealsPerDay)
  // what was logged by hand counts for its meal once it is about half of it
  const had = new Map<string, number>()
  for (const e of done.entries) had.set(e.meal ?? '', (had.get(e.meal ?? '') ?? 0) + e.kcal)
  const plates = s.plan.meals.map((meal, index): Plate => {
    const same = times.filter((y) => y.slot === meal.slot)
    const nth = s.plan!.meals.slice(0, index).filter((m) => m.slot === meal.slot).length
    let eaten = done.done.includes(index)
    if (!eaten && (had.get(meal.slot) ?? 0) >= meal.totals.kcal * 0.5) eaten = true
    if (eaten) had.set(meal.slot, (had.get(meal.slot) ?? 0) - meal.totals.kcal)
    return { meal, index, at: (same[nth] ?? same[0] ?? times[Math.min(index, times.length - 1)]).at, eaten }
  }).sort((a, b) => a.at - b.at)
  const last = Object.keys(s.logs).filter((k) => s.logs[k].entries.length).sort().pop()
  return { plates, low: !!x?.today.low, used: !!x || !last || now - new Date(`${last}T12:00:00`).getTime() < TOLD_DAYS * 86_400_000 }
}

/** The planned meal was eaten. */
export function eat(index: number, now = Date.now()): void {
  const s = load(), key = dateKey(new Date(now)), day = s.logs[key] ?? { entries: [], done: [] }
  const meal = s.plan?.meals[index]
  if (!meal || day.done.includes(index)) return
  let entries = day.entries
  for (const it of meal.items) { const f = FOODS.find((y) => y.id === it.foodId); if (f) entries = addEntry(entries, f, it.grams, { meal: meal.slot, time: new Date(now).toISOString() }) }
  save({ ...s, logs: { ...s.logs, [key]: { entries, done: [...day.done, index] } } })
}
