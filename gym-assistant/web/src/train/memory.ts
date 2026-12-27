/** What the coach remembers between workouts, on the phone only. */
import { persisted, useStore } from '../app/store'
import type { Memory } from './engine'
import { MOVES } from '../moves/list'
import { WEIGHTED } from './machines'

export interface Trained { at: number; minutes: number; sets: number; moved: number }
export interface TrainMemory {
  /** By machine or movement. */
  machines: Record<string, Memory>
  /** Newest first. */
  workouts: Trained[]
  voice: boolean
  /** The person has read that the phone's speech service may use the internet. */
  micService: boolean
}

const EMPTY: TrainMemory = { machines: {}, workouts: [], voice: true, micService: false }
const good = (n: unknown, least: number, most: number): n is number => typeof n === 'number' && Number.isFinite(n) && n >= least && n <= most

export function validMemory(v: unknown): TrainMemory {
  const o = (v && typeof v === 'object' ? v : {}) as Partial<TrainMemory>
  const machines: Record<string, Memory> = {}
  for (const { id } of WEIGHTED) {
    const m = (o.machines as Record<string, Partial<Memory>> | undefined)?.[id]
    if (m && good(m.load, 0, 500) && good(m.reps, 1, 30)) machines[id] = { load: m.load, reps: Math.round(m.reps), ...(m.pins === true ? { pins: true } : {}) }
  }
  // Movements of the body have no weight, and holds are counted in seconds.
  for (const { id } of MOVES) {
    const m = (o.machines as Record<string, Partial<Memory>> | undefined)?.[id]
    if (m && good(m.reps, 1, 3600)) machines[id] = { load: 0, reps: Math.round(m.reps) }
  }
  const workouts = Array.isArray(o.workouts) ? o.workouts.filter((w) => w && good(w.at, 0, 1e14) && good(w.minutes, 0, 1440) && good(w.sets, 0, 200) && good(w.moved, 0, 1e6)).slice(0, 200) : []
  return { machines, workouts, voice: o.voice !== false, micService: o.micService === true }
}

export const memory = persisted<TrainMemory>('gym.train.v1', EMPTY, validMemory)
export const useMemory = (): TrainMemory => useStore(memory)
/** Its stack has numbers instead of kilograms. */
export const isPins = (id: string): boolean => memory.get().machines[id]?.pins === true
