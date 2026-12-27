/**
 * Finding the weight for something never used before, without ever lifting all one can.
 *
 * 1. A first guess from the person (weight, sex, age, experience, push-ups and pull-ups) and from
 *    every machine whose weight is already found: whoever presses much more than expected on one
 *    probably does on the next.
 * 2. Short test sets, light first. After each one question: how many more could you have done?
 *    People answer that best close to the end of a set, so a set that was far too light only says
 *    "go up" and the answer to a set that was not gives the weight.
 *
 * Numbers behind it: women's strength for their body weight is about 60–70 % of men's in the upper
 * body and closer in the legs; beginners start at 50–70 % of their best single lift, older ones
 * lower; estimates from sets of ten or fewer hold better than from longer ones. The repetitions
 * people say they had left tend to be about one too few, which makes the found weight a bit light.
 *
 * "Best" here is the heaviest weight that could be lifted once. It is only ever calculated.
 */
import { type GuidedMachine, type Job, isWeighted, leastOf, machine } from './machines'

export interface Lifter {
  bodyKg: number
  sex: 'male' | 'female'
  age: number
  since: 'new' | 'some' | 'years'
  /** Best sets of push-ups and pull-ups; null when never asked. */
  push: number | null
  pull: number | null
  /** Gentle work only. */
  care: boolean
}
export interface Try { reps: number; load: number; /** How many more there would have been; null until answered. */ more: number | null }
export interface Grain { step: number; least: number }

/** Many stacks only have numbers. One number is counted as this many kilograms, wherever kilograms are needed. */
export const PIN_KG = 5
export const TEST_REPS = 6
export const TEST_REST = 60
/** What the answers count as: "none", "1–2", "3–4", "5–7", "8–12", "far more". */
export const MORE = [0, 1.5, 3.5, 6, 10, 15] as const
/** From here on the answer is a guess, and only says how far to go up. */
const FAR = 8, ENDLESS = 13
/** How much more the next test set may weigh. After "8–12" the best is about 1.5 times this weight or more, after "far more" about 1.7. */
export const UP = { far: 1.2, endless: 1.45 }

/** Weight for `reps` repetitions out of the best single lift, and back (Epley). */
export const share = (reps: number): number => 1 / (1 + reps / 30)
export const bestOf = (load: number, reps: number): number => load / share(reps)

const UPPER: readonly Job[] = ['push', 'pull']
const clamp = (x: number, lo: number, hi: number): number => Math.min(hi, Math.max(lo, x))

const gentle = (p: Lifter): boolean => p.care || p.age >= 65
/** Repetitions to keep in hand in the working sets. */
export const spare = (p: Lifter): number => (gentle(p) ? 4 : p.since === 'new' ? 3 : 2)

/** The best single lift to expect of this person, before anything is known. On the low side on purpose. */
export function expected(m: GuidedMachine, p: Lifter): number {
  const upper = UPPER.includes(m.job)
  const sex = p.sex === 'male' ? 1 : upper ? 0.65 : m.job === 'core' ? 0.75 : 0.8
  const age = clamp(1 - Math.max(0, p.age - 40) * 0.008, 0.6, 1)
  let form = p.since === 'years' ? 1.6 : p.since === 'some' ? 1.3 : 1
  // Push-ups and pull-ups move a good part of the body weight: they say more than years do.
  const shown = m.job === 'push' && p.push !== null ? clamp(0.8 + p.push * 0.025, 0.8, 1.8)
    : m.job === 'pull' && p.pull !== null && p.pull > 0 ? clamp(1.2 + p.pull * 0.04, 1.2, 1.8) : null
  if (shown !== null) form = p.sex === 'female' ? Math.max(form, shown) : (form + shown) / 2
  return (m.share * clamp(p.bodyKg, 40, 110) * sex * age * form) / 0.45
}

/** How much one weight tells about another. */
function kinship(a: GuidedMachine, b: GuidedMachine): number {
  if (a.job === b.job) return a.main[0] === b.main[0] ? 2 : 1
  return UPPER.includes(a.job) === UPPER.includes(b.job) ? 0.5 : 0.25
}

export interface Known { load: number; reps: number; pins?: boolean }
export interface Guess { best: number; /** Something like it is already found. */ sure: boolean }

export function guess(m: GuidedMachine, p: Lifter, known: Readonly<Record<string, Known>> = {}): Guess {
  const start = expected(m, p)
  let sum = 0, weight = 0.7, near = 0
  for (const [id, k] of Object.entries(known)) {
    // Numbers on a stack mean something else on every machine.
    if (id === m.id || !isWeighted(id) || k.pins || !(k.load > 0)) continue
    const other = machine(id)
    const like = kinship(m, other)
    sum += like * Math.log(clamp(bestOf(k.load, k.reps + spare(p)) / expected(other, p), 0.4, 3))
    weight += like
    if (like >= 1) near += like
  }
  return { best: start * Math.exp(sum / weight), sure: near >= 1 }
}

export const below = (kg: number, g: Grain): number => Math.max(g.least, Math.floor(kg / g.step + 0.02) * g.step)

/** The first test set: clearly too light for almost everybody. */
export const firstTry = (g: Guess, p: Lifter, grain: Grain): number => below(g.best * (gentle(p) ? 0.35 : g.sure ? 0.6 : 0.55), grain)

/** The most test sets there may be. */
export const mostTries = (g: Guess): number => (g.sure ? 3 : 4)

export type Step =
  | { do: 'again'; load: number; way: 'up' | 'down' }
  /** `sure` is false when the test sets ran out before one was hard enough to say. */
  | { do: 'found'; load: number; sure: boolean }
  /** Even the lightest is too heavy. */
  | { do: 'least'; load: number }

/** What the last test set, answered, leads to. `reps`: how many the working sets will ask for. */
export function after(tries: readonly Try[], most: number, reps: number, p: Lifter, grain: Grain): Step {
  const last = tries[tries.length - 1]
  const could = last.reps + (last.more ?? 0)
  const best = could < 1 ? last.load * 0.85 : bestOf(last.load, could)
  const work = below(best * share(reps + spare(p)), grain)
  const over = tries.length >= most
  if (could < 5 && last.load <= grain.least) return { do: 'least', load: grain.least }
  if ((last.more ?? 0) >= FAR) {
    // Far too light: how far is not known. Up, but never near what could only be lifted once.
    const up = (x: number): number => Math.max(last.load + grain.step, below(last.load * x, grain))
    const endless = (last.more ?? 0) >= ENDLESS
    if (over) return { do: 'found', load: endless ? up(gentle(p) ? 1.1 : UP.far) : Math.max(last.load, work), sure: false }
    return { do: 'again', load: up(endless ? (gentle(p) ? 1.25 : UP.endless) : gentle(p) ? 1.1 : UP.far), way: 'up' }
  }
  // Too heavy to say much: once more, lighter.
  if (could < 4 && !over) return { do: 'again', load: Math.min(last.load - grain.step, below(best * share(TEST_REPS + 4), grain)) || grain.least, way: 'down' }
  return { do: 'found', load: work, sure: true }
}

export const grainOf = (id: string, pins = false): Grain => (pins ? { step: PIN_KG, least: PIN_KG } : { step: machine(id).step, least: leastOf(machine(id)) })
