/**
 * One question to the coach, from the words to the answer. The language model does what it is good
 * at: it sees what is meant, in four languages. The answer is looked up and said in sentences the app
 * has ready. Tried and left out: letting the model word the answers. Advice took longer and was no
 * better, and its instructions for machines in German and French were partly wrong.
 */
import type { MuscleId } from '../contracts/body'
import type { Lang } from '../contracts/catalogue'
import { type Done, doIt } from '../live/brief'
import { todayNow } from '../person/use'
import type { Wish } from '../person/tell'
import { personWords } from '../person/words'
import { meaningOf } from '../screens/person/names'
import { alarm } from '../train/rules'
import { wordsIn } from '../train/words'
import { type Answer, answer } from './answer'
import { check } from './check'
import { musclesOf } from './graph'
import { asked } from './prompt'
import { grammarFor, type Query, readQuery, wishesOf } from './query'
import { listed, speech } from './speech'

/** What learnt which instructions (prompt.ts). */
export const TO_UNDERSTAND = 0

export interface Engine {
  /** Nothing outside of `grammar` can come back, and at most so many tokens. */
  ask(slot: number, text: string, grammar: string, most: number): Promise<string>
}

export interface Reply {
  kind: 'danger' | 'done' | 'answer'
  query: Query
  text: string
  /** Said after it: the person's own numbers, and warnings. */
  after: string[]
  items: string[]
  heat: Partial<Record<MuscleId, number>>
  go?: string
  undo?: () => void
}

const heatOf = (a: Answer): Reply['heat'] => a.heat ?? (a.items[0] ? Object.fromEntries(musclesOf(a.items[0]).map((m) => [m.id, m.w])) : {})

const danger = (lang: Lang): Reply => ({ kind: 'danger', query: { ask: 'danger' }, text: wordsIn(lang)('say_unwell'), after: [], items: [], heat: {} })

const LATER: ReadonlyArray<Wish['k']> = ['weight', 'days', 'skill', 'aim']

export function carriedOut(ws: Wish[], query: Query, lang: Lang, weight: (kg: number) => string): Reply {
  const p = personWords(lang)
  const did: Done = doIt(ws)
  const said = ws.map((w) => meaningOf(w, p, lang, 'kg' in w ? weight(w.kg) : '').replace(/\.$/, ''))
  const care = ws.some((w) => w.k === 'sore') ? [answer({ ask: 'find', spare: ['knee'] }, lang).care ?? ''] : []
  // What it means for today, where it changes today.
  const today = ws.some((w) => !LATER.includes(w.k)) ? answer({ ask: 'mine', what: 'today' }, lang) : null
  return { kind: 'done', query, text: speech(lang)('done', { list: `${listed(said, lang)}.` }), after: [...(today?.say ? [today.say] : []), ...care], items: today?.items ?? [], heat: today?.heat ?? {}, undo: did.undo }
}

/** The answer to something that is understood already: a chip was tapped, or the model has read it. */
export function answered(q: Query, lang: Lang, weight: (kg: number) => string = (kg) => `${kg} kg`): Reply {
  if ('do' in q) {
    const ws = wishesOf(q.do)
    if (ws.length) return carriedOut(ws, q, lang, weight)
    q = { ask: 'other' }
  }
  if ('ask' in q && q.ask === 'danger') return danger(lang)
  const a = answer(q, lang, new Set(todayNow().person.passed))
  return {
    kind: 'answer', query: q, text: a.say, after: [a.own, a.care].filter((x): x is string => !!x), items: a.items, heat: heatOf(a),
    ...(a.go ? { go: a.go } : {}),
  }
}

/**
 * `last`: the movement that was talked about, for "and what is easier?". Without `engine` only what
 * key words can tell is understood: changes to the plan, pain, supplements.
 */
export async function reply(text: string, lang: Lang, last: string | undefined, engine: Engine | null, weight?: (kg: number) => string): Promise<Reply> {
  // A sign of danger never waits for a model.
  if (alarm(text) === 'unwell') return danger(lang)
  let q: Query = { ask: 'other' }
  if (engine) q = readQuery(await engine.ask(TO_UNDERSTAND, asked(text, last), grammarFor(text, last), 60)) ?? q
  return answered(check(q, text), lang, weight)
}

/** What one could ask next, about the first thing in the answer. */
export function nextAsks(r: Reply): Array<{ key: 'how' | 'easier' | 'harder' | 'instead' | 'muscles' | 'why' | 'food' | 'vitamins' | 'week'; query: Query }> {
  const q = r.query
  if (r.kind !== 'answer' || 'do' in q) return []
  if (q.ask === 'mine') return (q.what === 'food' ? (['vitamins'] as const) : q.what === 'vitamins' ? (['food'] as const) : (['why', 'week', 'food'] as const).filter((w) => w !== q.what)).map((what) => ({ key: what, query: { ask: 'mine', what } }))
  if (q.ask === 'topic' || q.ask === 'substance') return (['food', 'vitamins'] as const).map((what) => ({ key: what, query: { ask: 'mine', what } }))
  const of = r.items[0]
  if (!of) return []
  return (['how', 'easier', 'harder', 'instead', 'muscles'] as const).filter((k) => k !== q.ask).map((k) => ({ key: k, query: { ask: k, of } }))
}
