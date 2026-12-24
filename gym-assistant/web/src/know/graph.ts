/**
 * What the app knows about training, as one graph: movements, machines, muscles, joints and
 * equipment, and how they hang together. Nothing is written down here a second time; every link
 * comes from the lists the workouts already use, so an answer can never disagree with the plan.
 */
import { EQUIPMENT } from '../app/catalogue'
import type { MuscleId } from '../contracts/body'
import { LADDERS, SKILLS } from '../moves/ladders'
import { MOVES } from '../moves/list'
import type { Need } from '../moves/types'
import { type BodyPart, MACHINES } from '../train/machines'

export type Kind = 'move' | 'machine' | 'muscle' | 'joint' | 'gear' | 'skill'
export type Link =
  /** move or machine → muscle; `w` 1 for the main one, less for the others, below 0.5 when it only helps. */
  | 'trains'
  /** → joint that carries load. Machines without any such link are listed in `jointsUnknown`. */
  | 'loads'
  /** move → equipment that has to be there. */
  | 'needs'
  /** move → the next harder one on its ladder. */
  | 'next'
  /** move → one of another ladder that has to be passed before. */
  | 'after'
  /** move or machine → another one that does the same job. */
  | 'like'

export interface Edge { from: string; link: Link; to: string; w: number }

export const AREA: Readonly<Record<string, readonly MuscleId[]>> = {
  legs: ['quads', 'hamstrings', 'glutes', 'calves', 'adductors', 'abductors', 'shins'],
  back: ['lats', 'mid_back', 'lower_back', 'upper_traps', 'rear_delts'],
  shoulders: ['front_delts', 'side_delts', 'rear_delts'],
  arms: ['biceps', 'triceps', 'forearms'],
  core: ['abs', 'obliques', 'lower_back'],
}

const nodes = new Map<string, Kind>()
const out = new Map<string, Edge[]>()
const into = new Map<string, Edge[]>()
let count = 0
const put = (m: Map<string, Edge[]>, key: string, e: Edge): void => { const l = m.get(key); if (l) l.push(e); else m.set(key, [e]) }
/** Ids of different kinds can be the same word ("back" the joint), so muscles, joints and gear carry their kind. */
export const muscle = (m: MuscleId): string => `muscle:${m}`
export const joint = (j: BodyPart): string => `joint:${j}`
export const gear = (g: Need): string => `gear:${g}`
function add(from: string, link: Link, to: string, w = 1): void {
  const e = { from, link, to, w }
  put(out, from, e); put(into, to, e); count++
}

for (const m of MOVES) {
  nodes.set(m.id, 'move')
  m.main.forEach((x, i) => { nodes.set(muscle(x), 'muscle'); add(m.id, 'trains', muscle(x), 1 - i * 0.2) })
  for (const j of m.loads) { nodes.set(joint(j), 'joint'); add(m.id, 'loads', joint(j)) }
  for (const g of m.needs) { nodes.set(gear(g), 'gear'); add(m.id, 'needs', gear(g)) }
}
const guided = new Map(MACHINES.map((x) => [x.id, x]))
/** Machines nobody has written down the loaded joints for: never offered to someone in pain. */
export const jointsUnknown = new Set<string>()
for (const e of EQUIPMENT) {
  // A few movements and pieces of equipment share a name; the movement comes first.
  const id = nodes.has(e.id) ? `machine:${e.id}` : e.id
  nodes.set(id, 'machine')
  e.primaryMuscles.forEach((x, i) => { nodes.set(muscle(x), 'muscle'); add(id, 'trains', muscle(x), Math.max(0.6, 1 - i * 0.2)) })
  for (const x of e.secondaryMuscles) { nodes.set(muscle(x), 'muscle'); add(id, 'trains', muscle(x), 0.3) }
  const g = guided.get(e.id)
  if (g) for (const j of g.loads) add(id, 'loads', joint(j)); else jointsUnknown.add(id)
}
for (const l of LADDERS) l.rungs.forEach((r, i) => {
  if (i > 0) add(l.rungs[i - 1].id, 'next', r.id)
  for (const a of r.after) add(r.id, 'after', a)
})
for (const a of MOVES) for (const b of MOVES) if (a.id !== b.id && a.job === b.job && a.main.some((x) => b.main[0] === x)) add(a.id, 'like', b.id, a.main.filter((x) => b.main.includes(x)).length / 3)
for (const a of MACHINES) for (const b of MACHINES) if (a.id !== b.id && a.job === b.job && a.main.some((x) => b.main.includes(x))) add(a.id, 'like', b.id, a.main.filter((x) => b.main.includes(x)).length / 3)
for (const s of SKILLS) nodes.set(s, 'skill')

export const kindOf = (id: string): Kind | undefined => nodes.get(id)
/** Exercises and machines; a skill is also a movement. */
export const isDoing = (id: string): boolean => { const k = nodes.get(id); return k === 'move' || k === 'machine' || k === 'skill' }
export const size = { get nodes(): number { return nodes.size }, get edges(): number { return count } }
export const allDoing = (): string[] => [...nodes.keys()].filter(isDoing)

/** Where a link leads from here, strongest first. */
export const from = (id: string, link: Link): Edge[] => (out.get(id) ?? []).filter((e) => e.link === link).sort((a, b) => b.w - a.w)
/** What leads here by a link, strongest first. */
export const to = (id: string, link: Link): Edge[] => (into.get(id) ?? []).filter((e) => e.link === link).sort((a, b) => b.w - a.w)

const bare = (id: string): string => id.slice(id.indexOf(':') + 1)
export const musclesOf = (id: string): Array<{ id: MuscleId; w: number }> => from(id, 'trains').map((e) => ({ id: bare(e.to) as MuscleId, w: e.w }))
export const jointsOf = (id: string): BodyPart[] => from(id, 'loads').map((e) => bare(e.to) as BodyPart)
export const needsOf = (id: string): Need[] => from(id, 'needs').map((e) => bare(e.to) as Need)
