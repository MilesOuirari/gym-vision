import { beforeEach, describe, expect, it, vi } from 'vitest'
import type { Lang } from '../contracts/catalogue'
import { log } from '../person/log'
import { change, people, person } from '../person/person'
import { EMPTY, load, save } from '../screens/fuel/store'
import { commonFor } from './common'
import { converse, type Engine, reply } from './coach'
import { foodNotes, lookUp, recordNotes, topicFor, whoIs } from './lookup'
import { feels, heavy, real, small } from './smalltalk'
import { LEARN_TALK, numbersHold, tidy, toSay } from './talk'

vi.hoisted(() => {
  const kept = new Map<string, string>()
  Object.assign(globalThis, { localStorage: { getItem: (k: string) => kept.get(k) ?? null, setItem: (k: string, v: string) => { kept.set(k, v) }, removeItem: (k: string) => { kept.delete(k) }, clear: () => kept.clear() } })
})
const LANGS: readonly Lang[] = ['en', 'de', 'fr', 'ar']
/** Writes its answer word by word, as the phone does. */
function engine(line: string, spoken: string): Engine & { asked: string[] } {
  const asked: string[] = []
  return { asked, ask: async (slot, text, _g, _m, onText) => { asked.push(text); if (slot === 0) return line; spoken.split(' ').forEach((_, i, a) => onText?.(a.slice(0, i + 1).join(' '))); return spoken } }
}
beforeEach(() => { localStorage.clear(); people.set(null); log.set([]); save(EMPTY); change({ asked: true, name: 'Sam', places: ['gym'], days: [1, 2, 3, 4, 5, 6, 7] }) })

describe('normal questions', () => {
  it('get an answer in free words, also when they are not about training', async () => {
    for (const [lang, q] of [['en', 'what is the capital of Australia?'], ['de', 'Kennst du ein gutes Buch?'], ['fr', 'mon chef m’énerve'], ['ar', 'مين بنى الاهرامات؟']] as const) {
      const seen: string[] = []
      const m = engine('other', 'That is a fine answer.')
      const r = await reply(q, lang, undefined, m, undefined, { onText: (t) => seen.push(t) })
      expect(r.text).toBe('That is a fine answer.')
      expect(seen.length).toBeGreaterThan(2)
      expect(m.asked[1]).toContain(q)
    }
  })
  it('remember what was said before', async () => {
    const m = engine('other', 'Sure.')
    await reply('and why?', 'en', undefined, m, undefined, { past: [{ you: 'is bread bad?', coach: 'No, not at all.' }] })
    expect(m.asked[1]).toMatch(/They: is bread bad\?\nYou: No, not at all\./)
  })
  it('come with the person’s things only where they belong', async () => {
    const m = engine('other', 'Canberra.')
    await reply('what is the capital of Australia?', 'en', undefined, m)
    expect(m.asked[1]).not.toMatch(/Plan today/)
    const n = engine('mine today', 'Whole body.')
    await reply('what is on today?', 'en', undefined, n)
    expect(n.asked[1]).toMatch(/Plan today: /)
  })
  it('get friendly words without the model too', async () => {
    for (const [lang, q] of [['en', 'hey, how are you?'], ['de', 'Na, wie gehts?'], ['fr', 'salut, ça va ?'], ['ar', 'كيفك']] as const) {
      const r = await reply(q, lang, undefined, null)
      expect(r.text, q).toBeTruthy()
      expect(r.text, q).not.toMatch(/Gemma/)
    }
    expect((await reply('hi', 'en', undefined, null)).text).toContain('Sam')
    expect((await reply('does eating bread make me fat?', 'en', undefined, null)).text).toMatch(/Bread and carbs do not/)
    expect((await reply('what do you think of quantum physics', 'en', undefined, null)).text).toMatch(/Gemma/)
    expect(small('super, und was mache ich jetzt noch für meine Beine heute Abend', 'de')).toBeNull()
  })
})

