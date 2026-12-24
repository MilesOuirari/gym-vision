/**
 * Said in the middle of a workout or a run, but not about it: "I'm vegan now", "do I need creatine?",
 * "never give me burpees again". The workout's own understanding comes first; this answers the rest,
 * by the rules alone, because the phone is busy enough.
 */
import type { Lang } from '../contracts/catalogue'
import { ASKS } from '../person/orders'
import { plain, type Wish } from '../person/tell'
import { check } from './check'
import { answered, type Reply } from './coach'
import { guess } from './guess'
import { type Query, wishesOf } from './query'

/** These always mean the plan and the app, never the set one is doing. Being ill is not among them: in the middle of training that is a warning. */
const LASTING: ReadonlyArray<Wish['k']> = ['minutes', 'havenot', 'have', 'days', 'on', 'off', 'train', 'never', 'allow', 'eat', 'avoid', 'eats', 'meals', 'style', 'fasting', 'first_meal', 'train_at', 'goal_weight', 'pace', 'stop_diet', 'lang', 'calm', 'name', 'age', 'height', 'pulse', 'since', 'best', 'pregnant', 'skill']
/** These would leave the workout, or start another one. */
const LEAVES: ReadonlyArray<Wish['k']> = ['start', 'open']

const sure = (q: Query, text: string): boolean => 'do' in q
  ? wishesOf(q.do).length > 0 && wishesOf(q.do).every((w) => LASTING.includes(w.k))
  // "The iron" is what many call the weights, and "my sugar is low" is a warning.
  : (q.ask === 'substance' && !['iron', 'sugars'].includes(q.of) && (/[?؟]/.test(text) || ASKS.test(plain(text)))) || (q.ask === 'mine' && (q.what === 'food' || q.what === 'vitamins') && (/[?؟]/.test(text) || ASKS.test(plain(text))))

/** What was asked beside the workout. `lost`: the workout itself did not understand it. */
export function besides(text: string, lost: boolean, last?: string): Query | null {
  const q = check(guess(text, last), text)
  if (!lost && !sure(q, text)) return null
  if ('ask' in q ? q.ask === 'other' || q.ask === 'danger' || q.ask === 'unknown' : wishesOf(q.do).some((w) => LEAVES.includes(w.k)) || !wishesOf(q.do).length) return null
  return q
}

export function aside(text: string, lang: Lang, lost: boolean, last?: string, weight?: (kg: number) => string): Reply | null {
  const q = besides(text, lost, last)
  if (!q) return null
  // Nothing opens in the middle of a set: only the words are kept.
  const { go: _go, now: _now, ...said } = answered(q, lang, weight)
  return said
}
