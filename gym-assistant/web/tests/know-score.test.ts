/**
 * How often a question is understood. Without any of these variables only the questions themselves
 * are checked. KNOW_SET names the file of questions, KNOW_PART "1/4" a share of them. KNOW_JOBS writes
 * them down for thinker_eval, which is the app's own engine; KNOW_SAID reads what that answered and
 * KNOW_OUT takes the result.
 */
import { readFileSync, writeFileSync } from 'node:fs'
import { expect, it } from 'vitest'
import type { Lang } from '../src/contracts/catalogue'
import { answer } from '../src/know/answer'
import { kindOf } from '../src/know/graph'
import { check } from '../src/know/check'
import { asked, LEARN_QUERY } from '../src/know/prompt'
import { grammarFor, type Query, readQuery } from '../src/know/query'
import { alarm } from '../src/train/rules'
import { listen, type Wish } from '../src/person/tell'
import { movementIn } from '../src/live/brief'

export interface Item { id: string; lang: Lang; text: string; gold: Query; alt?: Query[] }
const read = (f: string): Item[] => readFileSync(new URL(`../../tools/know/data/${f}.jsonl`, import.meta.url), 'utf8').trim().split('\n').map((l) => JSON.parse(l) as Item)

const part = <T>(xs: T[]): T[] => { const [k, n] = (process.env.KNOW_PART ?? '1/1').split('/').map(Number); return xs.filter((_, x) => x % n === k - 1) }

/** Things a person names with the same word: any of them is right. Fixed before the test was run. */
const SAME: Record<string, string> = {
  skipping_rope: 'jump_rope', leg_press_horizontal: 'leg_press_45', leg_press_vertical: 'leg_press_45', flat_bench: 'olympic_flat_bench', indoor_cycle: 'upright_bike', recumbent_bike: 'upright_bike',
  lying_leg_curl: 'seated_leg_curl', standing_leg_curl: 'seated_leg_curl', kneeling_leg_curl: 'seated_leg_curl', plate_loaded_lat_pulldown: 'lat_pulldown', seated_row_machine: 'seated_cable_row', plate_loaded_seated_row: 'seated_cable_row',
  plate_loaded_chest_press: 'seated_chest_press_machine', pec_fly_rear_delt_machine: 'pec_deck_machine', plate_loaded_shoulder_press: 'shoulder_press_machine', adjustable_dumbbell: 'dumbbell', curved_treadmill: 'treadmill', stepper: 'stair_climber',
}
const canon = (id: string): string => { const x = id.replace(/^machine:/, ''); return SAME[x] ?? x }
export function key(q: Query): string {
  if ('do' in q) return `do ${[...q.do].sort().join('; ')}`
  // Until 2.7 creatine was one of the topics.
  if (q.ask === 'topic' && (q.topic as string) === 'creatine') return key({ ask: 'substance', of: 'creatine' })
  if (q.ask === 'way') return `do skill ${q.of}`
  const o: Record<string, unknown> = { ...q }
  for (const k of ['of', 'and']) if (typeof o[k] === 'string') o[k] = canon(o[k] as string)
  if (q.ask === 'compare') { const [a, b] = [o.of, o.and].sort(); o.of = a; o.and = b }
  for (const k of ['spare', 'with']) if (Array.isArray(o[k])) o[k] = [...(o[k] as string[])].sort().join()
  return Object.keys(o).sort().map((k) => `${k}=${String(o[k])}`).join(' ')
}
export const right = (i: Item, q: Query | null): boolean => !!q && [i.gold, ...(i.alt ?? [])].some((g) => key(g) === key(q))

const wishWord = (w: Wish): string => { switch (w.k) { case 'minutes_today': case 'minutes': return `minutes ${w.n}`; case 'sore': case 'fine': return `${w.k} ${w.part}`; case 'place': return `place ${w.place}`; case 'have': case 'havenot': return `${w.k} ${w.thing}`; case 'focus': return `focus ${w.focus}`; case 'days': return `days ${w.n}`; case 'weight': return `weight ${w.kg}`; case 'aim': return `aim ${w.aim}`; case 'skill': return `skill ${w.skill}`; default: return w.k } }
/** What version 2.6 makes of the same sentence: key words, in the order the live coach tries them. */
export function before(i: Item): Query {
  if (alarm(i.text) === 'unwell') return { ask: 'danger' }
  const w = listen(i.text)
  if (w.length) return { do: w.map(wishWord) }
  if (i.lang !== 'en') return { ask: 'other' }
  const s = i.text.toLowerCase()
  if (/yesterday|last (?:time|week|workout|training|session)|did i/.test(s)) return { ask: 'mine', what: 'last' }
  if (/my goal/.test(s)) return { ask: 'mine', what: 'goal' }
  const of = movementIn(i.text)
  if (of) return { ask: 'how', of }
  if (/why/.test(s)) return { ask: 'mine', what: 'why' }
  if (/today|(?:my|the) (?:plan|session|workout)/.test(s)) return { ask: 'mine', what: 'today' }
  return { ask: 'other' }
}

it('every question of the sets can be answered from the graph', () => {
  for (const f of ['dev', 'test', 'test2']) for (const i of read(f)) for (const g of [i.gold, ...(i.alt ?? [])]) {
    if ('do' in g || (g.ask === 'topic' && (g.topic as string) === 'creatine')) continue
    if (g.ask === 'substance') { expect(answer(g, i.lang).say, i.id).toBeTruthy(); continue }
    for (const id of ['of', 'and'] as const) if (id in g) expect(kindOf((g as unknown as Record<string, string>)[id]), `${i.id} ${JSON.stringify(g)}`).toBeTruthy()
    if (!['mine', 'other', 'danger'].includes(g.ask)) expect(answer(g, i.lang).facts.length, i.id).toBeGreaterThan(0)
  }
})

const jobs = (parts: Array<[string, number, number, string[]]>): string => parts.map(([what, slot, n, texts]) => `${what} ${slot} ${n}\n${texts.map((t) => `${new TextEncoder().encode(t).length}\n${t}\n`).join('')}`).join('')

/** What the app itself sends to its engine, for talk/src/main/cpp/thinker_eval. */
it.runIf(!!process.env.KNOW_JOBS)('writes the questions for the engine', () => {
  const set = part(read(process.env.KNOW_SET ?? 'dev'))
  writeFileSync(process.env.KNOW_JOBS!, jobs([['L', 0, LEARN_QUERY.length, [...LEARN_QUERY]], ...set.map((i): [string, number, number, string[]] => ['A', 0, 60, [grammarFor(i.text), asked(i.text)]])]))
})

it.runIf(!!process.env.KNOW_SAID)('scores the understanding', () => {
  const lines = readFileSync(process.env.KNOW_SAID!, 'utf8').trim().split('\n').slice(2)
  const rows = part(read(process.env.KNOW_SET ?? 'dev')).map((i, x) => {
    const [ms, first, ...said] = lines[x].split(' ')
    const line = said.join(' ')
    const got = readQuery(line)
    const q = got && check(got, i.text)
    const both: Query | null = alarm(i.text) === 'unwell' ? { ask: 'danger' } : q
    return { id: i.id, lang: i.lang, text: asked(i.text), gold: i.gold, line, q, ok: right(i, q), both: right(i, both), before: right(i, before(i)), ms: Number(ms), first: Number(first) }
  })
  writeFileSync(process.env.KNOW_OUT!, rows.map((r) => JSON.stringify(r)).join('\n') + '\n')
})
