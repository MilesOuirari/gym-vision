/**
 * Sets the camera coach has recorded, kept on the phone (localStorage). Movement frames are
 * large, so only the newest few sets keep them; older sets keep their scores and text and
 * say plainly that they cannot be replayed.
 */
import type { SetRecord } from '../contracts/bridge'
import { persisted, useStore } from './store'

export interface StoredSet {
  id: string
  record: SetRecord
}

const MAX_SETS = 80
const KEEP_FRAMES = 4

export const history = persisted<StoredSet[]>('gym.sets.v1', [], (v) => (Array.isArray(v) ? (v as StoredSet[]).filter((s) => s && s.id && s.record) : []))
export const useHistory = (): StoredSet[] => useStore(history)

export const setIdOf = (r: SetRecord): string => `${r.exercise.toLowerCase()}-${r.finishedAt}`

export function addSet(record: SetRecord): string {
  const id = setIdOf(record)
  history.set((list) => {
    const next = [{ id, record }, ...list.filter((s) => s.id !== id)].slice(0, MAX_SETS)
    return next.map((s, i) => (i < KEEP_FRAMES ? s : { ...s, record: { ...s.record, reps: s.record.reps.map((r) => (r.frames.length ? { ...r, frames: [] } : r)) } }))
  })
  return id
}

export const findSet = (id: string): StoredSet | undefined => history.get().find((s) => s.id === id)

export function clearHistory(): void { history.set([]) }
