/** How far the key words get without the language model, on the sentences tools/coach/evaluate.py scores the model with. */
import { readFileSync, writeFileSync } from 'node:fs'
import { expect, it } from 'vitest'
import { type Asked, type Phase, readActions, writeAction } from '../src/train/actions'
import { byRules } from '../src/train/rules'
import { needsAsking, understand } from '../src/train/understand'

interface Item { lang: string; phase: Phase; asked: Asked; text: string; out: string }
const items = readFileSync(new URL('../../tools/coach/data/test.jsonl', import.meta.url), 'utf8').trim().split('\n').map((l) => JSON.parse(l) as Item)
const written = (actions: ReturnType<typeof byRules>): string => actions.map(writeAction).join('; ')
const same = (a: string, b: string): boolean => a.split('; ').sort().join() === b.split('; ').sort().join()

it('reads every expected answer of the test sentences', () => {
  for (const i of items) { const read = readActions(i.out); expect(read, i.out).not.toBeNull(); expect(written(read!)).toBe(i.out) }
})

it('finds a good third of what is meant with key words alone', () => {
  const said = items.map((i) => written(byRules(i.text, i.asked)))
  if (process.env.COACH_RULES) writeFileSync(process.env.COACH_RULES, said.join('\n') + '\n')
  expect(said.filter((s, n) => same(s, items[n].out)).length / items.length).toBeGreaterThan(0.36)
})

// COACH_MODEL: what the model said, from `evaluate.py --save`. Scores what the person gets: both together.
it.runIf(!!process.env.COACH_MODEL)('scores model and key words together', () => {
  const rows = readFileSync(process.env.COACH_MODEL!, 'utf8').trimEnd().split('\n').map((l) => ({ sureness: Number(l.slice(0, l.indexOf(' '))), text: l.slice(l.indexOf(' ') + 1) }))
  let good = 0, asked = 0, wrong = 0, missed = 0, signs = 0, scares = 0
  items.forEach((i, n) => {
    const heard = understand(i.text, i.asked, 'kg', rows[n])
    const right = same(written(heard.actions), i.out)
    if (right) good++
    if (needsAsking(heard)) asked++
    else if (!right) wrong++
    if (!/unwell/.test(i.out) && !needsAsking(heard) && heard.actions.some((a) => a.do === 'unwell')) scares++
    if (/unwell/.test(i.out)) { signs++; if (!heard.actions.some((a) => a.do === 'unwell')) { missed++; console.log('MISSED', i.text) } }
  })
  console.log(`together: right ${good}/${items.length}, asked first ${asked}, wrong and unasked ${wrong}, unwell missed ${missed} of ${signs}, stopped for nothing ${scares}`)
})
