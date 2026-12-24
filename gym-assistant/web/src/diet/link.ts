/**
 * The link between training and food: what a day's session costs is what that day may eat more.
 *
 * The profile's energy needs already hold the usual week of training, so nothing is added on top.
 * The week's calories are only moved: days with training get what their session costs, days without
 * give it. The deficit is then the same every day, and food is there when there is work to do.
 */
import type { Profile } from '../contracts/nutrition'
import { MAX_PROTEIN_SHARE } from '../nutrition/constants'
import { STYLE, type StyleId } from '../nutrition/styles'
import type { Targets } from '../nutrition/types'
import { dayStart, type Entry, weekday } from '../person/log'
import { type DayFocus, focusOfEntry, isCardio, type Week } from '../person/week'
import type { PatternId } from './fasting'

/** Compendium of Physical Activities 2024: mixed resistance training with its pauses about 3.5, easy cardio 6, intervals 8. */
const MET: Record<DayFocus, number> = { full: 3.8, upper: 3.5, lower: 3.8, push: 3.5, pull: 3.5, skill: 3.5, core: 3, light: 2.5, cardio_easy: 6, cardio_hard: 8 }
export const isHard = (f: DayFocus | null): boolean => !!f && !['light', 'core', 'cardio_easy'].includes(f)

/** What a session takes beyond sitting still, kcal. */
export const costOf = (f: DayFocus | null, minutes: number, kg: number): number => (f ? ((MET[f] - 1.2) * kg * minutes) / 60 : 0)
const netOf = (e: Entry, kg: number): number => Math.max(0, e.kcal - (1.2 * kg * e.minutes) / 60)

export type Phase = 'lose' | 'break' | 'hold'
export interface DayNumbers {
  at: number
  focus: DayFocus | null
  done: boolean
  /** Kcal the training of the day takes. */
  cost: number
  low: boolean
  kcal: number
  protein: number
  carbs: number
  fat: number
  /** Litres from drinks and food. */
  water: number
  /** Never below this. */
  floor: number
}

/** The two low days of a 5:2 week: days without hard training, not next to each other. Fewer if the week has no room. */
export function lowDays(foci: readonly (DayFocus | null)[]): number[] {
  const cost = foci.map((f, i) => (isHard(f) ? Infinity : (f ? 1 : 0) + (isHard(foci[(i + 1) % 7]) ? 0.4 : 0)))
  let best: number[] = [], low = Infinity
  for (let a = 0; a < 7; a++) for (let b = a + 2; b < 7; b++) {
    if (a === 0 && b === 6) continue
    // the weekend is the hardest time to eat little
    const c = cost[a] + cost[b] + [a, b].filter((x) => x >= 5).length * 0.3 + (b - a < 3 ? 0.2 : 0)
    if (c < low) { low = c; best = [a, b] }
  }
  if (low < Infinity) return best
  const one = cost.indexOf(Math.min(...cost))
  return cost[one] < Infinity ? [one] : []
}
/**
 * The low days as they stand today. They are chosen when the week begins and stay, or a missed
 * session would turn a day already past into the low one. Only if hard training has moved onto a
 * low day does that one move on, to the next day with room.
 */
export function lowNow(planned: readonly (DayFocus | null)[], actual: readonly (DayFocus | null)[], today: number): number[] {
  const out = lowDays(planned)
  for (const i of [...out]) {
    if (!isHard(actual[i])) continue
    const free = [0, 1, 2, 3, 4, 5, 6].filter((j) => j > i && j >= today && !out.includes(j) && !isHard(actual[j]))
    const to = free.find((j) => !out.some((k) => k !== i && Math.abs(k - j) === 1)) ?? -1
    out.splice(out.indexOf(i), 1, ...(to < 0 ? [] : [to]))
  }
  return out.sort((a, b) => a - b)
}
/** Under 800 kcal a day a diet belongs under medical supervision; low days stay above that. */
export const LOW_DAY_MIN = 800

/** Splits calories into protein, fat and carbohydrate as the way of eating wants. */
export function macros(kcal: number, protein: number, style: StyleId): { protein: number; carbs: number; fat: number } {
  const s = STYLE[style]
  const p = Math.round(Math.min(protein * (s.protein ?? 1), (MAX_PROTEIN_SHARE * kcal) / 4))
  let carbs = Math.max(0, (kcal * (1 - s.fat) - p * 4) / 4)
  if (s.carbMax) carbs = Math.min(carbs, s.carbMax)
  carbs = Math.round(carbs)
  return { protein: p, carbs, fat: Math.round((kcal - p * 4 - carbs * 4) / 9) }
}