describe('what must not depend on a model', () => {
  it('somebody who is not well gets fixed, kind words', async () => {
    for (const [lang, q] of [['en', 'I feel like nothing matters anymore'], ['en', 'i want to kill myself'], ['de', 'ich will nicht mehr leben'], ['fr', 'j’ai envie de mourir'], ['ar', 'بدي اموت'], ['en', 'I make myself throw up after eating']] as const) {
      const m = engine('other', 'Focus on the next rep!')
      const r = await reply(q, lang, undefined, m)
      expect(r.text, q).toBe(heavy(q, lang))
      expect(m.asked).toEqual([])
    }
    for (const q of ['I can’t go on, this set is hard', 'my pull-ups are hopeless', 'this is killing me', 'does it matter when I eat?', 'ich kann nicht mehr', 'tote Hose heute', 'I want to eat less']) expect(heavy(q, 'en'), q).toBeNull()
  })
  it('it never says that it is a person', async () => {
    for (const [lang, q] of [['en', 'are you a real person?'], ['de', 'Bist du ein Mensch?'], ['fr', 'Vous êtes un robot ?'], ['ar', 'هل انت روبوت؟']] as const) expect((await reply(q, lang, undefined, engine('other', 'Yes!'))).text, q).toBe(real(q, lang))
    expect(real('are you ready?', 'en')).toBeNull()
  })
  it('numbers of foods and of the person are the app’s', async () => {
    const wrong = await reply('how many calories are in 3 eggs?', 'en', undefined, engine('topic calories', 'Three eggs have about 700 calories.'))
    expect(wrong.text).toMatch(/150 g have about 233 kcal/)
    const seen: string[] = []
    await reply('how many calories are in 3 eggs?', 'en', undefined, engine('topic calories', 'Good question. That is about 700 calories.'), undefined, { onText: (t) => seen.push(t) })
    expect(seen.join()).not.toMatch(/700/)
    expect((await reply('how many calories are in 3 eggs?', 'en', undefined, engine('topic calories', 'About 233 calories.'))).text).toBe('About 233 calories.')
  })
  it('orders are confirmed word for word, and a feeling gets an answer of its own', async () => {
    const plain = await reply('only 20 minutes today', 'en', undefined, engine('do minutes 20', 'You have 90 minutes!'))
    expect(plain.text).toMatch(/20 minutes today\.$/)
    const r = await reply('I ate a pizza and feel guilty', 'en', undefined, engine('do ate', 'No need to feel guilty, enjoy it.'))
    expect(r.kind).toBe('done')
    expect(r.text).toBe('No need to feel guilty, enjoy it.')
    expect(r.after[0]).toMatch(/pizza/i)
    r.undo!()
    expect(Object.values(load().logs).flatMap((d) => d.entries)).toEqual([])
    expect(feels('only 20 minutes today')).toBe(false)
    expect(feels('je suis nul en sport')).toBe(true)
  })
  it('in the middle of a workout nothing is changed by talking', async () => {
    const before = JSON.stringify(person())
    await converse('I hate mondays', { ask: 'other' }, 'en', engine('do minutes 5', 'Me too.'))
    expect(JSON.stringify(person())).toBe(before)
  })
})

describe('looking things up', () => {
  it('finds foods, records and notes', () => {
    expect(foodNotes('wie viel eiweiß haben 200 g hähnchenbrust', 'de')[0]).toMatch(/200 g in all: 330 kcal, 62 g protein/)
    expect(foodNotes('كم بروتين في 3 بيضات؟', 'ar')[0]).toMatch(/150 g/)
    expect(lookUp('do i need creatine and how much?', { ask: 'substance', of: 'creatine' }, { say: 'x', items: [] }, 'en').record).toBe('')
    log.set([{ at: Date.now() - 864e5, kind: 'gym', minutes: 30, kcal: 1, items: [{ id: 'bench_press', sets: [{ n: 8, kg: 40 }, { n: 6, kg: 45 }] }] }])
    expect(recordNotes('how much can I bench?', 'en', ['machine:olympic_flat_bench'])[0]).toMatch(/6 × 45 kg/)
    expect(recordNotes('what is a bench press?', 'en', [])).toEqual([])
    const q = { ask: 'other' } as const
    expect(lookUp('how much can I bench press?', q, { say: '', items: [] }, 'en').record).toMatch(/45 kg/)
    for (const [l, x] of [['en', 'does bread make me fat'], ['de', 'macht Brot dick'], ['fr', 'le pain fait grossir ?'], ['ar', 'هل الخبز يسمن']] as const) expect(commonFor(x, l), x).toHaveLength(1)
    for (const l of LANGS) expect(topicFor('what is the capital of Australia', l)).toBeNull()
  })
  it('stays short enough for the phone', () => {
    const who = whoIs('de', ['plan', 'log', 'food'])
    expect(who[1]).toMatch(/Sam/)
    const t = toSay('x'.repeat(240), 'de', who, Array(5).fill('y'.repeat(700)), Array(6).fill({ you: 'a'.repeat(400), coach: 'b'.repeat(900) }))
    expect(t.length).toBeLessThan(6500)
    expect(LEARN_TALK.length % 2).toBe(1)
  })
  it('tidies what the model writes', () => {
    expect(tidy('**Hey!** 💪\n- Drink water.')).toBe('Hey! Drink water.')
    expect(tidy('That is a whole sentence. And this one is not fin')).toBe('That is a whole sentence.')
    expect(numbersHold('about 2.320 kcal', 'today 2320 kcal')).toBe(true)
    expect(numbersHold('three sets of 12', 'sets of 10')).toBe(false)
  })
})
