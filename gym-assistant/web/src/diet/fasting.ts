/**
 * When to eat. Fasting is a timetable, not a second diet: with the same calories it loses about the
 * same weight as eating all day (Semnani-Azad et al., BMJ 2025;389:e082007, 99 trials). It helps
 * those who find it easier to leave a meal out than to make every meal smaller.
 *
 * All times are minutes after midnight; for Ramadan the window runs past midnight (above 1440).
 */
import type { MealSlot } from '../nutrition/types'

export const PATTERNS = ['none', 'h12', 'h14', 'h16', 'h18', 'five_two', 'ramadan'] as const
export type PatternId = (typeof PATTERNS)[number]
export const isPattern = (x: unknown): x is PatternId => PATTERNS.includes(x as PatternId)
/** Hours in which there is food. */
const EATING: Record<Exclude<PatternId, 'ramadan'>, number> = { none: 13, h12: 12, h14: 10, h16: 8, h18: 6, five_two: 13 }
/** Patterns that are a daily fast long enough to matter for training and for some illnesses. */
export const isFast = (p: PatternId): boolean => p !== 'none' && p !== 'h12'

export interface Window { open: number; close: number }
export interface Meal { slot: MealSlot; share: number; at: number }
export interface Training { at: number; minutes: number; hard: boolean }

export const DAY = 1440
const BEDTIME = 22 * 60 + 15
const quarter = (m: number): number => Math.round(m / 15) * 15

/** The eating window. `open` is what the person chose; for Ramadan the sun decides. */
export function windowOf(p: PatternId, open: number, sun: { fajr: number; maghrib: number }): Window {
  if (p === 'ramadan') return { open: sun.maghrib, close: DAY + sun.fajr }
  const close = open + EATING[p] * 60
  // Who starts late and does not fast on purpose still has dinner before the night.
  return { open, close: isFast(p) && p !== 'five_two' ? close : Math.min(close, Math.max(open + 480, BEDTIME)) }
}

/** The meals of a day with their times. A low day (5:2) has two small ones. */
export function mealsOf(p: PatternId, w: Window, perDay: 3 | 4 | 5, low = false): Meal[] {
  const last = w.close - 45
  if (p === 'ramadan') {
    // breaking the fast, something later in the evening, and the meal before dawn
    const suhoor = w.close - 40
    return [{ slot: 'dinner', share: 0.42, at: w.open }, { slot: 'snack', share: 0.18, at: quarter(w.open + (suhoor - w.open) * 0.4) }, { slot: 'breakfast', share: 0.4, at: suhoor }]
  }
  if (low) return [{ slot: 'lunch', share: 0.45, at: Math.max(w.open, 720) }, { slot: 'dinner', share: 0.55, at: Math.min(last, 1140) }]
  const span = last - w.open
  const early = w.open < 630
  if (p === 'h18') return early
    ? [{ slot: 'breakfast', share: 0.45, at: w.open }, { slot: 'snack', share: 0.12, at: quarter(w.open + span / 2) }, { slot: 'lunch', share: 0.43, at: last }]
    : [{ slot: 'lunch', share: 0.43, at: w.open }, { slot: 'snack', share: 0.12, at: quarter(w.open + span / 2) }, { slot: 'dinner', share: 0.45, at: last }]
  if (p === 'h16') return early
    ? [{ slot: 'breakfast', share: 0.35, at: w.open }, { slot: 'lunch', share: 0.35, at: quarter(w.open + span / 2) }, { slot: 'dinner', share: 0.3, at: last }]
    : [{ slot: 'lunch', share: 0.38, at: w.open }, { slot: 'snack', share: 0.18, at: quarter(w.open + span / 2) }, { slot: 'dinner', share: 0.44, at: last }]
  const n = p === 'h14' ? (Math.min(4, perDay) as 3 | 4) : perDay
  const at = (f: number): number => quarter(w.open + span * f)
  if (n === 3) return [{ slot: 'breakfast', share: 0.28, at: w.open }, { slot: 'lunch', share: 0.37, at: at(0.45) }, { slot: 'dinner', share: 0.35, at: last }]
  if (n === 4) return [{ slot: 'breakfast', share: 0.25, at: w.open }, { slot: 'lunch', share: 0.33, at: at(0.42) }, { slot: 'snack', share: 0.12, at: at(0.7) }, { slot: 'dinner', share: 0.3, at: last }]
  return [{ slot: 'breakfast', share: 0.23, at: w.open }, { slot: 'snack', share: 0.1, at: at(0.22) }, { slot: 'lunch', share: 0.31, at: at(0.45) }, { slot: 'snack', share: 0.1, at: at(0.7) }, { slot: 'dinner', share: 0.26, at: last }]
}

