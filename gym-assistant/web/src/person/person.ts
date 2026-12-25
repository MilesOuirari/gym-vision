/**
 * Who is training: what they want, when and where they can train, what they have, what hurts,
 * and what they can already do. Kept on the phone only.
 *
 * Sex, age, height and weight are the same people-numbers the nutrition side uses. They are
 * entered once: `savePerson` writes them there too when a nutrition profile exists, and
 * `person()` reads them from there, so the two can never disagree.
 */
import type { Profile } from '../contracts/nutrition'
import { persisted, useStore } from '../app/store'
import { SKILLS, type SkillId, stateOf } from '../moves/ladders'
import { hasMove, move } from '../moves/list'
import type { Job, Need } from '../moves/types'
import { load as loadFuel, save as saveFuel } from '../screens/fuel/store'
import { type BodyPart, type Kit, KITS } from '../train/machines'

export type Place = 'gym' | 'home' | 'park'
export const PLACES: readonly Place[] = ['gym', 'home', 'park']
export type Aim = 'muscle' | 'strength' | 'fat' | 'endurance' | 'skills' | 'health'
export const AIMS: readonly Aim[] = ['muscle', 'strength', 'fat', 'endurance', 'skills', 'health']
export type Since = 'new' | 'some' | 'years'
export type Basics = Pick<Profile, 'sex' | 'age' | 'heightCm' | 'weightKg'>
/** The best single set of each, as the person says or has just tried: push-ups, pull-ups, squats, seconds of plank. */
export interface Best { push: number; pull: number; squat: number; plank: number }

export interface Person {
  v: 1
  name: string
  basics: Basics
  /** One or two, the more important first. */
  aims: Aim[]
  skill: SkillId | null
  since: Since
  /** Weekdays, 1 Monday … 7 Sunday. */
  days: number[]
  minutes: number
  places: Place[]
  /** What there is at home. */
  gear: Need[]
  /** What to train with in the gym. */
  kits: Kit[]
  /** No jumping at home. */
  quiet: boolean
  sore: BodyPart[]
  /** Said yes to one of the health questions: gentle work only, and a doctor's word first. */
  care: boolean
  /** Beats per minute lying still; null if never measured. */
  pulse: number | null
  best: Best
  /** Calisthenics rungs passed. */
  passed: string[]
  /** Where the walk-to-run ladder stands, 0 … (cardio/plan.ts). */
  runStep: number
  since_at: number
  /** Movements and machines this person does not want, by id. */
  never: string[]
  /** Days without training, by their midnight: travel, an illness, a day that does not work. */
  off: number[]
  /** When training usually starts, minutes after midnight; null: learnt from the log. */
  trainAt: number | null
  /** The questions have been answered; until then these are only assumptions. */
  asked: boolean
}

/** A home has walls, a chair and a table; the rest is asked. */
export const HOME_ALWAYS: readonly Need[] = ['wall', 'chair', 'table']
export const GEAR: readonly Need[] = ['bar', 'band', 'dumbbells', 'backpack', 'rope', 'parallettes', 'rings', 'anchor']
const PARK: readonly Need[] = ['bar', 'low_bar', 'dip_bars', 'parallettes', 'chair', 'wall', 'pole', 'outdoors']
export const gearAt = (p: Person, place: Place): Need[] =>
  place === 'park' ? [...PARK] : place === 'home' ? [...new Set([...HOME_ALWAYS, ...p.gear])] : [...PARK.filter((n) => n !== 'outdoors'), 'dumbbells', 'anchor', 'band']

export const FRESH: Person = {
  v: 1, name: '', basics: { sex: 'male', age: 30, heightCm: 175, weightKg: 75 }, aims: ['health'], skill: null, since: 'new',
  days: [1, 3, 5], minutes: 30, places: ['home'], gear: [], kits: [...KITS], quiet: false, sore: [], care: false, pulse: null,
  best: { push: 5, pull: 0, squat: 15, plank: 20 }, passed: [], runStep: 0, since_at: 0, never: [], off: [], trainAt: null, asked: false,
}

