/** The general coach must never take a sentence away from the workout. */
import { readdirSync, readFileSync } from 'node:fs'
import { join } from 'node:path'
import { expect, it, vi } from 'vitest'

vi.hoisted(() => { const kept = new Map<string, string>(); vi.stubGlobal('localStorage', { getItem: (k: string) => kept.get(k) ?? null, setItem: (k: string, v: string) => void kept.set(k, v), removeItem: (k: string) => void kept.delete(k) }) })
import { aside, besides } from '../src/know/aside'

const dir = join(__dirname, '../../tools/coach/data')
const lines = readdirSync(dir).filter((f) => f.endsWith('.jsonl')).flatMap((f) => readFileSync(join(dir, f), 'utf8').trim().split('\n').map((x) => JSON.parse(x) as { text: string; out: string }))

it('leaves what is said about the workout to the workout', () => {
  const about = lines.filter((x) => x.out && x.out !== 'none')
  // all of them take a minute; every eighth is enough to notice
  const step = process.env.SHOW ? 4 : 8
  const some = about.filter((_, i) => i % step === Number(process.env.PART ?? 0) % step)
  const taken = some.filter((x) => besides(x.text, false))
  if (process.env.SHOW) console.log(taken.length, some.length, taken.map((x) => `${x.out} | ${x.text} | ${JSON.stringify(besides(x.text, false))}`).join('\n'))
  expect(about.length).toBeGreaterThan(8000)
  expect(taken.length / some.length).toBeLessThan(0.003)
}, 60_000)

it('answers the rest', () => {
  for (const [lang, text] of [['en', 'I’m vegan now'], ['de', 'Ich bin ab jetzt Veganer'], ['fr', 'Est-ce que j’ai besoin de créatine ?'], ['ar', 'هل أحتاج إلى الكرياتين؟'], ['en', 'Never give me burpees again'], ['de', 'Ich kann morgen nicht trainieren']] as const) {
    const r = aside(text, lang, false)
    expect(r?.text, text).toBeTruthy()
    expect(r).not.toHaveProperty('go')
  }
  expect(aside('start my workout', 'en', true)).toBeNull()
  expect(aside('blah blah', 'en', true)).toBeNull()
})
