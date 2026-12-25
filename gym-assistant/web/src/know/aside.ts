/**
 * Said in the middle of a workout or a run, but not about it: "I'm vegan now", "do I need creatine?",
 * "never give me burpees again", or just a chat. The workout's own understanding comes first; this
 * answers the rest, by the rules, and with the bigger model where it is on the phone and nothing is
 * to be changed.
 */
import type { Lang } from '../contracts/catalogue'
import { ASKS } from '../person/orders'
import { plain, type Wish } from '../person/tell'
import { check } from './check'
import { answered, type Chat, converse, type Engine, type Reply } from './coach'
import { commonFor } from './common'
import { guess } from './guess'
import { type Query, wishesOf } from './query'
import { heavy, real, small } from './smalltalk'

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

const just = (text: string): Reply => ({ kind: 'answer', query: { ask: 'other' }, text, after: [], items: [], heat: {} })

export function aside(text: string, lang: Lang, lost: boolean, last?: string, weight?: (kg: number) => string): Reply | null {
  const fixed = heavy(text, lang) ?? (lost ? real(text, lang) : null)
  if (fixed) return just(fixed)
  const q = besides(text, lost, last)
  if (!q) {
    const kind = lost ? commonFor(text, lang)[0] ?? small(text, lang) : null
    return kind ? just(kind) : null
  }
  // Nothing opens in the middle of a set: only the words are kept.
  const { go: _go, now: _now, ...said } = answered(q, lang, weight)
  return said
}

/** The same for a sentence the workout could not place, in free words. An order is still only carried out. */
export async function asideFree(text: string, lang: Lang, engine: Engine, last?: string, weight?: (kg: number) => string, chat: Chat = {}): Promise<Reply | null> {
  const q = check(guess(text, last), text)
  if ('do' in q && wishesOf(q.do).length) return aside(text, lang, true, last, weight)
  const { go: _go, now: _now, ...said } = await converse(text, 'do' in q ? { ask: 'other' } : q, lang, engine, weight, { ...chat, noMore: true })
  return said
}
