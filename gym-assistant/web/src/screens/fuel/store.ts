import type { Profile } from '../../contracts/nutrition'
import { checkProfile } from '../../nutrition'
import type { DayPlan, LogEntry, Region } from '../../nutrition'

export interface DayLog {
  entries: LogEntry[]
  /** Indexes of planned meals the person has logged. */
  done: number[]
}

export interface Stored {
  v: 1
  profile: Profile | null
  region: Region
  seed: number
  plan: DayPlan | null
  /** Day and circumstances the plan was made for, while a programme runs. */
  planFor?: string
  logs: Record<string, DayLog>
}

export const KEY = 'fuel.v1'
const KEEP_DAYS = 14

export const EMPTY: Stored = { v: 1, profile: null, region: 'any', seed: 1, plan: null, logs: {} }

type Storage = Pick<Globals, 'getItem' | 'setItem'>
interface Globals {
  getItem(k: string): string | null
  setItem(k: string, v: string): void
}

function isLog(x: unknown): x is DayLog {
  const l = x as DayLog
  return !!l && Array.isArray(l.entries) && Array.isArray(l.done) && l.entries.every((e) => e && typeof e.foodId === 'string' && Number.isFinite(e.kcal) && Number.isFinite(e.grams))
}

/** Reads the saved state. Anything damaged or unexpected falls back to a clean value, never a throw. */
export function parseStored(raw: string | null): Stored {
  if (!raw) return { ...EMPTY, logs: {} }
  try {
    const j = JSON.parse(raw) as Partial<Stored>
    const profile = j.profile && checkProfile(j.profile).ok ? j.profile : null
    const logs: Record<string, DayLog> = {}
    for (const [k, v] of Object.entries(j.logs ?? {})) if (/^\d{4}-\d{2}-\d{2}$/.test(k) && isLog(v)) logs[k] = v
    const plan = profile && j.plan && Array.isArray(j.plan.meals) && j.plan.meals.length > 0 ? j.plan : null
    const region: Region = j.region === 'tunisia' || j.region === 'germany' ? j.region : 'any'
    return { v: 1, profile, region, seed: Number.isInteger(j.seed) ? (j.seed as number) : 1, plan, ...(typeof j.planFor === 'string' ? { planFor: j.planFor } : {}), logs }
  } catch {
    return { ...EMPTY, logs: {} }
  }
}

export function serialize(s: Stored): string {
  const keys = Object.keys(s.logs).sort().slice(-KEEP_DAYS)
  const logs: Record<string, DayLog> = {}
  for (const k of keys) logs[k] = s.logs[k]
  return JSON.stringify({ ...s, logs })
}

export function load(storage: Storage | undefined = safeStorage()): Stored {
  try {
    return parseStored(storage ? storage.getItem(KEY) : null)
  } catch {
    return { ...EMPTY, logs: {} }
  }
}

export function save(s: Stored, storage: Storage | undefined = safeStorage()): void {
  try {
    storage?.setItem(KEY, serialize(s))
  } catch {
    /* storage full or blocked: the screen keeps working for this session */
  }
}

function safeStorage(): Storage | undefined {
  try {
    return typeof localStorage === 'undefined' ? undefined : localStorage
  } catch {
    return undefined
  }
}

/** The food of the days on which enough was logged to say anything. */
export function eatenItems(logs: Record<string, DayLog>): { items: { foodId: string; grams: number }[]; days: number } {
  const good = Object.keys(logs).sort().slice(-7).map((k) => logs[k].entries).filter((e) => e.reduce((a, y) => a + y.kcal, 0) >= 900)
  return { items: good.flat(), days: good.length }
}

