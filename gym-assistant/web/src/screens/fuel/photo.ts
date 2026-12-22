/** The arithmetic behind the meal picture: what is on the plate, how much, and what that adds up to. */
import type { LensMatch, MealEstimate } from '../../contracts/bridge'
import type { Food } from '../../contracts/nutrition'
import { addNutrients, nutrientsOf, roundNutrients, ZERO } from '../../nutrition/foods'
import type { LogEntry, MealSlot, Nutrients } from '../../nutrition'
import type { Square } from '../../native/bridge'

export interface Part { food: Food; grams: number }

/** How wide the plate is, rim to rim. */
export const PLATES = [18, 26, 30] as const

/**
 * The truth lay between these shares of the estimate for three meals in four, among weighed meals
 * the model had not seen (tools/lens/train_meal.py). Too little is guessed more often than too much.
 */
const LOWEST = 0.65
const HIGHEST = 1.45

const total = (parts: Part[]): number => parts.reduce((s, p) => s + p.grams, 0)

/** Adds a food, or takes it off again. The plate keeps its weight; the others make room or fill up. */
export function toggle(parts: Part[], food: Food, plateGrams: number): Part[] {
  const has = parts.some((p) => p.food.id === food.id)
  const weight = parts.length > 0 ? total(parts) : plateGrams
  const rest = parts.filter((p) => p.food.id !== food.id)
  if (has) {
    const left = total(rest)
    return left > 0 ? rest.map((p) => ({ ...p, grams: (p.grams * weight) / left })) : rest
  }
  const share = weight / (rest.length + 1)
  return [...rest.map((p) => ({ ...p, grams: (p.grams * (weight - share)) / weight })), { food, grams: share }]
}

export const setGrams = (parts: Part[], id: string, grams: number): Part[] =>
  parts.map((p) => (p.food.id === id ? { ...p, grams: Math.min(2000, Math.max(5, grams)) } : p))

/** The next step up or down, on fives below 100 g and on tens above. */
export function stepGrams(grams: number, by: 1 | -1): number {
  const step = (by > 0 ? grams >= 100 : grams > 100) ? 10 : 5
  return by > 0 ? Math.floor(grams / step + 1 + 1e-9) * step : Math.max(5, Math.ceil(grams / step - 1 - 1e-9) * step)
}

/** With the foods named, their own values; until then the camera's estimate of the whole plate. */
export function totals(e: MealEstimate, parts: Part[]): Nutrients & { grams: number } {
  if (parts.length === 0) return { grams: e.grams, kcal: e.kcal, protein: e.protein, carbs: e.carbs, fat: e.fat, fibre: 0 }
  return { grams: total(parts), ...parts.reduce<Nutrients>((s, p) => addNutrients(s, nutrientsOf(p.food, p.grams)), ZERO) }
}

/** The span to show around an estimate, on tens. */
export function range(kcal: number): [number, number] {
  return [Math.max(0, Math.round((kcal * LOWEST) / 10) * 10), Math.round((kcal * HIGHEST) / 10) * 10]
}

/** What goes into the day's log: one line per named food, or one for the unnamed plate. */
export function entriesOf(e: MealEstimate, parts: Part[], unnamed: string, meal: MealSlot, time: string): LogEntry[] {
  if (parts.length > 0) {
    return parts.map((p) => ({ foodId: p.food.id, name: p.food.name.en, grams: Math.round(p.grams), ...roundNutrients(nutrientsOf(p.food, Math.round(p.grams))), meal, time }))
  }
  const { grams, ...n } = totals(e, [])
  return [{ foodId: 'photo', name: unnamed, grams: Math.round(grams), ...roundNutrients(n), meal, time }]
}

export function suggestions(matches: LensMatch[], foods: Food[], parts: Part[], count = 6): Food[] {
  const by = new Map(foods.map((f) => [f.id, f]))
  const out = parts.map((p) => p.food)
  for (const m of matches) {
    const f = by.get(m.id)
    if (f && !out.includes(f) && out.length < Math.max(count, parts.length)) out.push(f)
  }
  return out
}

// ---- the picture under the guide -----------------------------------------------------------

/** Where the picture lies on the page: its top left corner and its width. */
export interface Placed { x: number; y: number; w: number }

/** Fills the page with the picture, as the camera's preview does. */
export function cover(pw: number, ph: number, vw: number, vh: number): Placed {
  const w = Math.max(vw, (vh * pw) / ph)
  return { x: (vw - w) / 2, y: (vh - (w * ph) / pw) / 2, w }
}

/** The guide in shares of the picture's width. */
export const plateIn = (p: Placed, g: Square): Square => ({ x: (g.x - p.x) / p.w, y: (g.y - p.y) / p.w, size: g.size / p.w })

/** Zooms about a point of the page, within reason, and moves. */
export function moved(p: Placed, zoom: number, cx: number, cy: number, dx: number, dy: number, g: Square): Placed {
  const w = Math.min(g.size * 8, Math.max(g.size * 0.8, p.w * zoom))
  const k = w / p.w
  return { x: cx - (cx - p.x) * k + dx, y: cy - (cy - p.y) * k + dy, w }
}
