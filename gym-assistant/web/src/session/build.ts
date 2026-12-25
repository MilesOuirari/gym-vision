/**
 * Puts a strength session together for a person, a place and a length: which movements, how many
 * sets, how long the breaks. Plain rules; the same input always gives the same session.
 */
import type { MuscleId } from '../contracts/body'
import { placeOf, SKILLS, stateOf, wayTo } from '../moves/ladders'
import { hasMove, move, MOVES } from '../moves/list'
import type { Job, Move, Need } from '../moves/types'
import { gearAt, levelIn, type Person, type Place } from '../person/person'
import { SWITCH_MS, type Item, type Role } from '../train/engine'
import { isWeighted, kitOf, type Kit, machine, refused } from '../train/machines'
import { type Around, possible, thing } from '../train/things'

export type Focus = 'full' | 'upper' | 'lower' | 'push' | 'pull' | 'skill' | 'core' | 'light'
export const FOCUSES: readonly Focus[] = ['full', 'upper', 'lower', 'push', 'pull', 'skill', 'core', 'light']
export type Kind = 'gym' | 'calisthenics' | 'home'
export interface Step { id: string; sets: number; reps: number; rest: number; role: Role }
export interface Session { v: 1; kind: Kind; focus: Focus; place: Place; style: 'sets' | 'circuit'; steps: Step[] }

export interface Wish {
  focus: Focus
  place: Place
  minutes: number
  /** What is there today, if it differs from the profile. */
  gear?: readonly Need[]
  quiet?: boolean
  style?: 'sets' | 'circuit'
  /** 1 as usual; less on a tired day or in a lighter week. */
  amount?: number
  /** What was managed or found for each movement last time. */
  known?: Readonly<Record<string, { reps: number }>>
  /** How tired each muscle is, 0 … 1. */
  tired?: Partial<Record<MuscleId, number>>
  /** Exercises not wanted this time. */
  skip?: readonly string[]
  /** Changes the choice among equals from one session to the next. */
  turn?: number
  /** Asked for another mix: how often. In a gym the exercises otherwise stay for a while, so that the weights can grow. */
  mix?: number
  /** The skill to work on; the person's own goal if left out. */
  skill?: string | null
}

type Slot = Job | 'calves'
/** In order of importance: short sessions stop early. Pushing and pulling, front and back stay balanced. */
const SLOTS: Readonly<Record<Exclude<Focus, 'light'>, readonly Slot[]>> = {
  full: ['legs', 'push', 'row', 'hinge', 'core', 'pull', 'overhead', 'legs', 'core'],
  upper: ['push', 'pull', 'overhead', 'row', 'dip', 'core', 'core'],
  lower: ['legs', 'hinge', 'legs', 'core', 'hinge', 'calves', 'core'],
  push: ['push', 'overhead', 'dip', 'core', 'push', 'core'],
  pull: ['pull', 'row', 'hinge', 'core', 'row', 'core'],
  skill: ['push', 'pull', 'legs', 'core', 'row'],
  core: ['core', 'core', 'core', 'hinge'],
}
/** When nothing can be done for a job here, this comes closest. */
const ELSE: Partial<Record<Slot, Slot>> = { pull: 'row', row: 'pull', dip: 'push', overhead: 'push', hinge: 'legs' }

/** What a gym has for each job: the big lifts first, what trains a single muscle after them. */
const AT_GYM: Partial<Record<Slot, readonly (readonly string[])[]>> = {
  legs: [['back_squat', 'leg_press_horizontal', 'leg_press_45', 'smith_squat'], ['leg_extension', 'hip_abductor']],
  hinge: [['romanian_deadlift', 'barbell_hip_thrust', 'deadlift', 'trap_bar_deadlift', 'seated_leg_curl', 'lying_leg_curl'], ['back_extension_machine', 'kettlebell_swing']],
  push: [['bench_press', 'dumbbell_bench_press', 'seated_chest_press_machine', 'cable_chest_press', 'incline_dumbbell_press', 'incline_bench_press'], ['cable_fly', 'pec_deck_machine']],
  overhead: [['seated_dumbbell_press', 'barbell_shoulder_press', 'incline_chest_press_machine'], ['side_raise']],
  dip: [['triceps_pushdown', 'triceps_extension_machine']],
  pull: [['lat_pulldown'], ['cable_curl', 'dumbbell_curl', 'ez_bar_curl', 'biceps_curl_machine', 'straight_arm_pulldown']],
  row: [['seated_cable_row', 'one_arm_dumbbell_row', 'barbell_row', 'seated_row_machine', 'chest_supported_row', 'standing_cable_row', 'one_arm_cable_row'], ['face_pull', 'reverse_fly_machine']],
  core: [['ab_crunch_machine', 'wood_chop', 'rotary_torso']],
}

