/**
 * The day, solved: every step of it with its time, and the one that is next. Nothing here is chosen by
 * a language model; each rule can be read, and each step carries its reason.
 */
import { persisted, useStore } from '../app/store'
import { diet, weights } from '../diet/store'
import { dayStart, type Entry } from './log'
import type { TodaysFood } from './plate'
import type { Today } from './use'

export type StepKind = 'weigh' | 'meal' | 'train' | 'rest' | 'sleep'
export type Why = 'now_time' | 'any_time' | 'late' | 'before_training' | 'after_training' | 'meal_time' | 'meal_soon' | 'low_day' | 'weigh' | 'grow' | 'night' | 'rest'
export interface DayStep {
  id: string
  kind: StepKind
  /** Minutes after midnight. */
  at: number
  state: 'done' | 'now' | 'ahead' | 'missed'
  why: Why
  /** Index of the plate. */
  meal?: number
  /** Minutes, when it has to be shorter than planned. */
  short?: number
}
export interface Solved { steps: DayStep[]; next: DayStep }

export const SHORT = 15
const EARLY = 20, LATE = 90
const NIGHT = 23 * 60, DAWN = 4 * 60
/** From here on a full session would cost sleep. */
const TOO_LATE = 21 * 60, NO_MORE = 22 * 60 + 15

/** When this person usually starts: what was said, what the last weeks show, what the food programme was told, or six in the evening. */
export function usualStart(said: number | null, log: readonly Entry[], told: number | undefined, now: number): number {
  if (said !== null) return said
  const starts = log.filter((e) => e.focus && now - e.at < 28 * 86_400_000).map((e) => { const d = new Date(e.at - e.minutes * 60_000); return d.getHours() * 60 + d.getMinutes() }).sort((a, b) => a - b)
  if (starts.length >= 3) return Math.round(starts[Math.floor(starts.length / 2)] / 15) * 15
  return told ?? 1080
}

export interface Given { minute: number; trainAt: number; trains: boolean; trained: boolean; lasts: number; food: TodaysFood | null; weigh: boolean; skipped: readonly string[] }

export function solveDay(g: Given): Solved {
  const { minute: m } = g
  const out = (id: string): boolean => g.skipped.includes(id)
  const steps: DayStep[] = []
  const plates = g.food?.plates ?? []
  const night = m >= NIGHT || m < DAWN
  const trainEnd = g.trainAt + g.lasts
  if (g.weigh) steps.push({ id: 'weigh', kind: 'weigh', at: Math.min(plates[0]?.at ?? 450, 450) - 10, state: out('weigh') || m > 11 * 60 || plates.some((p) => p.eaten) ? 'missed' : 'ahead', why: 'weigh' })
  for (const p of plates) {
    const id = `meal${p.index}`
    const why: Why = g.food!.low ? 'low_day' : (g.trained || (g.trains && m <= g.trainAt + 60)) && p.at >= trainEnd - 5 && p.at <= trainEnd + 150 ? 'after_training' : g.trains && p.at <= g.trainAt && g.trainAt - p.at <= 210 ? 'before_training' : 'meal_time'
    steps.push({ id, kind: 'meal', at: p.at, meal: p.index, state: p.eaten ? 'done' : out(id) || m > p.at + LATE ? 'missed' : 'ahead', why })
  }
  if (g.trained) steps.push({ id: 'train', kind: 'train', at: g.trainAt, state: 'done', why: 'now_time' })
  else if (g.trains) steps.push({ id: 'train', kind: 'train', at: g.trainAt, state: out('train') || m > NO_MORE ? 'missed' : 'ahead', why: m >= TOO_LATE ? 'late' : m >= g.trainAt - 45 ? 'now_time' : 'any_time', ...(m >= TOO_LATE && g.lasts > SHORT ? { short: SHORT } : {}) })
  else steps.push({ id: 'rest', kind: 'rest', at: 720, state: 'done', why: 'rest' })
  steps.push({ id: 'sleep', kind: 'sleep', at: NIGHT - 30, state: 'ahead', why: g.trained ? 'grow' : 'night' })
  steps.sort((a, b) => a.at - b.at)

  const open = (k: StepKind): DayStep[] => steps.filter((s) => s.kind === k && s.state === 'ahead')
  const sleep = steps.find((s) => s.kind === 'sleep')!
  const train = open('train')[0]
  const due = open('meal').filter((s) => m >= s.at - EARLY && m <= s.at + LATE)
  const ahead = open('meal')
  let next: DayStep
  if (night && !due.length) next = sleep
  else if (open('weigh').length && m >= DAWN) next = open('weigh')[0]
  // around its time training goes first; the meal that is due then comes right after it
  else if (train && m >= g.trainAt - 30 && m <= g.trainAt + 60) next = train
  else if (due.length && g.food!.used) next = due[0]
  else if (train) next = train
  else if (ahead.length && g.food!.used) next = { ...ahead[0], why: ahead[0].why === 'meal_time' ? 'meal_soon' : ahead[0].why }
  else if (m >= 20 * 60) next = sleep
  else next = steps.find((s) => s.kind === 'rest') ?? sleep
  const now = next
  return { steps: steps.map((s) => (s.id === now.id && s.state !== 'done' ? { ...s, why: now.why, state: 'now' } : s)), next: now }
}

// ---------------------------------------------------------------- with what the phone knows

interface Skipped { day: number; ids: string[] }
const skippedStore = persisted<Skipped | null>('gym.skipped.v1', null, (v) => { const o = v as Skipped | null; return o && typeof o.day === 'number' && Array.isArray(o.ids) ? { day: o.day, ids: o.ids.filter((x) => typeof x === 'string').slice(0, 12) } : null })
/** "Not now": the step goes, and the next one takes its place. */
export const skip = (id: string, now = Date.now()): void => skippedStore.set((s) => ({ day: dayStart(now), ids: [...(s && s.day === dayStart(now) ? s.ids : []), id] }))
export const useSkipped = (): readonly string[] => { const s = useStore(skippedStore); return s && s.day === dayStart(Date.now()) ? s.ids : NONE }
const NONE: readonly string[] = []

/** The scales are asked for every other day, and only while a programme runs. */
export const weighDue = (now: number): boolean => { const d = diet.get(); const w = weights.get(); return !!d && (!w.length || dayStart(now) - w[w.length - 1].at >= 2 * 86_400_000 - 7_200_000) }

export function solve(t: Today, food: TodaysFood | null, skipped: readonly string[], now = Date.now()): Solved {
  const d = new Date(now)
  const last = t.week.today.done[0]
  const began = last ? new Date(last.at - last.minutes * 60_000) : null
  return solveDay({
    minute: d.getHours() * 60 + d.getMinutes(), trainAt: began ? began.getHours() * 60 + began.getMinutes() : usualStart(t.person.trainAt, t.log, diet.get()?.trainAt, now),
    trains: !!(t.session || t.cardio) && !last, trained: !!last, lasts: last ? Math.round(last.minutes) : t.lasts, food, weigh: weighDue(now), skipped,
  })
}
