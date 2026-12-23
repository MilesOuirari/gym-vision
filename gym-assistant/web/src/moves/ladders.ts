/**
 * The calisthenics tree: thirteen ladders, each from something nearly everyone can do to a skill
 * that takes years. A rung is passed by its own standard, done with clean form; that opens the
 * next one. A few rungs also ask for strength from another ladder first.
 */
import { move } from './list'

export type LadderId = 'push' | 'overhead' | 'dips' | 'planche' | 'pull' | 'row' | 'front_lever' | 'back_lever' | 'core' | 'l_sit' | 'legs' | 'hinge' | 'flag'
/** Sets, and repetitions or seconds in each (per side). */
export interface Pass { sets: number; n: number }
export interface Rung { id: string; pass: Pass; /** Rungs of other ladders to have passed before. */ after: readonly string[] }
export interface Ladder { id: LadderId; branch: 'push' | 'pull' | 'middle' | 'legs'; rungs: readonly Rung[] }

const r = (id: string, sets: number, n: number, ...after: string[]): Rung => ({ id, pass: { sets, n }, after })

export const LADDERS: readonly Ladder[] = [
  { id: 'push', branch: 'push', rungs: [r('wall_push_up', 3, 15), r('incline_push_up', 3, 12), r('knee_push_up', 3, 12), r('push_up', 3, 12), r('decline_push_up', 3, 10), r('diamond_push_up', 3, 10), r('archer_push_up', 3, 6), r('pseudo_planche_push_up', 3, 6, 'planche_lean'), r('one_arm_push_up', 1, 3)] },
  { id: 'overhead', branch: 'push', rungs: [r('pike_push_up', 3, 10, 'push_up'), r('elevated_pike_push_up', 3, 8), r('wall_handstand', 3, 40), r('wall_handstand_push_up', 3, 5), r('handstand', 1, 20)] },
  { id: 'dips', branch: 'push', rungs: [r('bench_dip', 3, 12), r('support_hold', 3, 30, 'push_up'), r('negative_dip', 3, 5), r('dip', 3, 10), r('ring_dip', 3, 5)] },
  { id: 'planche', branch: 'push', rungs: [r('frog_stand', 3, 20, 'push_up'), r('planche_lean', 3, 20), r('tuck_planche', 3, 15, 'dip'), r('advanced_tuck_planche', 3, 12), r('straddle_planche', 3, 8, 'pseudo_planche_push_up'), r('full_planche', 1, 3)] },
  { id: 'pull', branch: 'pull', rungs: [r('dead_hang', 3, 30), r('scapular_pull_up', 3, 10), r('negative_pull_up', 3, 5), r('chin_up', 3, 8), r('pull_up', 3, 8), r('archer_pull_up', 3, 4), r('high_pull_up', 3, 5), r('muscle_up', 1, 1, 'dip')] },
  { id: 'row', branch: 'pull', rungs: [r('table_row', 3, 10), r('inverted_row', 3, 12), r('tuck_front_lever_row', 3, 6, 'tuck_front_lever')] },
  { id: 'front_lever', branch: 'pull', rungs: [r('tuck_front_lever', 3, 15, 'pull_up', 'hanging_knee_raise'), r('advanced_tuck_front_lever', 3, 12), r('one_leg_front_lever', 3, 8), r('front_lever', 1, 3)] },
  { id: 'back_lever', branch: 'pull', rungs: [r('german_hang', 3, 15, 'chin_up'), r('tuck_back_lever', 3, 12), r('back_lever', 1, 3)] },
  { id: 'core', branch: 'middle', rungs: [r('dead_bug', 3, 12), r('hollow_hold', 3, 30), r('hanging_knee_raise', 3, 12, 'dead_hang'), r('hanging_leg_raise', 3, 10), r('toes_to_bar', 3, 8), r('dragon_flag', 3, 5)] },
  { id: 'l_sit', branch: 'middle', rungs: [r('tuck_l_sit', 3, 20, 'push_up'), r('l_sit', 3, 15)] },
  { id: 'flag', branch: 'middle', rungs: [r('tuck_flag', 3, 8, 'pull_up', 'wall_handstand'), r('human_flag', 1, 3)] },
  { id: 'legs', branch: 'legs', rungs: [r('squat', 3, 20), r('split_squat', 3, 12), r('bulgarian_split_squat', 3, 10), r('box_pistol', 3, 8), r('shrimp_squat', 3, 5), r('pistol_squat', 3, 5)] },
  { id: 'hinge', branch: 'legs', rungs: [r('glute_bridge', 3, 15), r('single_leg_bridge', 3, 10), r('nordic_curl', 3, 5)] },
]

