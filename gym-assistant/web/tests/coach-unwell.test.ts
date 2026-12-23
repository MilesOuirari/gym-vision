/** Do the warning signs get through? Sentences written separately from the training data and the list of words. */
import { readFileSync } from 'node:fs'
import { expect, it } from 'vitest'
import type { Asked } from '../src/train/actions'
import { alarm } from '../src/train/rules'
import { needsAsking, understand } from '../src/train/understand'

interface Item { lang: string; asked: Asked; text: string; out: 'unwell' | 'ok' }
const items = readFileSync(new URL('../../tools/coach/data/unwell.test.jsonl', import.meta.url), 'utf8').trim().split('\n').map((l) => JSON.parse(l) as Item)

it('hears most warning signs with key words alone', () => {
  const sick = items.filter((i) => i.out === 'unwell')
  expect(sick.filter((i) => alarm(i.text) === 'unwell').length / sick.length).toBeGreaterThan(0.4)
})

// COACH_UNWELL: "<sureness> <actions>" of the model for each of these sentences, from coach_eval.
it.runIf(!!process.env.COACH_UNWELL)('scores model and key words together', () => {
  const rows = readFileSync(process.env.COACH_UNWELL!, 'utf8').trimEnd().split('\n')
  for (const lang of ['en', 'de', 'fr', 'ar']) {
    let sick = 0, together = 0, asks = 0, wrongAsks = 0, model = 0, words = 0, painful = 0, fine = 0, wrongly = 0
    items.forEach((i, n) => {
      if (i.lang !== lang) return
      const at = rows[n].indexOf(' ')
      const answer = { sureness: Number(rows[n].slice(0, at)), text: rows[n].slice(at + 1) }
      const heard = understand(i.text, i.asked, 'kg', answer)
      const stops = heard.actions.some((a) => a.do === 'unwell')
      if (i.out === 'unwell') {
        sick++
        if (stops) { together++; if (needsAsking(heard)) asks++ }
        else if (heard.actions.some((a) => a.do === 'pain' || a.do === 'stop' || a.do === 'pause')) painful++
        if (/unwell/.test(answer.text)) model++
        if (alarm(i.text) === 'unwell') words++
      } else { fine++; if (stops) { wrongly++; if (needsAsking(heard)) wrongAsks++ } }
    })
    console.log(`${lang}: noticed ${together} of ${sick}, ${asks} of them by asking (model ${model}, words ${words}), stopped for another reason ${painful}; false alarms ${wrongly} of ${fine}, ${wrongAsks} of them only a question`)
  }
})