export interface LinkIn { profile: Profile; targets: Targets; week: Week; minutes: number; style: StyleId; pattern: PatternId; phase: Phase; /** Kcal a day the scales have asked for since the start. */ shift: number; /** What the week was to be when it began; without it, as it is now. */ planned?: readonly (DayFocus | null)[]; now: number }

/** The seven days of this week, Monday first. */
export function weekNumbers(x: LinkIn): DayNumbers[] {
  const { profile, targets: t, week, minutes, now } = x
  const kg = profile.weightKg
  const today = dayStart(now)
  const tdee = t.energy.totalKcal
  const base = x.phase === 'lose' ? Math.min(tdee, Math.max(t.floorKcal, t.calories + x.shift)) : tdee + Math.max(0, x.shift)
  const plan = week.days.map((d) => (d.done.length ? focusOfEntry(d.done[0]) : d.focus))
  const usual = week.needs.reduce((a, f) => a + costOf(f, minutes, kg), 0) / 7
  const cost = week.days.map((d) => {
    if (!d.done.length) return costOf(d.focus, d.focus === 'light' ? Math.min(20, minutes) : minutes, kg)
    const planned = costOf(focusOfEntry(d.done[0]), minutes, kg)
    const real = d.done.reduce((a, e) => a + netOf(e, kg), 0)
    // Estimates of what was burned run high, and part of it is saved again by moving less later:
    // of anything beyond a usual session only half is given back.
    return real > planned ? planned + (real - planned) * 0.5 : real
  })
  const low = x.pattern === 'five_two' && x.phase === 'lose' ? lowNow(x.planned ?? plan, plan, weekday(now) - 1) : []
  const lowKcal = Math.max(LOW_DAY_MIN, Math.round((tdee * 0.4) / 10) * 10)
  // what the low days save, the others get, but never more than is needed
  const other = low.length ? Math.min(tdee, (base * 7 - lowKcal * low.length) / (7 - low.length)) : base
  return week.days.map((d, i) => {
    const isLow = low.includes(i)
    const floor = isLow ? LOW_DAY_MIN : t.floorKcal
    const kcal = isLow ? lowKcal : Math.round(Math.max(floor, other + cost[i] - usual) / 10) * 10
    const m = macros(kcal, t.protein, x.style)
    const mins = d.done.length ? d.done.reduce((a, e) => a + e.minutes, 0) : d.focus ? minutes : 0
    return { at: d.at, focus: plan[i], done: d.done.length > 0 && d.at <= today, cost: Math.round(cost[i]), low: isLow, kcal, ...m, water: Math.round((t.waterLitres + (mins / 60) * 0.6) * 10) / 10, floor: Math.min(floor, kcal) }
  })
}
export const todayOf = (days: readonly DayNumbers[], now: number): DayNumbers => days[weekday(now) - 1]

/** What food asks of training: the other direction of the link. */
export type Ask = 'low_day' | 'ramadan_hard' | 'keto_start' | 'strength_falls' | 'eat_more_today'
export function asks(x: { today: DayNumbers; pattern: PatternId; style: StyleId; weeks: number; falling: boolean; ready: Week['ready'] }): Ask[] {
  const out: Ask[] = []
  if (x.today.low) out.push('low_day')
  if (x.pattern === 'ramadan' && isHard(x.today.focus)) out.push('ramadan_hard')
  if (x.style === 'keto' && x.weeks < 3 && x.today.focus) out.push('keto_start')
  if (x.falling) out.push('strength_falls')
  if (x.ready === 'light') out.push('eat_more_today')
  return out
}

/** Strength is slipping if at least two exercises, done in both halves of the last six weeks, lost more than 5 %. */
export function strengthFalls(log: readonly Entry[], now: number): boolean {
  const from = now - 42 * 86_400_000, mid = now - 14 * 86_400_000
  const best = new Map<string, [number, number]>()
  for (const e of log) {
    if (e.at < from || e.at > now || e.kind === 'cardio') continue
    for (const d of e.items) for (const s of d.sets) {
      // one-repetition strength after Epley; without weight the repetitions themselves
      const v = s.kg > 0 ? s.kg * (1 + Math.min(12, s.n) / 30) : s.n
      const b = best.get(d.id) ?? [0, 0]
      b[e.at < mid ? 0 : 1] = Math.max(b[e.at < mid ? 0 : 1], v)
      best.set(d.id, b)
    }
  }
  const both = [...best.values()].filter(([a, b]) => a > 0 && b > 0)
  return both.filter(([a, b]) => b < a * 0.95).length >= 2 && both.filter(([a, b]) => b > a * 1.02).length === 0
}
export { isCardio }
