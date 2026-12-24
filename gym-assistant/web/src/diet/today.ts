/** The day put together: training, numbers, meals with their times, and the plan on the plate. */
import { useMemo } from 'react'
import type { Profile } from '../contracts/nutrition'
import { FOODS, targets } from '../nutrition'
import { planDay } from '../nutrition/plan'
import { STYLE } from '../nutrition/styles'
import type { DayPlan, Region, Targets, WeekPlan } from '../nutrition/types'
import { dayStart, type Entry, mondayOf } from '../person/log'
import { planWeek } from '../person/week'
import { type Today, useToday } from '../person/use'
import { bestOpen, type Fit, fitOf, type Meal, mealsOf, type Training, type Window, windowOf } from './fasting'
import { type Ask, asks, type DayNumbers, isHard, type Phase, strengthFalls, todayOf, weekNumbers } from './link'
import { coverage } from './micros'
import { type Correction, correct, gate, phaseOf, weekOf, type Weight } from './programme'
import { type Diet, useDiet, useWeights } from './store'

export interface DietDay {
  diet: Diet
  profile: Profile
  targets: Targets
  phase: Phase
  week: number
  days: DayNumbers[]
  today: DayNumbers
  window: Window
  meals: Meal[]
  training: Training | null
  fit: Fit | null
  /** A better time for the first meal, if training would sit clearly better. */
  better: number | null
  asks: Ask[]
  correction: Correction
}

export function dietDay(chosen: Diet, profile: Profile, t: Today, log: readonly Entry[], ws: readonly Weight[], now: number): DietDay | null {
  const p: Profile = { ...profile, goal: 'lose_fat' }
  const r = targets(p)
  if (!r.ok) return null
  // the profile can change after the programme was set up: what no longer goes with it falls back to the plain choice
  const g = gate(p, chosen.health)
  if (g.stop && g.stop !== 'at_goal') return null
  const all = g.stop === 'at_goal'
  const d: Diet = { ...chosen, style: all || g.styles.includes(chosen.style) ? chosen.style : 'balanced', pattern: all || g.patterns.includes(chosen.pattern) ? chosen.pattern : 'none' }
  const phase = all ? 'hold' : phaseOf(d.startedAt, d.reachedAt, now)
  const monday = dayStart(mondayOf(now))
  const planned = d.pattern === 'five_two' ? planWeek(t.person, log.filter((e) => e.at < monday), monday).days.map((q) => q.focus) : undefined
  const days = weekNumbers({ profile: p, targets: r.value, week: t.week, minutes: t.person.minutes, style: d.style, pattern: d.pattern, phase, shift: d.shift, planned, now })
  const today = todayOf(days, now)
  const window = windowOf(d.pattern, d.open, d.sun)
  const meals = mealsOf(d.pattern, window, p.mealsPerDay, today.low)
  const last = t.week.today.done[0]
  const at = last ? new Date(last.at - last.minutes * 60_000) : null
  const training: Training | null = today.focus ? { at: at ? at.getHours() * 60 + at.getMinutes() : d.trainAt, minutes: Math.max(10, last ? last.minutes : t.lasts || t.person.minutes), hard: isHard(today.focus) } : null
  const fit = training ? fitOf(meals, training) : null
  let better: number | null = null
  if (training && fit && fit.verdict !== 'good' && !today.low) {
    const open = bestOpen(d.pattern, d.open, p.mealsPerDay, [training])
    const f = fitOf(mealsOf(d.pattern, windowOf(d.pattern, open, d.sun), p.mealsPerDay), training)
    if (open !== d.open && (f.verdict === 'good' || (fit.verdict === 'no_meal_after' && f.verdict !== 'no_meal_after'))) better = open
  }
  const falling = strengthFalls(log, now)
  const week = weekOf(d.startedAt, now)
  return {
    diet: d, profile: p, targets: r.value, phase, week, days, today, window, meals, training, fit, better,
    asks: asks({ today, pattern: d.pattern, style: d.style, weeks: week, falling, ready: t.week.ready }),
    correction: phase === 'lose' ? correct({ profile: p, weights: ws, startedAt: d.startedAt, style: d.style, shift: d.shift, shiftAt: d.shiftAt, falling, now }) : { k: 'wait', need: 0 },
  }
}

export function useDietDay(profile: Profile | null): DietDay | null {
  const d = useDiet()
  const t = useToday()
  const ws = useWeights()
  const quarter = Math.floor(Date.now() / 900_000)
  return useMemo(() => (d && profile ? dietDay(d, profile, t, t.log, ws, quarter * 900_000 + 1) : null), [d, profile, t, ws, quarter])
}

/** What a plan of the programme depends on. The calories only in steps, so that a short walk does not turn the menu over. */
export const planKey = (x: DietDay, day: string): string => [day, x.diet.style, x.diet.pattern, x.today.low, x.profile.diet, x.profile.avoid.join(), x.profile.mealsPerDay, Math.round(x.today.kcal / 80)].join('|')

/** What is on the plate today: out of several plans on target, the one with the most vitamins and minerals. */
export function plateFor(x: Pick<DietDay, 'profile' | 'today' | 'meals' | 'diet'>, seed: number, region: Region, tries = 40): DayPlan | null {
  const n = x.today
  const r = planDay(x.profile, { calories: n.kcal, protein: n.protein, carbs: n.carbs, fat: n.fat, floorKcal: n.floor }, FOODS, {
    style: STYLE[x.diet.style], split: x.meals, seed, region, tries, score: (p) => coverage(p, x.profile),
  })
  return r.ok ? r.value : null
}

/** The week from today on, each day with the numbers its training gives it. */
export function weekPlates(x: DietDay, todays: DayPlan | null, region: Region): WeekPlan | null {
  const days: DayPlan[] = []
  for (let i = 0; i < 7; i++) {
    const n = x.days[(x.days.indexOf(x.today) + i) % 7]
    const plate = i === 0 && todays ? todays : plateFor({ profile: x.profile, diet: x.diet, today: n, meals: mealsOf(x.diet.pattern, x.window, x.profile.mealsPerDay, n.low) }, (Math.floor(x.today.at / 86_400_000) + i) % 9973, region, 12)
    if (plate) days.push(plate)
  }
  if (!days.length) return null
  const mean = (k: 'kcal' | 'protein' | 'carbs' | 'fat'): number => days.reduce((a, d) => a + d.totals[k], 0) / days.length
  return { days, averages: { ...days[0].totals, kcal: mean('kcal'), protein: mean('protein'), carbs: mean('carbs'), fat: mean('fat') }, distinctFoods: new Set(days.flatMap((d) => d.meals.flatMap((m) => m.items.map((y) => y.foodId)))).size, warnings: [], disclaimer: days[0].disclaimer }
}