const PARTS: readonly BodyPart[] = ['knee', 'back', 'shoulder', 'elbow', 'wrist', 'neck', 'hip', 'ankle']
const num = (v: unknown, lo: number, hi: number, or: number): number => (typeof v === 'number' && Number.isFinite(v) ? Math.min(hi, Math.max(lo, v)) : or)
const some = <T,>(v: unknown, of: readonly T[]): T[] => (Array.isArray(v) ? [...new Set(v.filter((x): x is T => of.includes(x as T)))] : [])

/** Anything damaged falls back to a sensible value; null if there is no profile at all. */
export function validPerson(v: unknown): Person | null {
  if (!v || typeof v !== 'object') return null
  const o = v as Partial<Person>
  if (o.v !== 1) return null
  const b = (o.basics ?? {}) as Partial<Basics>
  const best = (o.best ?? {}) as Partial<Best>
  const aims = some(o.aims, AIMS).slice(0, 2)
  const places = some(o.places, PLACES)
  const days = some(o.days, [1, 2, 3, 4, 5, 6, 7]).sort()
  return {
    v: 1,
    name: typeof o.name === 'string' ? o.name.slice(0, 24) : '',
    basics: { sex: b.sex === 'female' ? 'female' : 'male', age: Math.round(num(b.age, 14, 90, 30)), heightCm: num(b.heightCm, 130, 220, 175), weightKg: num(b.weightKg, 35, 220, 75) },
    aims: aims.length ? aims : ['health'],
    skill: SKILLS.includes(o.skill as SkillId) ? (o.skill as SkillId) : null,
    since: o.since === 'some' || o.since === 'years' ? o.since : 'new',
    days: days.length ? days : [1, 3, 5],
    minutes: Math.round(num(o.minutes, 10, 90, 30)),
    places: places.length ? places : ['home'],
    gear: some(o.gear, GEAR),
    kits: some(o.kits, KITS).length ? some(o.kits, KITS) : [...KITS],
    quiet: o.quiet === true,
    sore: some(o.sore, PARTS),
    care: o.care === true,
    pulse: typeof o.pulse === 'number' && o.pulse >= 30 && o.pulse <= 110 ? Math.round(o.pulse) : null,
    best: { push: Math.round(num(best.push, 0, 200, 5)), pull: Math.round(num(best.pull, 0, 60, 0)), squat: Math.round(num(best.squat, 0, 300, 15)), plank: Math.round(num(best.plank, 0, 900, 20)) },
    passed: Array.isArray(o.passed) ? [...new Set(o.passed.filter((x) => typeof x === 'string' && hasMove(x)))] : [],
    runStep: Math.round(num(o.runStep, 0, 40, 0)),
    since_at: num(o.since_at, 0, 1e14, 0),
    never: Array.isArray(o.never) ? [...new Set(o.never.filter((x): x is string => typeof x === 'string'))].slice(0, 60) : [],
    // days long past are of no use
    off: Array.isArray(o.off) ? [...new Set(o.off.filter((x) => typeof x === 'number' && x > Date.now() - 40 * 86_400_000))].sort((a, b) => a - b).slice(0, 120) : [],
    trainAt: typeof o.trainAt === 'number' && o.trainAt >= 0 && o.trainAt < 1440 ? Math.round(o.trainAt) : null,
    asked: o.asked === true,
  }
}

export const people = persisted<Person | null>('gym.person.v1', null, validPerson)

/** The person with the body numbers of the nutrition profile, where there is one. */
function withBasics(p: Person | null): Person | null {
  if (!p) return null
  const f = loadFuel().profile
  return f ? { ...p, basics: { sex: f.sex, age: f.age, heightCm: f.heightCm, weightKg: f.weightKg } } : p
}
let seen: { raw: Person | null; out: Person | null } | null = null
export function person(): Person | null {
  const raw = people.get()
  const out = withBasics(raw)
  if (seen && seen.raw === raw && JSON.stringify(seen.out?.basics) === JSON.stringify(out?.basics)) return seen.out
  seen = { raw, out }
  return out
}
export const usePerson = (): Person | null => { useStore(people); return person() }

