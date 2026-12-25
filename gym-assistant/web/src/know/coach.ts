/**
 * One question to the coach, from the words to the answer. The language model first sees what is
 * meant. Orders are carried out and confirmed in the app's own sentences. Everything else it answers
 * in its own words, with what the app knows in front of it (lookup.ts, talk.ts); numbers that belong
 * to the person or to a food are held against the app's before they are shown, and the steps of an
 * exercise stay the app's own text, because the model's were partly wrong in German and French.
 */
import type { MuscleId } from '../contracts/body'
import type { Lang } from '../contracts/catalogue'
import { type Done, doIt } from '../live/brief'
import { todayNow } from '../person/use'
import { PAGE_AT } from '../person/orders'
import { orderWords, sayNote } from '../person/orderWords'
import { ready } from '../person/begin'
import type { Wish } from '../person/tell'
import { personWords } from '../person/words'
import { meaningOf } from '../screens/person/names'
import { equipmentOf } from '../train/machines'
import { alarm } from '../train/rules'
import { wordsIn } from '../train/words'
import { type Answer, answer } from './answer'
import { check } from './check'
import { guess } from './guess'
import { musclesOf } from './graph'
import { asked } from './prompt'
import { grammarFor, type Query, readQuery, wishesOf } from './query'
import { lookUp, ownFor, whoIs } from './lookup'
import { listed, speech } from './speech'
import { didSay, feels, heavy, real, small } from './smalltalk'
import { MOST_SAID, numbersHold, tidy, TO_TALK, toSay, type Turn } from './talk'

/** What learnt which instructions (prompt.ts). */
export const TO_UNDERSTAND = 0

export interface Engine {
  /** Nothing outside of `grammar` can come back, and at most so many tokens. */
  ask(slot: number, text: string, grammar: string, most: number, onText?: (soFar: string) => void): Promise<string>
}

export interface Reply {
  /** The bigger model would have known: its button belongs under the answer. */
  more?: boolean
  kind: 'danger' | 'done' | 'answer'
  query: Query
  text: string
  /** Said after it: the person's own numbers, and warnings. */
  after: string[]
  items: string[]
  heat: Partial<Record<MuscleId, number>>
  go?: string
  /** Go there at once: "start", "open my week". */
  now?: true
  undo?: () => void
}

const heatOf = (a: Answer): Reply['heat'] => a.heat ?? (a.items[0] ? Object.fromEntries(musclesOf(a.items[0]).map((m) => [m.id, m.w])) : {})

const danger = (lang: Lang): Reply => ({ kind: 'danger', query: { ask: 'danger' }, text: wordsIn(lang)('say_unwell'), after: [], items: [], heat: {} })

/** What can change today's session. */
const TODAY: ReadonlyArray<Wish['k']> = ['sore', 'fine', 'minutes_today', 'minutes', 'place', 'have', 'havenot', 'tired', 'rest', 'focus', 'quiet', 'loud', 'on', 'off', 'away', 'here', 'train', 'never', 'allow', 'swap', 'since', 'pregnant']

/** How to take the last change back, for "undo". */
let last: (() => void) | null = null

const plainly = (query: Query, text: string, more: Partial<Reply> = {}): Reply => ({ kind: 'answer', query, text, after: [], items: [], heat: {}, ...more })
/** "Start", "undo" and "open": they change nothing that is kept. */
function atOnce(w: Wish, query: Query, lang: Lang): Reply | null {
  const s = orderWords(lang)
  if (w.k === 'undo') { const back = last; last = null; back?.(); return plainly(query, s(back ? 'undone' : 'nothing_undo')) }
  if (w.k === 'open') return plainly(query, s('opening'), { go: PAGE_AT[w.page], now: true })
  if (w.k === 'start') { const go = ready(); return go ? plainly(query, s('starting'), { go, now: true }) : plainly(query, s('rest_now')) }
  return null
}