export const aroundOf = (p: Person, w: Pick<Wish, 'place' | 'gear' | 'quiet'>): Around => ({
  gear: w.gear ?? gearAt(p, w.place),
  quiet: (w.quiet ?? (w.place === 'home' && p.quiet)) || p.care,
  passed: new Set(p.passed),
  gym: w.place === 'gym',
  kits: p.kits,
  skilled: p.since !== 'new' && !p.care,
  never: p.never,
  level: (job) => (p.care ? Math.min(2, levelIn(p, job)) : levelIn(p, job)),
})

const isSkill = (id: string): boolean => (SKILLS as readonly string[]).includes(id)

/** The open steps on the way to a skill that can be trained here, the furthest along first. */
export function skillWork(p: Person, skill: string, a: Around): Move[] {
  const passed = new Set(p.passed)
  return wayTo(skill, passed)
    .filter((id) => stateOf(id, passed) === 'open' && possible(move(id), a, p.sore))
    .map(move)
    .sort((x, y) => Number(placeOf(y.id)?.ladder.id === placeOf(skill)?.ladder.id) - Number(placeOf(x.id)?.ladder.id === placeOf(skill)?.ladder.id) || y.level - x.level)
}

function pick(p: Person, slot: Slot, used: readonly string[], a: Around, w: Wish): Move | null {
  const job: Job = slot === 'calves' ? 'legs' : slot
  const can = p.care ? Math.min(2, levelIn(p, job)) : levelIn(p, job)
  const passed = new Set(p.passed)
  const free = MOVES.filter((m) => m.job === job && !used.includes(m.id) && wanted(p, w, m.id) && m.level <= can && possible(m, a, p.sore) && (slot === 'calves') === (m.id === 'calf_raise')
    // a skill that has not been opened is not something to throw into a normal session
    && (!isSkill(m.id) || stateOf(m.id, passed) !== 'locked'))
  // three push-ups are not the time for sets of six, unless there is nothing else
  const within = free.filter((m) => (bestAt(p, m.id) ?? 99) * 0.8 >= m.range[0])
  const taken = new Set(used.flatMap((id) => [...thing(id).main].slice(0, 1)))
  const score = (m: Move): number =>
    -Math.abs(can - m.level) * 1.6
    // the first one is the movement the person is working on, those after it bring something else
    + (taken.has(m.main[0]) ? -1.2 : 0)
    + (placeOf(m.id) && stateOf(m.id, passed) === 'open' ? 1 : 0)
    - (w.tired?.[m.main[0]] ?? 0) * 1.5
    // weights are the easiest thing to make harder: worth using when they are there
    + (m.needs.includes('dumbbells') || m.needs.includes('backpack') || m.needs.includes('band') ? 0.4 : 0)
    + (((hash(m.id) + (w.turn ?? 0) + (w.mix ?? 0)) % 3) * 0.5)
  return [...(within.length ? within : free)].sort((x, y) => score(y) - score(x) || (x.id < y.id ? -1 : 1))[0] ?? null
}
const wanted = (p: Person, w: Pick<Wish, 'skip'>, id: string): boolean => !p.never.includes(id) && !w.skip?.includes(id)
const hash = (s: string): number => { let h = 0; for (const c of s) h = (h * 31 + c.charCodeAt(0)) >>> 0; return h }