export type Verdict = 'good' | 'fasted_easy' | 'fasted_hard' | 'too_soon' | 'no_meal_after'
export interface Fit { verdict: Verdict; /** Index of the meal before and after training in the list; -1 if there is none near enough. */ before: number; after: number; /** Minutes since the last meal, and until the next. */ since: number; until: number }

/** How training sits between the meals. Meals repeat every day, so the evening before counts too. */
export function fitOf(meals: readonly Meal[], t: Training): Fit {
  const end = t.at + t.minutes
  let since = Infinity, until = Infinity, before = -1, after = -1
  meals.forEach((m, i) => {
    for (const shift of [-DAY, 0, DAY]) {
      const at = m.at + shift
      if (at <= t.at && t.at - at < since) { since = t.at - at; before = i }
      if (at >= end - 5 && at - end < until) { until = Math.max(0, at - end); after = i }
    }
  })
  const fasted = since > 6 * 60
  if (since > 5 * 60) before = -1
  // Protein within a couple of hours is easy to arrange and matters most after training on an empty stomach.
  const late = until > (fasted ? 90 : 180)
  if (late) after = -1
  const verdict: Verdict = late ? 'no_meal_after' : since < 45 && meals[before]?.slot !== 'snack' ? 'too_soon' : fasted ? (t.hard ? 'fasted_hard' : 'fasted_easy') : 'good'
  return { verdict, before, after, since, until }
}

const COST: Record<Verdict, number> = { good: 0, fasted_easy: 1, too_soon: 1.5, fasted_hard: 4, no_meal_after: 5 }
/** The opening time that suits training best, near the one the person likes; never a dinner after 22:00. */
export function bestOpen(p: PatternId, usual: number, perDay: 3 | 4 | 5, trainings: readonly Training[]): number {
  if (p === 'ramadan' || !trainings.length) return usual
  let best = usual, low = Infinity
  for (let open = 360; open <= 840; open += 30) {
    const w = windowOf(p, open, { fajr: 0, maghrib: 0 })
    if (w.close > 22 * 60 + 30) continue
    const meals = mealsOf(p, w, perDay)
    const c = trainings.reduce((a, t) => a + COST[fitOf(meals, t).verdict], 0) / trainings.length + Math.abs(open - usual) / 120
    if (c < low - 1e-9) { low = c; best = open }
  }
  return best
}

/** Best time for training in Ramadan: well after the first meal; easy work also fits just before it. */
export const ramadanSlots = (w: Window, minutes: number): { hard: number; easy: number } => ({ hard: quarter(w.open + 135), easy: quarter(w.open - minutes - 15) })

/** Where in the day one is: eating or fasting, since when, and until when. `now` is minutes after midnight. */
export function phaseAt(w: Window, now: number): { eating: boolean; since: number; left: number; from: number; to: number } {
  const len = w.close - w.open
  const sinceOpen = (((now - w.open) % DAY) + DAY) % DAY
  if (sinceOpen < len) return { eating: true, since: sinceOpen, left: len - sinceOpen, from: w.open % DAY, to: w.close % DAY }
  return { eating: false, since: sinceOpen - len, left: DAY - sinceOpen, from: w.close % DAY, to: w.open % DAY }
}
export const clock = (m: number): string => { const x = ((Math.round(m) % DAY) + DAY) % DAY; return `${String(Math.floor(x / 60)).padStart(2, '0')}:${String(x % 60).padStart(2, '0')}` }
