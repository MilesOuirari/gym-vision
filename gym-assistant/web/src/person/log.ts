/** Everything trained, newest first, in one list: what the coach looks back on. */
import type { MuscleId } from '../contracts/body'
import { persisted, useStore } from '../app/store'
import { hasMove, move } from '../moves/list'
import { isWeighted, machine } from '../train/machines'
import { thing } from '../train/things'
import type { Feel } from '../train/engine'

export type Kind = 'gym' | 'calisthenics' | 'home' | 'cardio'
export interface Did { id: string; /** Repetitions or seconds of each set, and the weight. */ sets: { n: number; kg: number }[]; feel?: Feel }
export interface Entry {
  at: number
  kind: Kind
  /** What the coach had planned, by its focus; absent for something of one's own. */
  focus?: string
  minutes: number
  kcal: number
  items: Did[]
  /** Seconds in each heart rate zone, 1 … 5, for cardio. */
  zones?: number[]
  /** How it was altogether. */
  feel?: Feel
}

const FEELS = ['easy', 'good', 'hard']
const KINDS = ['gym', 'calisthenics', 'home', 'cardio']
const fine = (n: unknown, hi: number): n is number => typeof n === 'number' && Number.isFinite(n) && n >= 0 && n <= hi
export const known = (id: unknown): id is string => typeof id === 'string' && (hasMove(id) || isWeighted(id))

export function validLog(v: unknown): Entry[] {
  if (!Array.isArray(v)) return []
  return v.flatMap((x: Partial<Entry>): Entry[] => {
    if (!x || !fine(x.at, 1e14) || !KINDS.includes(x.kind as string) || !fine(x.minutes, 1440) || !fine(x.kcal, 20_000)) return []
    const items = (Array.isArray(x.items) ? x.items : []).filter((d) => d && known(d.id) && Array.isArray(d.sets)).map((d) => ({
      id: d.id, sets: d.sets.filter((s) => s && fine(s.n, 7200) && fine(s.kg, 500)).slice(0, 20), feel: FEELS.includes(d.feel as string) ? d.feel : undefined,
    }))
    return [{
      at: x.at, kind: x.kind as Kind, focus: typeof x.focus === 'string' ? x.focus : undefined, minutes: x.minutes, kcal: x.kcal, items,
      zones: Array.isArray(x.zones) && x.zones.length === 5 && x.zones.every((z) => fine(z, 86_400)) ? x.zones : undefined,
      feel: FEELS.includes(x.feel as string) ? x.feel : undefined,
    }]
  }).sort((a, b) => b.at - a.at).slice(0, 400)
}

export const log = persisted<Entry[]>('gym.log.v1', [], validLog)
export const useLog = (): Entry[] => useStore(log)
export const note = (e: Entry): void => log.set((l) => validLog([e, ...l.filter((x) => x.at !== e.at)]))

// ---------------------------------------------------------------- days

const DAY = 86_400_000
/** Midnight of the day, on the phone's clock (also right when the clocks change). */
export const dayStart = (at: number): number => { const d = new Date(at); return new Date(d.getFullYear(), d.getMonth(), d.getDate()).getTime() }
export const addDays = (at: number, n: number): number => { const d = new Date(at); return new Date(d.getFullYear(), d.getMonth(), d.getDate() + n).getTime() }
export const mondayOf = (at: number): number => addDays(at, -((new Date(at).getDay() + 6) % 7))
/** 1 Monday … 7 Sunday. */
export const weekday = (at: number): number => ((new Date(at).getDay() + 6) % 7) + 1
export const within = (l: readonly Entry[], from: number, to: number): Entry[] => l.filter((e) => e.at >= from && e.at < to)

// ---------------------------------------------------------------- what it did to the body

const SHARE = [1, 0.7, 0.4]
/** Sets for each muscle: a full one for the main mover, part of one for those that help. */
export function setsPerMuscle(entries: readonly Entry[]): Partial<Record<MuscleId, number>> {
  const out: Partial<Record<MuscleId, number>> = {}
  for (const e of entries) for (const d of e.items) {
    const t = thing(d.id)
    if (t.job === 'warm' || t.job === 'cardio') continue
    t.main.forEach((m, i) => { out[m] = (out[m] ?? 0) + d.sets.length * (SHARE[i] ?? 0.3) })
  }
  return out
}