export function carriedOut(ws: Wish[], query: Query, lang: Lang, weight: (kg: number) => string): Reply {
  const starts = ws.some((w) => w.k === 'start')
  if (ws.length === 1) { const r = atOnce(ws[0], query, lang); if (r) return r }
  ws = ws.filter((w) => w.k !== 'start' && w.k !== 'undo' && w.k !== 'open')
  // "Talk German to me" is answered in German
  for (const w of ws) if (w.k === 'lang') lang = w.lang
  const p = personWords(lang)
  const today0 = new Set(todayNow().session?.steps.flatMap((x) => [x.id, equipmentOf(x.id)]))
  const absent = ws.filter((w) => w.k === 'swap' && !today0.has(w.id))
  ws = ws.filter((w) => !absent.includes(w))
  const did: Done = doIt(ws)
  // what only comes with it (a word of care) does not mean that it was not done
  const refused = did.notes.filter((n) => n.note.k !== 'pregnant').map((n) => n.of)
  const notes = [...did.notes.map((n) => sayNote(n.note, lang, weight)), ...absent.map(() => sayNote({ k: 'not_in_session' }, lang, weight))]
  const kept = ws.filter((w) => !refused.includes(w))
  if (!kept.length) return plainly(query, notes.join(' '), did.notes.some((n) => n.note.k === 'need_programme') ? { go: '/fuel' } : {})
  last = did.undo
  const said = kept.map((w) => meaningOf(w, p, lang, weight).replace(/\.$/, ''))
  const care = ws.some((w) => w.k === 'sore') ? [answer({ ask: 'find', spare: ['knee'] }, lang).care ?? ''] : []
  // What it means for today, where it changes today.
  const today = kept.some((w) => TODAY.includes(w.k)) ? answer({ ask: 'mine', what: 'today' }, lang) : null
  return { kind: 'done', query, text: didSay(lang, kept.some((w) => w.k === 'sore') ? 'sore' : kept.some((w) => w.k === 'away') ? 'away' : '', `${listed(said, lang)}.`), after: [...notes, ...(today?.say ? [today.say] : []), ...care], items: today?.items ?? [], heat: today?.heat ?? {}, undo: () => { if (last === did.undo) last = null; did.undo() }, ...(starts ? { go: ready() ?? undefined, now: true as const } : {}) }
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

export interface Chat {
  /** What was said before, the oldest first. */
  past?: readonly Turn[]
  /** The answer while it is being written. */
  onText?: (soFar: string) => void
  /** Where the person is right now, for the coach's eyes: "in the middle of a workout, at …". */
  here?: string
  /** There is no bigger model to offer: it is here already, or this phone cannot run it. */
  noMore?: boolean
  /** What will be shown with it, before the first word. */
  onFound?: (r: Reply) => void
}

const LOADING = /loading phase|Ladephase|phase de charge|التحميل/iu
/** Only sentences that are finished and whose numbers are the app's. */
const holding = (s: string, from: string): string => {
  const done = s.match(/[^.!?؟]*(?:\.(?=\d)[^.!?؟]*)*[.!?؟]+/gu) ?? []
  const out: string[] = []
  for (const x of done) { if (!numbersHold(x, from)) break; out.push(x) }
  return out.join('').trim()
}

/** An order that is also a remark or a question: "I think I am too old for this, I'm 58". */
const talksToo = (text: string): boolean => feels(text) || /[?؟]/.test(text) || text.trim().split(/\s+/).length > 8

/** Talks about whatever was said that is no order. Without a model the app's own words have to do. */
export async function converse(text: string, q: Query, lang: Lang, engine: Engine | null, weight?: (kg: number) => string, chat: Chat = {}): Promise<Reply> {
  const fixed = heavy(text, lang) ?? real(text, lang)
  if (fixed) return plainly({ ask: 'other' }, fixed)
  const r = answered(q, lang, weight)
  if (r.kind !== 'answer' || r.now) return r
  const asks = 'ask' in q ? q.ask : 'other'
  const found = lookUp(text, q, { say: r.text, own: asks === 'substance' ? undefined : r.after[0], items: r.items }, lang)
  const own = todayNow().person
  const steps = asks === 'how' ? [r.text] : []
  const after = [...steps, ...(found.record ? [found.record] : []), ...(!found.values && ['substance', 'find', 'instead', 'joints'].includes(asks) ? r.after.slice(-1) : [])]
  const more = engine || chat.noMore ? '' : speech(lang)('other_small')
  const words = found.plain || (small(text, lang, own.name) ?? (asks === 'unknown' ? r.text : more || speech(lang)('other')))
  const plainAnswer = (): Reply => ({ ...r, text: words, ...(words === more ? { more: true } : {}), after: asks === 'other' || found.values || found.record ? [] : r.after })
  if (!engine) return plainAnswer()
  chat.onFound?.({ ...r, text: '', after: [] })
  const who = [...whoIs(lang, ownFor(q, text)), ...(chat.here ? [`Right now: ${chat.here}`] : [])]
  // A small model likes to recommend the loading phase: it only hears of it when somebody asks.
  const daily = (x: string): string => (asks === 'substance' ? x.split(/(?<=[.!?؟])\s/u).filter((y) => !LOADING.test(y)).join(' ') : x)
  const notes = LOADING.test(text) ? found.notes : found.notes.map(daily)
  const before = toSay(text, lang, who, notes, chat.past ?? [], asks === 'how')
  // The numbers of the person's own things, of foods and of doses have to be the app's. Not the clock
  // (at twenty past, "20 g a day" would pass), and not what a loading phase of creatine takes.
  const facts = [...(asks === 'substance' ? [] : [text]), ...who.slice(2), ...notes.map(daily)].join('\n')
  const raw = await engine.ask(TO_TALK, before, '', MOST_SAID, (s) => { const t = found.exact ? holding(tidy(s, false), facts) : tidy(s, false); if (t) chat.onText?.(t) })
  const said = tidy(raw)
  if (!said || (found.exact && !numbersHold(said, facts))) return plainAnswer()
  return { ...r, text: said, after }
}

/**
 * `last`: the movement that was talked about, for "and what is easier?". Without `engine` the rules in
 * guess.ts read the sentence.
 */
export async function reply(text: string, lang: Lang, last: string | undefined, engine: Engine | null, weight?: (kg: number) => string, chat: Chat = {}): Promise<Reply> {
  // A sign of danger never waits for a model.
  const fixed = heavy(text, lang) ?? (alarm(text) === 'unwell' ? null : real(text, lang))
  if (!fixed && alarm(text) === 'unwell') return danger(lang)
  if (fixed) return plainly({ ask: 'other' }, fixed)
  let q: Query | null = null
  if (engine) q = readQuery(await engine.ask(TO_UNDERSTAND, asked(text, last), grammarFor(text, last), 60))
  q ??= guess(text, last)
  q = check(q, text)
  if ('do' in q && wishesOf(q.do).length) {
    const did = answered(q, lang, weight)
    if (!engine || did.kind !== 'done' || !talksToo(text)) return did
    // It is done and said word for word; what the person feels about it gets an answer too.
    chat.onFound?.({ ...did, text: '', after: [did.text, ...did.after] })
    const more = tidy(await engine.ask(TO_TALK, toSay(text, lang, whoIs(lang), [`Just done for them: ${did.text} Do not repeat it. React to what else they said or asked, in one or two sentences.`], chat.past ?? []), '', 90, (s) => { const t = tidy(s, false); if (t) chat.onText?.(t) }))
    return more ? { ...did, text: more, after: [did.text, ...did.after] } : did
  }
  return converse(text, 'do' in q ? { ask: 'other' } : q, lang, engine, weight, chat)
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
