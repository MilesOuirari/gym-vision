/** The list of warning words that runs beside the language model must not cry wolf. */
import { readdirSync, readFileSync } from 'node:fs'
import { expect, it } from 'vitest'
import { alarm } from '../src/train/rules'

const dir = new URL('../../tools/coach/data/', import.meta.url)

it('hardly ever stops a workout that is going well', () => {
  let fine = 0
  const wrongly: string[] = []
  for (const file of readdirSync(dir).filter((f) => f.endsWith('.train.jsonl'))) {
    for (const line of readFileSync(new URL(file, dir), 'utf8').trim().split('\n')) {
      const x = JSON.parse(line) as { out: string; text: string }
      if (x.out.includes('unwell')) continue
      fine++
      if (alarm(x.text) === 'unwell') wrongly.push(x.text)
    }
  }
  expect(fine).toBeGreaterThan(10_000)
  // Most of these are look-alikes written to be tricky ("my friend felt dizzy"); the app then asks.
  expect(wrongly.length, wrongly.join('\n')).toBeLessThan(80)
})
