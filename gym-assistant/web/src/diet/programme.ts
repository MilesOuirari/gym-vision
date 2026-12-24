/**
 * The weight-loss programme: who it is for, its weeks, what to expect, and how the scales correct it.
 * Rules only; every number either comes from nutrition/constants.ts or is explained here.
 */
import type { Profile } from '../contracts/nutrition'
import { BMI_CUTOFFS, KCAL_PER_KG, PACE } from '../nutrition/constants'
import { STYLE, STYLES, type StyleId } from '../nutrition/styles'
import { targets } from '../nutrition/targets'
import { addDays, dayStart } from '../person/log'
import { isFast, type PatternId, PATTERNS } from './fasting'
import type { Phase } from './link'

// ---------------------------------------------------------------- who it is for

export const HEALTH = ['pregnant', 'breastfeeding', 'eating_disorder', 'diabetes_meds', 'kidney', 'heart', 'other_meds'] as const
export type Health = (typeof HEALTH)[number]
export type Stop = 'pregnant' | 'breastfeeding' | 'eating_disorder' | 'kidney' | 'minor' | 'underweight' | 'at_goal'

export interface Gate {
  /** No programme, for this reason. */
  stop: Stop | null
  /** A doctor should know first. */
  doctor: boolean
  patterns: PatternId[]
  styles: StyleId[]
}
export function gate(p: Pick<Profile, 'age' | 'weightKg' | 'heightCm' | 'diet'>, health: readonly Health[]): Gate {
  const has = (h: Health): boolean => health.includes(h)
  const bmi = p.weightKg / (p.heightCm / 100) ** 2
  const stop: Stop | null = p.age < 18 ? 'minor' : has('pregnant') ? 'pregnant' : has('breastfeeding') ? 'breastfeeding' : has('eating_disorder') ? 'eating_disorder' : has('kidney') ? 'kidney' : bmi < BMI_CUTOFFS.underweight ? 'underweight' : bmi < LEAST_BMI ? 'at_goal' : null
  const doctor = has('diabetes_meds') || has('heart') || has('other_meds') || p.age > 65 || bmi >= BMI_CUTOFFS.obesity2
  // Medicines that lower blood sugar can lower it too far when a meal is missing.
  const patterns = stop ? [] : PATTERNS.filter((x) => !(isFast(x) && has('diabetes_meds')) && !(p.age > 65 && ['h18', 'five_two'].includes(x)))
  const styles = stop ? [] : STYLES.filter((s) => !STYLE[s].not.includes(p.diet) && !(s === 'keto' && (has('diabetes_meds') || has('heart') || has('other_meds'))))
  return { stop, doctor, patterns, styles }
}

/** Nobody is sent below this; a little above the limit of underweight, 18.5. */
export const LEAST_BMI = 20
export const leastKg = (heightCm: number): number => Math.ceil(LEAST_BMI * (heightCm / 100) ** 2)
/** A first goal worth having: 7 % less already helps blood pressure and blood sugar, and it can be reached. */
export const firstGoal = (kg: number, heightCm: number): number => Math.max(leastKg(heightCm), Math.round(kg * 0.93))

// ---------------------------------------------------------------- the weeks

/** After this many weeks of losing comes one at maintenance: a rest for the head as much as for the body. */
export const LOSE_WEEKS = 8
/** And after the goal some weeks to hold it, because keeping it is the harder part. */
export const HOLD_WEEKS = 8

export const weekOf = (startedAt: number, now: number): number => Math.max(0, Math.floor((dayStart(now) - dayStart(startedAt)) / 86_400_000 / 7 + 1e-6))
/** Losing or having a break, by the week; `reachedAt` is set once the trend is at the goal. */
export function phaseOf(startedAt: number, reachedAt: number | null, now: number): Phase {
  if (reachedAt !== null) return 'hold'
  return weekOf(startedAt, now) % (LOSE_WEEKS + 1) === LOSE_WEEKS ? 'break' : 'lose'
}

export interface Forecast { points: { week: number; kg: number; phase: Phase }[]; /** Weeks to the goal if everything goes to plan, and if three days in ten do not. */ weeks: number | null; slow: number | null }
/** Week by week: a lighter body needs less, so the same plan loses less and less. */
export function forecast(profile: Profile, goalKg: number): Forecast {
  const run = (share: number): { points: Forecast['points']; weeks: number | null } => {
    let kg = profile.weightKg
    const points: Forecast['points'] = [{ week: 0, kg, phase: 'lose' }]
    for (let w = 0; w < 156; w++) {
      const phase: Phase = w % (LOSE_WEEKS + 1) === LOSE_WEEKS ? 'break' : 'lose'
      if (phase === 'lose') {
        const t = targets({ ...profile, weightKg: kg, goal: 'lose_fat' })
        if (!t.ok || t.value.weeklyChangeKg >= -0.02) return { points, weeks: null }
        // unrounded, or a small person would seem to stand still
        kg += (((t.value.calories - t.value.energy.totalKcal) * 7) / KCAL_PER_KG) * share
      }
      kg = Math.max(goalKg, kg)
      points.push({ week: w + 1, kg: Math.round(kg * 10) / 10, phase })
      if (kg <= goalKg) return { points, weeks: w + 1 }
    }
    return { points, weeks: null }
  }
  const good = run(1)
  return { ...good, slow: run(0.7).weeks }
}

