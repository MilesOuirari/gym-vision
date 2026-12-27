/**
 * The spotter's memory, on the phone only: what goes into a heavy set (the weight, the goal, the
 * person's height and earlier sets) and what comes out of it (how many were left, the next weight).
 *
 * The camera reads the speed of every lift and estimates how many were left. The person can say it
 * better, and each answer teaches it the speed at which this person has nothing left.
 */
import type { SetRecord, SpotBook, SpotLift, SpotRecord } from '../contracts/bridge'
import type { Lang } from '../contracts/catalogue'
import { type Settings, settings } from '../app/settings'
import { persisted, useStore } from '../app/store'
import { bridge } from '../native/bridge'
import { type Person, person, personOr } from '../person/person'
import type { Memory } from '../train/engine'
import { below, bestOf, firstTry, grainOf, guess, type Lifter, MORE, share, spare, UP } from '../train/finding'
import { machine } from '../train/machines'
import { memory } from '../train/memory'
import { lifterOf } from '../train/lifter'
import { spotWords } from './words'

/** The lifts of each exercise the spotter watches, the usual one first. 'body' is without a weight. */
export const LIFTS: Record<string, readonly string[]> = {
  SQUAT: ['back_squat', 'smith_squat', 'body'],
  DEADLIFT: ['deadlift', 'romanian_deadlift', 'trap_bar_deadlift'],
  SHOULDER_PRESS: ['seated_dumbbell_press', 'barbell_shoulder_press'],
}
const GOAL = 8

export interface Seen {
  /** SetRecord.finishedAt. */
  at: number
  lift: string
  load: number
  goal: number
  reps: number
  speeds: Array<number | null>
  scaled: boolean
  /** One of MORE; null until the person has said it. */
  more: number | null
  /** The training memory before this set, so that a changed answer starts from there again. */
  before: Memory | null
}
export interface SpotMemory {
  /** By exercise: the lift used last. */
  chosen: Record<string, string>
  /** By exercise, newest first. */
  sets: Record<string, Seen[]>
}

const num = (n: unknown, least: number, most: number): n is number => typeof n === 'number' && Number.isFinite(n) && n >= least && n <= most
function validSeen(v: unknown): Seen | null {
  const s = (v && typeof v === 'object' ? v : {}) as Partial<Seen>
  if (!num(s.at, 0, 1e14) || typeof s.lift !== 'string' || !num(s.load, 0, 500) || !num(s.reps, 0, 200) || !Array.isArray(s.speeds)) return null
  const b = s.before
  return {
    at: s.at, lift: s.lift, load: s.load, goal: num(s.goal, 1, 30) ? s.goal : GOAL, reps: s.reps, scaled: s.scaled === true,
    speeds: s.speeds.slice(0, 40).map((x) => (num(x, 0.03, 2.5) ? x : null)),
    more: (MORE as readonly unknown[]).includes(s.more) ? s.more as number : null,
    before: b && num(b.load, 0, 500) && num(b.reps, 1, 30) ? { load: b.load, reps: b.reps } : null,
  }
}
export function validSpots(v: unknown): SpotMemory {
  const o = (v && typeof v === 'object' ? v : {}) as Partial<SpotMemory>
  const out: SpotMemory = { chosen: {}, sets: {} }
  for (const [exercise, lifts] of Object.entries(LIFTS)) {
    const c = o.chosen?.[exercise]
    if (c && lifts.includes(c)) out.chosen[exercise] = c
    const list = o.sets?.[exercise]
    if (Array.isArray(list)) out.sets[exercise] = list.map(validSeen).filter((s): s is Seen => !!s).slice(0, 12)
  }
  return out
}
export const spots = persisted<SpotMemory>('gym.spot.v1', { chosen: {}, sets: {} }, validSpots)
export const useSpots = (): SpotMemory => useStore(spots)

// ---------------------------------------------------------------- before the set

/** Only a height the person has given is one. */
const heightOf = (p: Person | null): number => (p?.asked ? p.basics.heightCm : 0)

function liftFor(id: string, lifter: Lifter, lang: Lang): SpotLift {
  const name = spotWords(lang)(id as 'body')
  if (id === 'body') return { id, name, load: 0, step: 2.5, least: 2.5, reps: 12, best: 0 }
  const known = memory.get().machines[id]
  const grain = grainOf(id)
  if (known && !known.pins && known.load > 0) return { id, name, load: known.load, ...grain, reps: known.reps, best: Math.round(bestOf(known.load, known.reps + spare(lifter)) * 10) / 10 }
  // Never done before: light, as in "Find your weight".
  return { id, name, load: firstTry(guess(machine(id), lifter, memory.get().machines), lifter, grain), ...grain, reps: GOAL, best: 0 }
}

