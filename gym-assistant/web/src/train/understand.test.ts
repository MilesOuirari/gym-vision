import { describe, expect, it } from 'vitest'
import type { Action } from './actions'
import { Workout } from './engine'
import { FIRST_WORKOUT } from './machines'
import { validMemory } from './memory'
import { needsAsking, promptFor, SURE, understand } from './understand'
import { sentence, wordsIn } from './words'

const model = (text: string, sureness = 0.99) => ({ text, sureness })

describe('understanding a sentence', () => {
  it('asks the model in the words it was trained on', () => {
    expect(promptFor('rest', 'effort', '  war okay ')).toBe('rest effort: war okay\n')
  })
  it('does what the model says', () => {
    const h = understand('gib mir was anderes, das Knie', 'none', 'kg', model('pain knee; swap other'))
    expect(h).toEqual({ actions: [{ do: 'pain', part: 'knee' }, { do: 'swap', why: 'other' }], sureness: 0.99, by: 'model' })
  })
  it('falls back to key words without an answer, or with one that makes no sense', () => {
    for (const answer of [null, model('fly me to the moon')]) {
      const h = understand('too heavy', 'none', 'kg', answer)
      expect(h.by).toBe('rules')
      expect(h.actions).toEqual([{ do: 'easier' }])
    }
  })
  it('never lets the model talk away a warning sign', () => {
    const doubt = understand('I have chest pain', 'none', 'kg', model('harder'))
    expect(doubt.actions).toEqual([{ do: 'unwell' }])
    expect(needsAsking(doubt)).toBe(true)
    // Stops at once when the model agrees, is unsure itself, or is not there.
    for (const answer of [model('unwell', 0.5), model('harder', 0.5), null]) {
      const h = understand('I have chest pain', 'none', 'kg', answer)
      expect(h.actions).toEqual([{ do: 'unwell' }])
      expect(needsAsking(h)).toBe(false)
    }
    expect(understand('my knee hurts', 'none', 'kg', model('good')).actions[0]).toEqual({ do: 'pain', part: 'knee' })
  })
  it('takes numbers in the unit of the person, unless they say kilos', () => {
    expect(understand('make it 100', 'none', 'lb', model('weight 100')).actions).toEqual([{ do: 'weight', n: 45.36 }])
    expect(understand('make it 100 kilos', 'none', 'lb', model('weight 100')).actions).toEqual([{ do: 'weight', n: 100 }])
    expect(understand('make it 100', 'none', 'kg', model('weight 100')).actions).toEqual([{ do: 'weight', n: 100 }])
  })
  it('asks when unsure, but never before stopping for pain', () => {
    const low = SURE - 0.01
    expect(needsAsking(understand('hm the other', 'none', 'kg', model('swap other', low)))).toBe(true)
    expect(needsAsking(understand('hm the other', 'none', 'kg', model('swap other', SURE)))).toBe(false)
    expect(needsAsking(understand('es zieht so', 'none', 'kg', model('pain back', low)))).toBe(false)
    // Without a word of warning, an unsure "unwell" holds the workout and asks.
    expect(needsAsking(understand('hm na ja', 'none', 'kg', model('unwell', low)))).toBe(true)
    expect(needsAsking(understand('hm na ja', 'none', 'kg', model('unwell', SURE)))).toBe(false)
  })
})

describe('what is said', () => {
  it('writes a weight as the language does', () => {
    expect(wordsIn('de')('kilos', { n: '17,5' })).toContain('17,5')
    const line = { key: 'say_heavier', vars: { load: 17.5 } }
    expect(sentence(line, 'en', 'kg')).toContain('17.5')
    expect(sentence(line, 'fr', 'kg')).toContain('17,5')
  })
  it('never leaves a gap in a sentence, whatever happens in a workout', () => {
    let seed = 7
    const dice = (n: number): number => { seed = (seed * 48271) % 2147483647; return seed % n }
    const things: Action[] = [{ do: 'easier' }, { do: 'harder' }, { do: 'good' }, { do: 'weight', n: 22.5 }, { do: 'weightBy', n: -5 }, { do: 'swap', why: 'taken' }, { do: 'swap', why: 'other' }, { do: 'skip' },
      { do: 'pain', part: 'shoulder' }, { do: 'pain', part: 'back' }, { do: 'reps', n: 7 }, { do: 'time', n: 15 }, { do: 'yes' }, { do: 'no' }, { do: 'pause' }, { do: 'resume' }]
    const said = new Set<string>()
    for (let run = 0; run < 25; run++) {
      const w = new Workout({ plan: FIRST_WORKOUT, memory: {}, say: (line) => {
        for (const lang of ['en', 'de', 'fr', 'ar'] as const) {
          const text = sentence(line, lang, run % 2 ? 'kg' : 'lb')
          said.add(line.key)
          expect(text, `${lang} ${line.key}`).not.toMatch(/[{}]|undefined|NaN/)
          expect(text.length).toBeGreaterThan(0)
        }
      } })
      w.begin()
      for (let i = 0; i < 400 && w.stage !== 'done'; i++) {
        if (dice(9) === 0) w.act([things[dice(things.length)]])
        else if (w.stage === 'ready') w.go()
        else w.tick(400 + dice(4000))
      }
    }
    expect(said.size).toBeGreaterThan(20)
  })
  it('has the same words in every language', async () => {
    const { en } = await import('./words/en')
    for (const l of ['de', 'fr', 'ar'] as const) {
      const other = Object.values(await import(`./words/${l}.ts`))[0] as Record<string, string>
      expect(Object.keys(other).sort()).toEqual(Object.keys(en).sort())
      for (const [k, v] of Object.entries(en)) {
        const holes = (s: string): string[] => [...new Set(s.match(/\{\w+\}/g) ?? [])].sort()
        expect(holes(other[k]), `${l} ${k}`).toEqual(holes(v))
      }
    }
  })
})

describe('what is remembered', () => {
  it('drops what cannot be true', () => {
    const m = validMemory({ machines: { leg_press_horizontal: { load: 40, reps: 11.4 }, seated_leg_curl: { load: -3, reps: 10 }, nonsense: { load: 1, reps: 1 } }, workouts: [{ at: 1, minutes: 30, sets: 13, moved: 4000 }, null, { at: 'x' }], voice: 'yes' })
    expect(m.machines).toEqual({ leg_press_horizontal: { load: 40, reps: 11 } })
    expect(m.workouts).toHaveLength(1)
    expect(m.voice).toBe(true)
    expect(validMemory(null)).toEqual({ machines: {}, workouts: [], voice: true, micService: false })
  })
})
