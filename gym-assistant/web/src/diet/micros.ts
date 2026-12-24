/** Vitamins and minerals of what is eaten or planned, against what an adult needs. */
import foodsMicro from '../data/micros.json'
import referenceJson from '../data/reference.json'
import supplementsJson from '../data/supplements.json'
import type { Profile } from '../contracts/nutrition'
import { allowedByDiet, FOODS, filterFoods } from '../nutrition/foods'
import { type Micros, type NutrientId, NUTRIENTS, type Reference, type Supplement } from '../nutrition/nutrients'
import type { DayPlan } from '../nutrition/types'

export const MICROS = foodsMicro as Micros
export const REFERENCE = referenceJson as unknown as Record<NutrientId, Reference>
export const SUPPLEMENTS = supplementsJson as unknown as Supplement[]

export type Who = Pick<Profile, 'sex' | 'age'> & { /** What the day may have, for the limits that are a share of it. */ kcal?: number }
/** Sugar and saturated fat: a tenth of the calories each. */
const SHARE: Partial<Record<NutrientId, number>> = { sugars: 0.1 / 4, saturated: 0.1 / 9 }
export function needOf(id: NutrientId, who: Who): number {
  const r = REFERENCE[id]
  if (SHARE[id] && who.kcal) return Math.round(SHARE[id] * who.kcal)
  if (r.over && who.age >= r.over.age) return r.over[who.sex]
  if (who.sex === 'female' && r.femaleBefore50 !== undefined && who.age < 50) return r.femaleBefore50
  return r[who.sex]
}

export interface Amount { /** What is known to be in it. */ sum: number; /** Share of the food, by energy, whose value is known: below about 0.9 the sum is a lower limit. */ known: number }
export type Totals = Record<NutrientId, Amount>
const KCAL = new Map(FOODS.map((f) => [f.id, f.per100g.kcal]))
/** Foods whose sugar is their own, not added: whole fruit, vegetables, plain milk. */
const OWN_SUGAR = new Set(FOODS.filter((f) => ['fruit', 'vegetable', 'dairy', 'legume', 'protein', 'grain'].includes(f.group) && !f.tags.includes('sweet')).map((f) => f.id))
/** Vitamin A from plants is carotene, which cannot be too much: only these count towards the limit. */
const RETINOL = new Set(FOODS.filter((f) => !allowedByDiet(f, 'vegan')).map((f) => f.id))
export function totalsOf(items: readonly { foodId: string; grams: number }[]): Totals {
  const out = Object.fromEntries(NUTRIENTS.map((n) => [n, { sum: 0, known: 0 }])) as Totals
  let all = 0
  for (const it of items) {
    // vegetables have little energy but many vitamins, so everything counts a little by weight too
    const weight = ((KCAL.get(it.foodId) ?? 100) * it.grams) / 100 + it.grams * 0.3
    all += weight
    const m = MICROS[it.foodId]?.per100g
    if (!m) continue
    for (const n of NUTRIENTS) { const v = n === 'sugars' && OWN_SUGAR.has(it.foodId) ? 0 : m[n]; if (v !== undefined) { out[n].sum += (v * it.grams) / 100; out[n].known += weight } }
  }
  if (all > 0) for (const n of NUTRIENTS) out[n].known /= all
  return out
}
export const itemsOf = (p: DayPlan): { foodId: string; grams: number }[] => p.meals.flatMap((m) => m.items)

export type State = 'enough' | 'short' | 'over' | 'fine' | 'unknown'
export interface Row { id: NutrientId; sum: number; need: number; share: number; known: number; state: State }
/** `enough` from 90 % of the need on; too little known food makes a low sum `unknown`, not short. */
export function rows(totals: Totals, who: Who, days = 1, extra: Partial<Record<NutrientId, number>> = {}): Row[] {
  return NUTRIENTS.map((id) => {
    const need = needOf(id, who)
    const sum = totals[id].sum / days + (extra[id] ?? 0)
    const share = sum / need
    const known = totals[id].known
    const state: State = REFERENCE[id].kind === 'max' ? (share > 1.02 ? 'over' : known < 0.6 ? 'unknown' : 'fine') : share >= 0.9 ? 'enough' : known < 0.75 ? 'unknown' : 'short'
    return { id, sum, need, share, known, state }
  })
}
/** How well a plan covers everything, 0 … 100; what is over a limit counts against it. */
export function coverage(plan: DayPlan, who: Who): number {
  const r = rows(totalsOf(itemsOf(plan)), who)
  const wants = r.filter((x) => REFERENCE[x.id].kind !== 'max' && x.known >= 0.6)
  const over = r.filter((x) => x.state === 'over').reduce((a, x) => a + Math.min(1, x.share - 1), 0)
  return wants.length ? (wants.reduce((a, x) => a + Math.min(1, x.share), 0) / wants.length) * 100 - over * 6 : 0
}

/** Foods with the most of a nutrient in a usual portion, that this person eats. */
export function richIn(id: NutrientId, diet: Profile['diet'], avoid: readonly string[], n = 4): { id: string; amount: number; grams: number }[] {
  return filterFoods(FOODS, diet, [...avoid])
    .filter((f) => MICROS[f.id]?.per100g[id] !== undefined && !f.tags.includes('alcohol') && !f.tags.includes('sweet') && f.group !== 'condiment')
    .map((f) => ({ id: f.id, grams: f.portion.grams, amount: ((MICROS[f.id].per100g[id] ?? 0) * f.portion.grams) / 100 }))
    .sort((a, b) => b.amount - a.amount).slice(0, n)
}

// ---------------------------------------------------------------- supplements

export interface Taking { id: string; /** A day, in the unit of the nutrient it fills; 0 if it fills none. */ amount: number }
export const extraOf = (t: readonly Taking[]): Partial<Record<NutrientId, number>> => {
  const out: Partial<Record<NutrientId, number>> = {}
  for (const x of t) { const f = SUPPLEMENTS.find((s) => s.id === x.id)?.fills; if (f) out[f] = (out[f] ?? 0) + x.amount }
  return out
}
/** What is above the safe limit, with food counted where the limit is for everything together. */
export function tooMuch(items: readonly { foodId: string; grams: number }[], taking: readonly Taking[], days = 1): { id: NutrientId; sum: number; upper: number }[] {
  const extra = extraOf(taking)
  const totals = totalsOf(items), retinol = totalsOf(items.filter((x) => RETINOL.has(x.foodId))).vit_a
  return NUTRIENTS.flatMap((id) => {
    const r = REFERENCE[id]
    if (r.upper === null || r.kind === 'max' || !extra[id]) return []
    const sum = (extra[id] ?? 0) + (r.upperFrom === 'supplements' ? 0 : (id === 'vit_a' ? retinol : totals[id]).sum / days)
    return sum > r.upper ? [{ id, sum, upper: r.upper }] : []
  })
}