export function spotBook(p: Person | null = person(), s: Settings = settings.get(), seen: SpotMemory = spots.get()): SpotBook {
  const who = p ?? personOr()
  const lifter = lifterOf(who)
  const heightCm = heightOf(p)
  return {
    heightCm, reserve: spare(lifter), pounds: s.units === 'lb',
    sets: Object.fromEntries(Object.entries(LIFTS).map(([exercise, ids]) => [exercise, {
      lifts: ids.map((id) => liftFor(id, lifter, s.lang)),
      chosen: Math.max(0, ids.indexOf(seen.chosen[exercise] ?? '')),
      past: (seen.sets[exercise] ?? []).filter((x) => x.more !== null && x.scaled === heightCm > 0).map((x) => ({ speeds: x.speeds, left: Math.round(x.more!) })),
    }])),
  }
}

/** Opens the camera coach, with everything the spotter should know. */
export const startCoaching = (exercise: string): void => bridge.startCoaching(exercise, JSON.stringify(spotBook()))

// ---------------------------------------------------------------- after the set

export type Why = 'up' | 'same' | 'down' | 'form' | 'warm' | 'heavy'
export interface Next { load: number; reps: number; why: Why }

/** Of MORE, the one that is closest. */
export const answerFor = (left: number): number => MORE.reduce<number>((a, b) => (Math.abs(b - left) < Math.abs(a - left) ? b : a), MORE[0])

/** Below this share of the usual weight a set is a warm-up, and says nothing about the next one. */
const WARM = 0.8
/** Fewer clean repetitions than this, and more weight would only make them worse. */
const CLEAN = 0.6

/** The weight for the next set; null without one, or when nothing is known about how many were left. */
export function nextLoad(r: SetRecord, more: number | null, before: Memory | null): Next | null {
  const s = r.spot
  const id = s?.lift ?? ''
  if (!s || !(s.load > 0) || !id || id === 'body' || !r.reps.length) return null
  const reps = s.goal || GOAL
  if (before && !before.pins && s.load < before.load * WARM && !s.failed) return { load: before.load, reps: before.reps, why: 'warm' }
  const left = s.failed ? 0 : more ?? s.left[1] ?? null
  if (left === null) return null
  const grain = grainOf(id)
  // What is far away is a guess: one step at a time, as with the test sets.
  const work = Math.min(below(bestOf(s.load, r.reps.length + left) * share(reps + s.reserve), grain), Math.max(below(s.load * UP.far, grain), s.load + grain.step))
  if (s.failed) return { load: Math.max(grain.least, Math.min(work, s.load - grain.step)), reps, why: 'heavy' }
  if (work > s.load && r.goodReps < r.reps.length * CLEAN) return { load: s.load, reps, why: 'form' }
  // A weight between two steps of the plates stays what it is.
  if (Math.abs(work - s.load) < grain.step) return { load: s.load, reps, why: 'same' }
  return { load: work, reps, why: work > s.load ? 'up' : 'down' }
}

/** Keeps what a set has shown, and hands the next weight to the training memory. The same set twice changes nothing. */
export function learn(r: SetRecord, more?: number): void {
  const s = r.spot
  if (!s || !LIFTS[r.exercise]) return
  const list = spots.get().sets[r.exercise] ?? []
  const old = list.find((x) => x.at === r.finishedAt)
  const known = s.lift && s.lift !== 'body' ? memory.get().machines[s.lift] : undefined
  const entry: Seen = {
    at: r.finishedAt, lift: s.lift, load: s.load, goal: s.goal || GOAL, reps: r.reps.length, speeds: s.speeds, scaled: s.scaled,
    more: s.failed ? 0 : more ?? old?.more ?? null,
    before: old ? old.before : known ? { load: known.load, reps: known.reps, ...(known.pins ? { pins: true } : {}) } : null,
  }
  const rest = list.filter((x) => x !== old)
  const newest = rest.every((x) => x.at < entry.at)
  spots.set((m) => ({
    chosen: newest && s.lift ? { ...m.chosen, [r.exercise]: s.lift } : m.chosen,
    sets: { ...m.sets, [r.exercise]: [entry, ...rest].sort((a, b) => b.at - a.at).slice(0, 12) },
  }))
  // An answer to an older set must not undo what later ones have shown.
  if (!newest) return
  const next = nextLoad(r, entry.more, entry.before)
  if (next) memory.set((m) => ({ ...m, machines: { ...m.machines, [s.lift]: { load: next.load, reps: next.reps } } }))
}

export const seenOf = (r: SetRecord, m: SpotMemory): Seen | undefined => m.sets[r.exercise]?.find((x) => x.at === r.finishedAt)

/** How much slower the last repetition was than the best one, 0 … 1. */
export function lost(s: SpotRecord): number {
  const read = s.speeds.filter((x): x is number => x !== null)
  const last = s.speeds.at(-1)
  return read.length < 2 || last == null ? 0 : Math.max(0, 1 - last / Math.max(...read))
}
