/**
 * Everything the coach can change, for taking a change back. Only what that change touched goes back:
 * a workout done or a meal logged in the meantime stays.
 */
import { settings } from '../app/settings'
import type { Store } from '../app/store'
import { diet, taking, weights } from '../diet/store'
import { load, save, type Stored } from '../screens/fuel/store'
import { memory } from '../train/memory'
import { log } from './log'
import { people } from './person'
import { checkIn, own } from './week'

const food: Pick<Store<Stored>, 'get' | 'set'> = { get: load, set: (x) => save(x as Stored) }
const STORES = [people, own, checkIn, diet, weights, taking, settings, memory, log, food] as unknown as ReadonlyArray<Pick<Store<unknown>, 'get' | 'set'>>

const same = (a: unknown, b: unknown): boolean => a === b || JSON.stringify(a) === JSON.stringify(b)
const isObject = (x: unknown): x is Record<string, unknown> => !!x && typeof x === 'object' && !Array.isArray(x)

/** `now` with what changed from `before` to `after` put back. */
export function putBack(before: unknown, after: unknown, now: unknown): unknown {
  if (same(after, now)) return before
  if (isObject(before) && isObject(after) && isObject(now)) {
    const out: Record<string, unknown> = { ...now }
    for (const k of new Set([...Object.keys(before), ...Object.keys(after)])) if (!same(before[k], after[k])) { const v = putBack(before[k], after[k], now[k]); if (v === undefined) delete out[k]; else out[k] = v }
    return out
  }
  if (Array.isArray(before) && Array.isArray(after) && Array.isArray(now)) {
    const has = (l: unknown[], x: unknown): boolean => l.some((y) => same(x, y))
    return [...now.filter((x) => has(before, x) || !has(after, x)), ...before.filter((x) => !has(after, x) && !has(now, x))]
  }
  // it was changed again since: that is the newer wish
  return now
}

/** Does something and gives back how to undo it. */
export function undoable<T>(act: () => T): { result: T; undo: () => void; changed: boolean } {
  const before = STORES.map((s) => s.get())
  const result = act()
  const after = STORES.map((s) => s.get())
  const touched = STORES.map((_, i) => i).filter((i) => !same(before[i], after[i]))
  let done = false
  return { result, changed: touched.length > 0, undo: () => { if (done) return; done = true; for (const i of touched) STORES[i].set(putBack(before[i], after[i], STORES[i].get())) } }
}
