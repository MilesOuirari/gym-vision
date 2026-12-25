/**
 * What a guided workout is made of: a machine with a weight, or a movement of the body. The
 * engine only sees these; it neither knows nor cares which list one comes from.
 */
import type { MuscleId } from '../contracts/body'
import { hasMove, move, MOVES } from '../moves/list'
import { easier as rungBelow, harder as rungAbove, stateOf } from '../moves/ladders'
import type { Move, Need } from '../moves/types'
import { type BodyPart, equipmentOf, isWeighted, type Kit, kitOf, machine, refused, standIn, WEIGHTED } from './machines'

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
  /** In a gym, where machines, cables and weights can stand in for each other. */
  gym?: boolean
  /** What the person likes to train with there. */
  kits?: readonly Kit[]
  /** Has trained for a while: barbell lifts are nothing new. */
  skilled?: boolean
  /** Not wanted, or not there; equipment or movements. */
  never?: readonly string[]
  /** How hard a movement of the body may be. */
  level?: (job: Move['job']) => number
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
    t = { id, kind: 'machine', job: m.job, main: m.main, loads: m.loads, step: m.step, unit: 'reps', sides: !!m.sides, range: [6, 15] }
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

/** How much of the same work two exercises do. Below 1.5 they have too little in common to stand in for each other. */
function alike(a: Thing, b: Thing): number {
  if (!a.main.length || !b.main.length) return 0
  const first = a.main[0] === b.main[0] ? 3 : b.main.includes(a.main[0]) ? 1.5 : a.main.includes(b.main[0]) ? 1 : 0
  return first + a.main.slice(1).filter((m) => b.main.includes(m)).length * 0.5 - Math.abs(a.main.length - b.main.length) * 0.2
}

/** Movements of the body for the same job, the nearest first. */
function movesFor(id: string, used: readonly string[], sore: readonly BodyPart[], a: Around): string[] {
  const from = move(id)
  const free = MOVES.filter((x) => x.job === from.job && x.id !== id && !used.includes(x.id) && !a.never?.includes(x.id) && x.level <= from.level + 1 && possible(x, a, sore) && !(x.needs.includes('outdoors') && !from.needs.includes('outdoors')))
  const far = (x: Move): number => Math.abs(x.level - from.level) * 2 - x.main.filter((mu) => from.main.includes(mu)).length + (x.timed === from.timed ? 0 : 1)
  return free.sort((x, y) => far(x) - far(y)).map((x) => x.id)
}

/**
 * Everything that can be done instead, the best first: spares `sore`, is not in `used`, and is there.
 * In a gym that goes across machines, cables, free weights and the body's own movements.
 */
export function choices(id: string, used: readonly string[], sore: readonly BodyPart[], a: Around): string[] {
  const own = hasMove(id) ? move(id) : null
  if (!a.gym || (own && ['warm', 'cardio', 'skill'].includes(own.job))) return own ? movesFor(id, used, sore, a) : [standIn(id, used, sore)?.id].filter((x): x is string => !!x)
  const from = thing(id)
  const score = new Map<string, number>()
  for (const x of WEIGHTED) {
    if (x.id === id || used.includes(x.id) || refused(x.id, a.never) || x.loads.some((p) => sore.includes(p))) continue
    const near = alike(from, thing(x.id))
    if (near < 1) continue
    score.set(x.id, near + (a.kits && !a.kits.includes(kitOf(x)) ? -1.2 : 0) + (x.skilled && !a.skilled ? -1.6 : 0) + (equipmentOf(x.id) === equipmentOf(id) ? -2 : 0))
  }
  for (const x of MOVES) {
    // what is done with dumbbells at home has its own version with a weight here
    if (x.id === id || used.includes(x.id) || a.never?.includes(x.id) || ['warm', 'cardio', 'skill'].includes(x.job) || x.needs.some((n) => n === 'dumbbells' || n === 'band' || n === 'backpack' || n === 'outdoors')) continue
    if (x.level > (a.level?.(x.job) ?? 3) || !possible(x, a, sore)) continue
    const near = alike(from, thing(x.id))
    if (near < 1.5) continue
    score.set(x.id, near - 1 + (x.level / 10))
  }
  return [...score].sort((x, y) => y[1] - x[1]).map(([x]) => x)
}

/** The one thing that comes closest; null if there is none. */
export const instead = (id: string, used: readonly string[], sore: readonly BodyPart[], a: Around): string | null => choices(id, used, sore, a)[0] ?? null
/** With a weight on it, or only the body. */
export const kitFor = (id: string): Kit | 'body' => (isWeighted(id) ? kitOf(machine(id)) : 'body')