// ---------------------------------------------------------------- the scales

export interface Weight { /** Midnight of the day. */ at: number; kg: number }
/**
 * The trend: a day's weight jumps by a kilo or two with water, salt and what is still in the gut.
 * Every new value counts for a quarter, more after a gap.
 */
export function trend(ws: readonly Weight[]): Weight[] {
  const out: Weight[] = []
  for (const w of [...ws].sort((a, b) => a.at - b.at)) {
    const last = out[out.length - 1]
    if (!last) { out.push({ ...w }); continue }
    const a = 1 - 0.75 ** Math.max(1, (w.at - last.at) / 86_400_000)
    out.push({ at: w.at, kg: last.kg + (w.kg - last.kg) * a })
  }
  return out
}
/** Kg per week by a straight line through the days since `from`; null without enough weighings. */
export function rate(ws: readonly Weight[], from: number): number | null {
  const x = ws.filter((w) => w.at >= from)
  if (x.length < 6) return null
  const days = (Math.max(...x.map((w) => w.at)) - Math.min(...x.map((w) => w.at))) / 86_400_000
  if (days < 12) return null
  const mt = x.reduce((a, w) => a + w.at, 0) / x.length, mk = x.reduce((a, w) => a + w.kg, 0) / x.length
  const up = x.reduce((a, w) => a + (w.at - mt) * (w.kg - mk), 0), down = x.reduce((a, w) => a + (w.at - mt) ** 2, 0)
  return down > 0 ? (up / down) * 7 * 86_400_000 : null
}

export type Correction = { k: 'wait'; /** Weighings still missing. */ need: number } | { k: 'fine'; rate: number } | { k: 'less'; by: number; rate: number } | { k: 'more'; by: number; rate: number } | { k: 'floor'; rate: number }
export interface CorrectIn { profile: Profile; weights: readonly Weight[]; startedAt: number; style: StyleId; shift: number; shiftAt: number | null; falling: boolean; now: number }
/**
 * What the scales say about the plan. Formulas miss a person's needs by 10 % or more; the scales
 * know better, but slowly. So: at least two weeks (three for women before the menopause, whose
 * water follows the cycle), half of the difference, at most 150 kcal a time and 400 in all.
 */
export function correct(x: CorrectIn): Correction {
  const span = x.profile.sex === 'female' && x.profile.age < 52 ? 28 : 14
  // The first ten days empty the glycogen stores and the water with them, more so with little carbohydrate.
  const settled = addDays(x.startedAt, STYLE[x.style].carbMax ? 14 : 7)
  const from = Math.max(settled, addDays(x.now, -span), x.shiftAt ? addDays(x.shiftAt, 3) : 0)
  const seen = x.weights.filter((w) => w.at >= from)
  const r = rate(seen, from)
  const long = seen.length ? (Math.max(...seen.map((w) => w.at)) - Math.min(...seen.map((w) => w.at))) / 86_400_000 : 0
  if (r === null || long < span - 3) return { k: 'wait', need: Math.max(1, 6 - seen.length) }
  const kg = x.profile.weightKg
  const want = PACE.lose_fat[x.profile.pace] * kg
  const off = r - want
  const step = Math.round(Math.min(150, Math.abs((off * KCAL_PER_KG) / 7) * 0.5) / 10) * 10
  // losing more than 1 % a week, or strength going with it: eat more, whatever the pace chosen
  if (r < -0.01 * kg || (x.falling && r < want * 0.8)) return { k: 'more', by: Math.min(Math.max(80, step), 400 - x.shift), rate: r }
  if (Math.abs(off) < Math.max(0.12, 0.0015 * kg) || step < 40) return { k: 'fine', rate: r }
  if (off < 0) return { k: 'more', by: Math.min(step, 400 - x.shift), rate: r }
  const t = targets({ ...x.profile, goal: 'lose_fat' })
  const room = t.ok ? t.value.calories + x.shift - t.value.floorKcal : 0
  const by = Math.min(step, room, 400 + x.shift)
  return by < 40 ? { k: 'floor', rate: r } : { k: 'less', by, rate: r }
}