export function savePerson(next: Person): void {
  people.set(validPerson(next))
  const fuel = loadFuel()
  if (!fuel.profile) return
  const profile: Profile = { ...fuel.profile, ...next.basics, trainingDays: next.days.length }
  if (JSON.stringify(profile) !== JSON.stringify(fuel.profile)) saveFuel({ ...fuel, profile, plan: null })
}
/** The person, or sensible assumptions about someone who has not said anything yet. */
export const personOr = (): Person => person() ?? FRESH
export const usePersonOr = (): Person => usePerson() ?? FRESH
export const change = (part: Partial<Person>): void => savePerson({ ...(person() ?? { ...FRESH, since_at: Date.now() }), ...part })

// ---------------------------------------------------------------- what they can do

/** Rungs that the numbers of the level check already cover. */
export function rungsFrom(b: Best, since: Since): string[] {
  const out: string[] = []
  const put = (ok: boolean, id: string): void => { if (ok) out.push(id) }
  put(b.push >= 1, 'wall_push_up'); put(b.push >= 3, 'incline_push_up'); put(b.push >= 6, 'knee_push_up'); put(b.push >= 15, 'push_up'); put(b.push >= 25, 'decline_push_up'); put(b.push >= 40, 'diamond_push_up')
  put(b.push >= 15, 'bench_dip')
  put(b.pull >= 1, 'dead_hang'); put(b.pull >= 1, 'scapular_pull_up'); put(b.pull >= 3, 'negative_pull_up'); put(b.pull >= 9, 'chin_up'); put(b.pull >= 12, 'pull_up')
  put(b.pull >= 3, 'table_row'); put(b.pull >= 8, 'inverted_row')
  put(b.squat >= 25, 'squat'); put(b.squat >= 50, 'split_squat')
  put(b.squat >= 20, 'glute_bridge')
  put(b.plank >= 30, 'dead_bug'); put(b.plank >= 90 && since !== 'new', 'hollow_hold')
  return out
}

/** The hardest movement of a job that is within reach: from what was passed, else from experience. */
export function levelIn(p: Person, job: Job): number {
  const passed = new Set(p.passed)
  const known = p.passed.filter((id) => hasMove(id) && move(id).job === job && stateOf(id, passed) === 'passed').map((id) => move(id).level)
  const base = p.since === 'new' ? 2 : p.since === 'some' ? 3 : 4
  const b = p.best
  const by: Partial<Record<Job, number>> = {
    push: b.push >= 25 ? 5 : b.push >= 12 ? 4 : b.push >= 4 ? 3 : b.push >= 1 ? 2 : 1,
    dip: b.push >= 25 ? 5 : b.push >= 12 ? 3 : 2,
    overhead: b.push >= 20 ? 5 : b.push >= 10 ? 4 : 2,
    pull: b.pull >= 8 ? 5 : b.pull >= 3 ? 4 : b.pull >= 1 ? 3 : 2,
    row: b.pull >= 3 ? 3 : 2,
    legs: b.squat >= 50 ? 5 : b.squat >= 30 ? 4 : b.squat >= 15 ? 2 : 1,
    hinge: b.squat >= 30 ? 3 : 2,
    core: b.plank >= 90 ? 5 : b.plank >= 45 ? 3 : b.plank >= 20 ? 2 : 1,
  }
  return Math.min(10, Math.max(by[job] ?? base, ...known.map((l) => l + 1)))
}

/** Tanaka, Monahan and Seals 2001; right for a group, ±10 beats for one person. */
export const maxPulse = (age: number): number => Math.round(208 - 0.7 * age)
/** Body mass index, the plain number. */
export const bmi = (b: Basics): number => b.weightKg / (b.heightCm / 100) ** 2