/** Half of the tiredness of a muscle is gone after so long. */
const HALF_LIFE = 30 * 3_600_000
/**
 * How tired each muscle still is, 0 … 1: every set adds, hard ones more, and it fades. A rule of
 * thumb for spreading the work over the week, not a measurement.
 */
export function tired(entries: readonly Entry[], now: number): Partial<Record<MuscleId, number>> {
  const out: Partial<Record<MuscleId, number>> = {}
  for (const e of entries) {
    const age = now - e.at
    if (age < 0 || age > 7 * DAY) continue
    const left = 0.5 ** (age / HALF_LIFE)
    const add = (m: MuscleId, v: number): void => { out[m] = Math.min(1, (out[m] ?? 0) + v * left) }
    if (e.kind === 'cardio') {
      const effort = e.zones ? (e.zones[3] + e.zones[4]) / 60 * 0.03 + (e.zones[1] + e.zones[2]) / 60 * 0.008 : e.minutes * 0.01
      for (const m of ['quads', 'hamstrings', 'calves', 'glutes'] as const) add(m, Math.min(0.7, effort))
    }
    for (const d of e.items) {
      const t = thing(d.id)
      if (t.job === 'warm' || t.job === 'cardio') continue
      const each = d.feel === 'hard' ? 0.17 : d.feel === 'easy' ? 0.08 : 0.12
      t.main.forEach((m, i) => add(m, d.sets.length * each * (SHARE[i] ?? 0.3)))
    }
  }
  return out
}

/** The last time something was done, and how; undefined if never. */
export function lastOf(l: readonly Entry[], id: string): { at: number; did: Did } | undefined {
  for (const e of l) { const did = e.items.find((d) => d.id === id && d.sets.length); if (did) return { at: e.at, did } }
  return undefined
}

/** Energy, kcal, with what the body burns at rest included, as watches count it. */
export const kcalOf = (met: number, seconds: number, kg: number): number => (met * kg * seconds) / 3600
/** About how far the weight travels in one repetition, metres. */
const TRAVEL: Readonly<Record<string, number>> = { legs: 0.4, hams: 0.4, push: 0.4, pull: 0.5, core: 0.25 }
const REP_S = 3.7
/** Standing, bracing and breathing hard during a set, before anything is lifted. */
const BRACED = 3
/** Of the energy a muscle uses, about a fifth ends up in the weight; letting it down costs a little more. */
const YIELD = 0.18

/**
 * What one set costs, kcal. With a weight: holding oneself plus the work done on it (weight × way),
 * without one the activity's own value. An estimate: people differ by a third either way. Checked
 * against the 2024 Adult Compendium (weight training 3.5 MET, squats 5, breaks included).
 */
export function kcalOfSet(id: string, set: { n: number; kg: number }, bodyKg: number): number {
  const t = thing(id)
  const sides = t.sides ? 2 : 1
  const seconds = (t.unit === 'secs' ? set.n : set.n * REP_S) * sides
  if (!isWeighted(id)) return kcalOf(hasMove(id) ? move(id).met : 5, seconds, bodyKg)
  const x = machine(id)
  const moved = set.kg * (x.pair ? 2 : 1) + bodyKg * (x.body ?? 0)
  return kcalOf(BRACED, seconds, bodyKg) + (moved * 9.81 * (TRAVEL[x.job] ?? 0.4) * set.n * sides) / 4184 / YIELD
}
export function kcalOfItems(items: readonly Did[], minutes: number, kg: number): number {
  let work = 0, sum = 0
  for (const d of items) {
    const t = thing(d.id)
    work += d.sets.reduce((a, x) => a + (t.unit === 'secs' ? x.n : x.n * REP_S) * (t.sides ? 2 : 1), 0)
    sum += d.sets.reduce((a, x) => a + kcalOfSet(d.id, x, kg), 0)
  }
  // between the sets one stands and walks about; after heavy ones the body is still catching up
  const between = items.some((d) => isWeighted(d.id)) ? 2.5 : 2
  return Math.round(sum + kcalOf(between, Math.max(0, minutes * 60 - work), kg))
}