const at = new Map(LADDERS.flatMap((l) => l.rungs.map((x, i) => [x.id, { ladder: l, i }] as const)))
export const placeOf = (id: string): { ladder: Ladder; i: number } | undefined => at.get(id)
export const rungOf = (id: string): Rung | undefined => { const p = at.get(id); return p && p.ladder.rungs[p.i] }

/** The named goals people train for. */
export const SKILLS = ['one_arm_push_up', 'handstand', 'full_planche', 'muscle_up', 'front_lever', 'back_lever', 'l_sit', 'human_flag', 'dragon_flag', 'pistol_squat'] as const
export type SkillId = (typeof SKILLS)[number]

export type RungState = 'passed' | 'open' | 'locked'
/** `passed`: every rung ever passed. Passing a rung counts for all below it. */
export function stateOf(id: string, passed: ReadonlySet<string>): RungState {
  const p = at.get(id)
  if (!p) return 'open'
  if (p.ladder.rungs.slice(p.i).some((x) => passed.has(x.id))) return 'passed'
  const before = p.i === 0 || passed.has(p.ladder.rungs[p.i - 1].id)
  return before && p.ladder.rungs[p.i].after.every((x) => stateOf(x, passed) === 'passed') ? 'open' : 'locked'
}
/** What still has to be passed before a rung opens, nearest first. */
export function missing(id: string, passed: ReadonlySet<string>): string[] {
  const p = at.get(id)
  if (!p || stateOf(id, passed) !== 'locked') return []
  const out: string[] = []
  const before = p.i > 0 ? [p.ladder.rungs[p.i - 1].id] : []
  for (const x of [...before, ...p.ladder.rungs[p.i].after]) if (stateOf(x, passed) !== 'passed') out.push(x)
  return out
}
/** The rung to work on in a ladder: the first one not passed. Null when it is finished. */
export function working(l: Ladder, passed: ReadonlySet<string>): Rung | null {
  return l.rungs.find((x) => stateOf(x.id, passed) !== 'passed') ?? null
}
/**
 * The whole way to a skill in the order to train it: everything not yet passed that leads to it,
 * easiest first, the skill itself last.
 */
export function wayTo(skill: string, passed: ReadonlySet<string>): string[] {
  const seen = new Set<string>()
  const visit = (id: string): void => {
    if (seen.has(id) || stateOf(id, passed) === 'passed') return
    const p = at.get(id)
    if (!p) return
    if (p.i > 0) visit(p.ladder.rungs[p.i - 1].id)
    p.ladder.rungs[p.i].after.forEach(visit)
    seen.add(id)
  }
  visit(skill)
  const all = [...seen]
  return all.sort((a, b) => (a === skill ? 1 : b === skill ? -1 : move(a).level - move(b).level))
}
/** The next easier and harder movement on the same ladder. */
export const easier = (id: string): string | null => { const p = at.get(id); return p && p.i > 0 ? p.ladder.rungs[p.i - 1].id : null }
export const harder = (id: string): string | null => { const p = at.get(id); return p && p.i < p.ladder.rungs.length - 1 ? p.ladder.rungs[p.i + 1].id : null }