/** Seconds a session takes, with walking and setting up. */
export function secondsOf(steps: readonly Step[], style: 'sets' | 'circuit' = 'sets'): number {
  let s = 0
  for (const x of steps) {
    const t = thing(x.id)
    const one = t.unit === 'secs' ? x.reps : x.reps * (t.kind === 'machine' ? 3.8 : 3.7)
    s += x.sets * ((t.sides ? one * 2 + SWITCH_MS / 1000 : one) + 3 + x.rest) + (t.kind === 'machine' ? 60 : style === 'sets' ? 8 : 0)
  }
  return s
}
export const minutesOf = (x: Pick<Session, 'steps' | 'style'>): number => Math.max(1, Math.round(secondsOf(x.steps, x.style) / 60))

const REST: Readonly<Record<Person['aims'][number], number>> = { strength: 110, skills: 100, muscle: 80, health: 60, fat: 45, endurance: 45 }

/** The best single set as far as the level check tells; undefined for movements it says nothing about. */
export function bestAt(p: Person, id: string): number | undefined {
  const b = p.best
  switch (id) {
    case 'push_up': return b.push
    case 'pull_up': return b.pull
    case 'chin_up': return b.pull * 1.15
    case 'squat': return b.squat
    case 'plank': return b.plank
    default: return undefined
  }
}

/** How many repetitions, or seconds, to ask for: as last time, else well below the best, else the lower part of the usual range. */
export function askFor(id: string, p: Person, w: Pick<Wish, 'known' | 'amount'>): number {
  const t = thing(id)
  const [lo, hi] = t.range
  const secs = t.unit === 'secs'
  const known = w.known?.[id]?.reps
  const best = bestAt(p, id)
  const n = known ?? (best === undefined ? lo + (hi - lo) * 0.35 : Math.min(hi, Math.max(1, best * 0.7)))
  const shaped = Math.min(Math.round(hi * 1.5), n * ((w.amount ?? 1) < 0.8 ? 0.8 : 1))
  return secs ? Math.max(3, shaped >= 15 ? Math.round(shaped / 5) * 5 : Math.round(shaped)) : Math.max(1, Math.round(shaped))
}

function warmUp(p: Person, focus: Focus, a: Around, seconds: number, floor: boolean): Step[] {
  const wrists = focus === 'push' || focus === 'upper' || focus === 'skill'
  const legs = focus === 'lower' || focus === 'full'
  const want = [a.quiet || p.sore.includes('knee') || p.sore.includes('ankle') ? 'march' : 'jumping_jack', 'arm_circles', ...(floor && wrists ? ['wrist_rocks'] : []), legs ? 'lunge_reach' : 'cat_cow', legs ? 'deep_squat_hold' : 'inchworm', 'cat_cow']
  const n = Math.max(2, Math.min(5, Math.round(seconds / 40)))
  const ids = [...new Set(want)].filter((id) => (floor || id === 'march' || id === 'arm_circles' || id === 'jumping_jack') && possible(move(id), a, p.sore))
  return ids.slice(0, n).map((id) => ({ id, sets: 1, reps: 30, rest: 8, role: 'warm' }))
}

