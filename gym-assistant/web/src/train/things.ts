/**
 * What a guided workout is made of: a machine with a weight, or a movement of the body. The
 * engine only sees these; it neither knows nor cares which list one comes from.
 */
import type { MuscleId } from '../contracts/body'
import { hasMove, move, MOVES } from '../moves/list'
import { easier as rungBelow, harder as rungAbove, stateOf } from '../moves/ladders'
import type { Move, Need } from '../moves/types'
import { type BodyPart, machine, standIn } from './machines'

export interface Thing {
  id: string
  kind: 'machine' | 'move'
  job: string
  main: readonly MuscleId[]
  loads: readonly BodyPart[]
  /** The smallest change of weight, kg; 0 when there is none to choose. */
  step: number
  unit: 'reps' | 'secs'
  /** One side after the other. */
  sides: boolean
  /** A usual set, fewest to most. */
  range: readonly [number, number]
}

/** What the person has, can and wants: decides what may stand in for what. */
export interface Around {
  gear: readonly Need[]
  /** No jumping: neighbours below, or a joint to spare. */
  quiet: boolean
  passed: ReadonlySet<string>
}
export const ANYWHERE: Around = { gear: [], quiet: false, passed: new Set() }

const cache = new Map<string, Thing>()
export function thing(id: string): Thing {
  const hit = cache.get(id)
  if (hit) return hit
  let t: Thing
  if (hasMove(id)) {
    const m = move(id)
    t = { id, kind: 'move', job: m.job, main: m.main, loads: m.loads, step: 0, unit: m.timed ? 'secs' : 'reps', sides: m.sides, range: m.range }
  } else {
    const m = machine(id)
    t = { id, kind: 'machine', job: m.job, main: m.main, loads: m.loads, step: m.step, unit: 'reps', sides: false, range: [6, 15] }
  }
  cache.set(id, t)
  return t
}

/** Can this movement be done with what is there, without loading what hurts? */
export const possible = (m: Move, a: Around, sore: readonly BodyPart[] = []): boolean =>
  m.needs.every((n) => a.gear.includes(n)) && !(a.quiet && m.jump) && !m.loads.some((p) => sore.includes(p))

/** The next easier (or harder) movement that can be done here; null if there is none, or it is not opened yet. */
export function neighbour(id: string, way: 'easier' | 'harder', a: Around, sore: readonly BodyPart[], used: readonly string[]): string | null {
  if (!hasMove(id)) return null
  for (let at = way === 'easier' ? rungBelow(id) : rungAbove(id); at; at = way === 'easier' ? rungBelow(at) : rungAbove(at)) {
    if (way === 'harder' && stateOf(at, new Set([...a.passed, id])) === 'locked') return null
    if (!used.includes(at) && possible(move(at), a, sore) && move(at).timed === move(id).timed) return at
  }
  return null
}

/** Another one for the same job that spares `sore` and is not in `used`. */
export function instead(id: string, used: readonly string[], sore: readonly BodyPart[], a: Around): string | null {
  if (!hasMove(id)) return standIn(id, used, sore)?.id ?? null
  const from = move(id)
  const free = MOVES.filter((x) => x.job === from.job && x.id !== id && !used.includes(x.id) && x.level <= from.level + 1 && possible(x, a, sore) && !(x.needs.includes('outdoors') && !from.needs.includes('outdoors')))
  const far = (x: Move): number => Math.abs(x.level - from.level) * 2 - x.main.filter((mu) => from.main.includes(mu)).length + (x.timed === from.timed ? 0 : 1)
  return free.sort((x, y) => far(x) - far(y))[0]?.id ?? null
}
