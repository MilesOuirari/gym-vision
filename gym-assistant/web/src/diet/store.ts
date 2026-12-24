/** The programme as the person set it up, and what the scales said. On the phone only. */
import { persisted, useStore } from '../app/store'
import { dayStart } from '../person/log'
import { person, savePerson } from '../person/person'
import { isStyle, type StyleId } from '../nutrition/styles'
import { load as loadFuel, save as saveFuel } from '../screens/fuel/store'
import { isPattern, type PatternId } from './fasting'
import type { Taking } from './micros'
import { HEALTH, type Health, trend, type Weight } from './programme'

export interface Diet {
  v: 1
  startedAt: number
  startKg: number
  goalKg: number
  /** When the trend first reached the goal. */
  reachedAt: number | null
  style: StyleId
  pattern: PatternId
  /** First meal, minutes after midnight. */
  open: number
  /** When training usually starts. */
  trainAt: number
  /** Dawn and sunset, for Ramadan. */
  sun: { fajr: number; maghrib: number }
  health: Health[]
  /** Kcal a day the scales have asked for, and since when. */
  shift: number
  shiftAt: number | null
}
const num = (v: unknown, lo: number, hi: number, or: number): number => (typeof v === 'number' && Number.isFinite(v) ? Math.min(hi, Math.max(lo, v)) : or)
const time = (v: unknown): number | null => (typeof v === 'number' && Number.isFinite(v) && v > 0 ? v : null)

export function validDiet(v: unknown): Diet | null {
  const o = v as Partial<Diet> | null
  if (!o || typeof o !== 'object' || o.v !== 1 || !time(o.startedAt)) return null
  return {
    v: 1, startedAt: o.startedAt!, startKg: num(o.startKg, 30, 300, 80), goalKg: num(o.goalKg, 30, 300, 75), reachedAt: time(o.reachedAt),
    style: isStyle(o.style) ? o.style : 'balanced', pattern: isPattern(o.pattern) ? o.pattern : 'none',
    open: num(o.open, 300, 960, 480), trainAt: num(o.trainAt, 0, 1439, 1080),
    sun: { fajr: num(o.sun?.fajr, 120, 480, 330), maghrib: num(o.sun?.maghrib, 900, 1380, 1110) },
    health: Array.isArray(o.health) ? HEALTH.filter((h) => o.health!.includes(h)) : [],
    shift: num(o.shift, -400, 400, 0), shiftAt: time(o.shiftAt),
  }
}
export const diet = persisted<Diet | null>('gym.diet.v1', null, validDiet)
export const useDiet = (): Diet | null => useStore(diet)

export const weights = persisted<Weight[]>('gym.weights.v1', [], (v) => (Array.isArray(v) ? v : [])
  .filter((w): w is Weight => !!w && typeof w.at === 'number' && Number.isFinite(w.at) && typeof w.kg === 'number' && w.kg >= 30 && w.kg <= 300).sort((a, b) => a.at - b.at).slice(-730))
export const useWeights = (): Weight[] => useStore(weights)

export const taking = persisted<Taking[]>('gym.taking.v1', [], (v) => (Array.isArray(v) ? v : []).filter((t): t is Taking => !!t && typeof t.id === 'string' && typeof t.amount === 'number' && Number.isFinite(t.amount) && t.amount >= 0).slice(0, 40))
export const useTaking = (): Taking[] => useStore(taking)

/** The body weight everything is worked out with: the trend, not the jumpy number of the day. */
export function weigh(kg: number, now = Date.now()): void {
  const at = dayStart(now)
  weights.set((l) => [...l.filter((w) => w.at !== at), { at, kg }].sort((a, b) => a.at - b.at))
  const t = trend(weights.get())
  const smooth = Math.round(t[t.length - 1].kg * 10) / 10
  const p = person()
  if (p) savePerson({ ...p, basics: { ...p.basics, weightKg: smooth } })
  const f = loadFuel()
  if (f.profile && f.profile.weightKg !== smooth) saveFuel({ ...f, profile: { ...f.profile, weightKg: smooth }, plan: null })
  const d = diet.get()
  if (d && d.reachedAt === null && smooth <= d.goalKg) diet.set({ ...d, reachedAt: now })
}