export function buildSession(p: Person, w: Wish): Session {
  const a = aroundOf(p, w)
  const gym = w.place === 'gym' && w.focus !== 'skill'
  const kind: Kind = gym ? 'gym' : w.focus === 'skill' || w.place !== 'home' ? 'calisthenics' : 'home'
  const amount = w.amount ?? 1
  const budget = w.minutes * 60
  if (w.focus === 'light') return { v: 1, kind: kind === 'gym' ? 'home' : kind, focus: 'light', place: w.place, style: 'sets', steps: looseSession(p, a, budget, w) }
  const style = gym ? 'sets' : w.style ?? (w.focus !== 'skill' && (p.aims[0] === 'fat' || p.aims[0] === 'endurance' || w.minutes <= 15) ? 'circuit' : 'sets')

  const warm = warmUp(p, w.focus, a, Math.min(210, budget * 0.14), !gym).filter((x) => wanted(p, w, x.id))
  const steps: Step[] = []
  const used: string[] = warm.map((x) => x.id)
  const rest = Math.round((REST[p.aims[0]] * (w.minutes <= 20 ? 0.75 : 1)) / 5) * 5
  const least = 2
  const most = amount < 0.8 ? 2 : p.since === 'new' ? (w.minutes >= 40 ? 4 : 3) : w.minutes >= 40 ? 5 : 4
  const all = (): number => secondsOf([...warm, ...steps], style)
  const put = (id: string, sets: number, pause: number): boolean => {
    steps.push({ id, sets, reps: askFor(id, p, w), rest: pause, role: 'main' })
    used.push(id)
    if (all() <= budget || steps.length <= 2) return true
    steps.pop(); used.pop()
    return false
  }

  if (w.focus === 'skill') {
    const goal = w.skill ?? p.skill ?? 'handstand'
    const work = skillWork(p, goal, a)
    // the goal while fresh: nerves and joints before muscles are tired
    for (const m of work.filter((x) => wanted(p, w, x.id)).slice(0, w.minutes >= 40 ? 3 : 2)) put(m.id, least, 90)
  }
  for (const slot of SLOTS[w.focus]) {
    if (style === 'circuit' && steps.length >= 6) break
    if (steps.length >= 8) break
    const id = (gym ? gymFor(slot, used, p, w) : null) ?? (pick(p, slot, used, a, w) ?? (ELSE[slot] ? pick(p, ELSE[slot], used, a, w) : null))?.id
    if (id && !put(id, least, style === 'circuit' ? 20 : thing(id).job === 'core' ? Math.min(60, rest) : rest)) break
  }
  if (style === 'circuit' && (p.aims.includes('fat') || p.aims.includes('endurance') || p.aims.includes('health')) && w.focus === 'full') {
    // something for the pulse between the strength movements
    const c = pick(p, 'cardio', used, a, w)
    if (c && !c.needs.length) { const at = steps.length; if (put(c.id, least, 20)) steps.splice(2, 0, ...steps.splice(at, 1)) }
  }
  // then more sets, one round after another, until the time is full
  for (let grew = true; grew;) {
    grew = false
    for (const x of steps) {
      if (x.sets >= most) continue
      x.sets++
      if (all() > budget) { x.sets--; if (style === 'circuit') { grew = false; break } } else grew = true
    }
    if (style === 'circuit' && !grew) break
  }
  if (style === 'circuit') { const rounds = Math.max(...steps.map((x) => x.sets)); const last = steps.at(-1); if (last && rounds > 1) last.rest = 45 }
  return { v: 1, kind, focus: w.focus, place: w.place, style, steps: [...warm, ...steps] }
}

/**
 * The machine, cable or free weight for a job. Spread over all three as far as the person likes them;
 * barbells only for those who have trained for a while, machines and cables alone where a doctor should be asked first.
 */
function gymFor(slot: Slot, used: readonly string[], p: Person, w: Wish): string | null {
  const count = (k: Kit): number => used.filter((id) => isWeighted(id) && kitOf(machine(id)) === k).length
  const taken = new Set(used.filter(isWeighted).map((id) => machine(id).main[0]))
  const stay = Math.floor((w.turn ?? 0) / 8) + (w.mix ?? 0)
  const fits = (id: string, kits: readonly Kit[]): boolean => {
    const x = machine(id)
    return !used.includes(id) && !refused(id, p.never) && !refused(id, w.skip) && !x.loads.some((j) => p.sore.includes(j))
      // on a day for the middle the back is held or extended, not loaded with a deadlift
      && !(w.focus === 'core' && slot === 'hinge' && x.main[0] !== 'lower_back')
      && kits.includes(kitOf(x)) && !(x.skilled && p.since === 'new') && !(p.care && kitOf(x) === 'free')
  }
  const score = (id: string, tier: number): number => {
    const x = machine(id)
    // a big lift always comes before one for a single muscle
    return -tier * 6 - count(kitOf(x)) * 0.9
      - (taken.has(x.main[0]) ? 1 : 0)
      - (w.tired?.[x.main[0]] ?? 0) * 1.2
      // strength is built with a bar in the hands
      + (x.by === 'barbell' && (p.aims[0] === 'strength' || p.since === 'years') ? 0.8 : 0)
      + ((hash(id) + stay) % 5) * 0.3
  }
  for (const s of [slot, ELSE[slot]]) for (const kits of [p.kits, ['machine', 'cable', 'free'] as const]) {
    const list = ((s && AT_GYM[s]) ?? []).flatMap((ids, tier) => ids.filter((id) => fits(id, kits)).map((id) => [id, score(id, tier)] as const))
    if (list.length) return list.sort((a, b) => b[1] - a[1] || (a[0] < b[0] ? -1 : 1))[0][0]
    // nothing of the kind wanted: the body itself comes before a machine that was not wanted
    if (s === slot && kits === p.kits && p.kits.length < 3) { const m = pick(p, slot, used, aroundOf(p, w), w); if (m) return m.id }
  }
  return null
}

