/** How much the coach understands without the language model, on the same questions as it. */
import { readFileSync, writeFileSync } from 'node:fs'
import { expect, it } from 'vitest'
import { check } from '../src/know/check'
import { guess } from '../src/know/guess'
import { alarm } from '../src/train/rules'
import { type Item, right } from './know-key'

const read = (f: string): Item[] => readFileSync(new URL(`../../tools/know/data/${f}.jsonl`, import.meta.url), 'utf8').trim().split('\n').map((l) => JSON.parse(l) as Item)
/** Least share that has to be right; `orders3` was new when the rules were first run on it (90 of 120). */
const LEAST: Record<string, number> = { dev: 0.9, test: 0.87, test2: 0.89, test3: 0.76, orders: 0.7, orders2: 0.8, orders3: 0.88 }
it.each(Object.keys(LEAST))('understands most of %s by its words', (f) => {
  const rows = read(f).map((i) => { const q = alarm(i.text) === 'unwell' ? { ask: 'danger' as const } : check(guess(i.text), i.text); return { i, q, ok: right(i, q) } })
  const good = rows.filter((r) => r.ok).length
  if (process.env.GUESS_OUT) writeFileSync(`${process.env.GUESS_OUT}.${f}`, `${good}/${rows.length}\n${rows.filter((r) => !r.ok).map((r) => `${r.i.id} | ${r.i.text} | ${JSON.stringify(r.i.gold)} | ${JSON.stringify(r.q)}`).join('\n')}\n`)
  expect(good / rows.length).toBeGreaterThanOrEqual(LEAST[f])
})