/** Loosening up on a light day: everything moves once, nothing is hard. */
function looseSession(p: Person, a: Around, budget: number, w: Wish): Step[] {
  const ids = ['march', 'cat_cow', 'arm_circles', 'lunge_reach', 'deep_squat_hold', 'bird_dog', 'glute_bridge', 'inchworm', 'dead_bug', 'wrist_rocks'].filter((id) => possible(move(id), a, p.sore) && wanted(p, w, id))
  const steps: Step[] = []
  for (let round = 0; round < 3; round++) for (const id of ids) {
    const known = steps.find((x) => x.id === id)
    const t = thing(id)
    if (known) known.sets++
    else steps.push({ id, sets: 1, reps: t.unit === 'secs' ? 40 : 8, rest: 12, role: 'main' })
    if (secondsOf(steps) > budget && steps.length > 3) { if (known) known.sets--; else steps.pop(); return steps }
  }
  return steps
}

/** How much each muscle has to do in a session, 0 … 1 of the busiest: for the figure. */
export function heatOf(steps: ReadonlyArray<Pick<Step, 'id' | 'sets'> & { role?: Role }>): Partial<Record<MuscleId, number>> {
  const sum: Partial<Record<MuscleId, number>> = {}
  for (const x of steps) if (x.role !== 'warm') thing(x.id).main.forEach((m, i) => { sum[m] = (sum[m] ?? 0) + x.sets * [1, 0.7, 0.45][i] })
  const top = Math.max(0.001, ...Object.values(sum))
  return Object.fromEntries(Object.entries(sum).map(([m, v]) => [m, Math.round(Math.max(0.25, Math.sqrt(v / top)) * 100) / 100]))
}

export function validSession(v: unknown): Session | null {
  const o = v as Partial<Session> | null
  if (!o || o.v !== 1 || !FOCUSES.includes(o.focus as Focus) || !Array.isArray(o.steps)) return null
  const steps = o.steps.filter((x) => x && (hasMove(x.id) || isWeighted(x.id)) && x.sets >= 1 && x.sets <= 10 && x.reps >= 1 && x.reps <= 3600 && x.rest >= 0 && x.rest <= 600)
  return steps.length ? ({ ...o, steps } as Session) : null
}

/**
 * Rungs that count as passed after a workout: enough clean sets at the standard, and the last one
 * not at the limit. For one-sided movements both sides, which is what the engine notes.
 */
export function newlyPassed(items: readonly Item[], before: readonly string[]): string[] {
  const passed = new Set(before)
  return items.flatMap((x) => {
    const p = placeOf(x.id)
    if (!p || x.role !== 'main' || stateOf(x.id, passed) === 'passed') return []
    const { sets, n } = p.ladder.rungs[p.i].pass
    const ok = x.done.filter((d) => d.reps >= n).length >= sets && x.done.at(-1)?.feel !== 'hard'
    return ok ? [x.id] : []
  })
}

/** One movement on its own, after warming up, at the first of the person's places where it can be done. */
export function justThis(p: Person, id: string, known: Wish['known'] = {}): Session {
  const m = move(id)
  const place = [...p.places, 'park' as const, 'home' as const, 'gym' as const].find((x) => possible(m, { ...aroundOf(p, { place: x }), quiet: false }, [])) ?? 'park'
  const lower = m.job === 'legs' || m.job === 'hinge'
  const warm = warmUp(p, lower ? 'lower' : 'upper', aroundOf(p, { place }), 150, true).filter((x) => x.id !== id)
  const hold = m.hold || m.job === 'skill'
  return { v: 1, kind: 'calisthenics', focus: 'skill', place, style: 'sets', steps: [...warm, { id, sets: hold ? 5 : 4, reps: askFor(id, p, { known }), rest: REST.skills, role: 'main' }] }
}
