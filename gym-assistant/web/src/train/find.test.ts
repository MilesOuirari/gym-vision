import { describe, expect, it } from 'vitest'
import type { Lang } from '../contracts/catalogue'
import { COUNT_MS, type Line, type Memory, type Options, setsOf, Workout } from './engine'
import { type Lifter, PIN_KG, TEST_REPS } from './finding'
import { FIRST_WORKOUT } from './machines'
import { validMemory } from './memory'
import { howManyMore } from './rules'
import { promptFor, understand } from './understand'
import { sentence } from './words'

const JO: Lifter = { bodyKg: 75, sex: 'male', age: 30, since: 'some', push: null, pull: null, care: false }
const REP = 4000
function start(o: Partial<Options> = {}) {
  const lines: Line[] = []
  const w = new Workout({ plan: FIRST_WORKOUT, bodyKg: 75, lifter: JO, say: (l) => lines.push(l), ...o })
  w.setTiming({ repMs: REP, peak: 0.4 })
  w.begin()
  const run = (ms: number): void => { for (let t = 0; t < ms; t += 50) w.tick(50) }
  const set = (): void => { w.go(); run(COUNT_MS + w.goal * REP + 400) }
  return { w, lines, run, set, keys: () => lines.map((l) => l.key) }
}

describe('finding the weight in a workout', () => {
  it('leads through light test sets to the working sets, and remembers', () => {
    const { w, set, run, keys } = start()
    expect(keys()).toContain('say_find')
    const first = w.now.load
    set()
    expect(w.now.done).toEqual([])
    expect(w.now.find!.tries).toEqual([{ reps: TEST_REPS, load: first, more: null }])
    expect(w.asked).toBe('more')
    w.more(15)
    expect(w.now.load).toBeGreaterThan(first * 1.2)
    expect(w.now.load).toBeLessThanOrEqual(first * 1.45)
    expect(w.testNo).toBe(2)
    set(); w.more(6)
    const found = w.now.find!.found!
    expect(w.finding).toBeNull()
    expect(w.now.why).toBe('found')
    expect(keys()).toContain('say_found')
    // kept from this moment on
    expect(w.learned()[w.now.id]).toEqual({ load: found, reps: 10 })
    expect([w.setNo, w.now.sets]).toEqual([1, 2])
    run(91_000)
    expect(w.stage).toBe('count')
    expect(w.goal).toBe(10)
    run(COUNT_MS + 10 * REP + 400)
    expect(w.now.done).toEqual([{ reps: 10, load: found }])
    expect(w.asked).toBe('effort')
    expect(setsOf(w.now)).toHaveLength(3)
    expect(w.setsDone).toBe(3)
  })

  it('waits for the answer, and asks once more instead of guessing', () => {
    const { w, set, run, keys } = start()
    set()
    run(120_000)
    expect([w.stage, w.left, w.asked]).toEqual(['rest', 0, 'more'])
    expect(keys().filter((k) => k === 'say_how_more')).toHaveLength(1)
    w.act([{ do: 'restSkip' }])
    expect(w.stage).toBe('rest')
    expect(keys().filter((k) => k === 'say_how_more')).toHaveLength(2)
    // answered late, there is still time to change the weight
    w.more(10)
    expect(w.left).toBe(20_000)
    run(20_100)
    expect(w.stage).toBe('count')
  })

  it('takes what is said as the answer', () => {
    for (const [say, more] of [[{ do: 'easier' }, 0], [{ do: 'good' }, 3.5], [{ do: 'harder' }, 10], [{ do: 'reps', n: 3 }, 3], [{ do: 'reps', n: 0 }, 0]] as const) {
      const { w, set } = start()
      set(); w.act([say])
      expect(w.now.find!.tries[0].more, say.do).toBe(more)
    }
    const { w, set } = start()
    set(); w.act([{ do: 'ask', about: 'muscles' }])
    expect(w.asked).toBe('more')
  })

  it('stops a test set that is too heavy and goes down', () => {
    const { w, run } = start()
    const first = w.now.load
    w.go(); run(COUNT_MS + REP * 2.2)
    w.act([{ do: 'easier' }])
    expect(w.now.find!.tries).toEqual([{ reps: 2, load: first, more: 0 }])
    expect(w.now.load).toBeLessThan(first)
    expect(w.finding).not.toBeNull()
  })

  it('offers something easier when even the lightest is too much', () => {
    const bar = (): ReturnType<typeof start> => start({ plan: [{ id: 'bench_press', sets: 3, reps: 10, rest: 90 }], lifter: { ...JO, bodyKg: 45, sex: 'female', since: 'new' } })
    const a = bar()
    expect(a.w.now.load).toBe(20)
    a.w.go(); a.run(COUNT_MS + REP * 3.2); a.w.endSet(); a.w.more(0)
    expect([a.w.stage, a.w.asked]).toEqual(['ready', 'swap'])
    expect(a.keys()).toContain('say_least')
    a.w.act([{ do: 'no' }])
    expect([a.w.now.id, a.w.now.state, a.w.now.load]).toEqual(['bench_press', 'todo', 20])
    expect(a.w.now.reps).toBeLessThan(4)
    const b = bar()
    b.w.go(); b.run(COUNT_MS + REP * 3.2); b.w.endSet(); b.w.more(0); b.w.act([{ do: 'yes' }])
    expect(b.w.now.id).not.toBe('bench_press')
  })

  it('skips the search for somebody who knows the weight, and where it is known', () => {
    const { w, set } = start()
    w.known(); w.act([{ do: 'weight', n: 80 }])
    set()
    expect(w.now.done).toEqual([{ reps: 10, load: 80 }])
    const memory: Record<string, Memory> = { leg_press_horizontal: { load: 60, reps: 10 } }
    expect(start({ memory }).w.finding).toBeNull()
    expect(start({ lifter: undefined }).w.finding).toBeNull()
  })

  it('starts nearer on the next machine when the last one showed somebody strong', () => {
    const plan = [FIRST_WORKOUT[1], { id: 'incline_chest_press_machine', sets: 3, reps: 10, rest: 90 }]
    const guessed = start({ plan: [plan[1]] }).w.now.load
    const { w, set } = start({ plan })
    set(); w.more(15); set(); w.more(15); set(); w.more(15); set(); w.more(6)
    set(); w.act([{ do: 'good' }]); if (w.now.state === 'todo') set()
    w.go()
    expect(w.now.id).toBe('incline_chest_press_machine')
    expect(w.now.load).toBeGreaterThan(guessed)
    expect(w.finding!.most).toBe(3)
  })

  it('drops test sets when time is short', () => {
    const { w } = start()
    w.act([{ do: 'time', n: 15 }])
    expect(w.items.filter((x) => x.state === 'todo' && x.find).every((x) => x.find!.most === 1)).toBe(true)
  })

  it('makes way for pain and for feeling unwell', () => {
    const { w, run } = start()
    w.go(); run(COUNT_MS + REP * 2)
    w.act([{ do: 'pain', part: 'knee' }])
    expect([w.stage, w.asked]).toEqual(['ready', 'swap'])
    w.act([{ do: 'unwell' }])
    expect(w.stage).toBe('unwell')
  })
})

describe('a stack with numbers only', () => {
  it('counts in numbers, and says so', () => {
    const { w, set, lines } = start()
    w.usePins(true)
    expect(w.now.load % PIN_KG).toBe(0)
    const last = lines[lines.length - 1]
    expect(sentence(last, 'en', 'kg')).toMatch(/number \d+,/)
    expect(sentence(last, 'en', 'kg')).not.toMatch(/kilo/)
    set(); w.more(15)
    expect(w.now.load % PIN_KG).toBe(0)
    set(); w.more(3.5)
    const kept = w.learned()
    expect(kept[w.now.id].pins).toBe(true)
    expect(validMemory({ machines: kept }).machines).toEqual(kept)
    // "eight" is the number on the stack here
    expect(understand('8', 'weight', 'pins', null).actions).toEqual([{ do: 'weight', n: 8 * PIN_KG }])
  })
  it('can be changed back, but not in the middle', () => {
    const { w, set } = start()
    w.usePins(true); w.usePins(false)
    expect(w.now.pins).toBeUndefined()
    set(); w.usePins(true)
    expect(w.now.pins).toBeUndefined()
  })
})

describe('"How many more?" answered in words', () => {
  const said: Record<Lang, [string, number][]> = {
    en: [['none', 0], ['maybe two or three', 2], ['three more', 3], ['2-4', 3], ['oh, lots more', 15], ['Zero.', 0]],
    de: [['keine mehr', 0], ['vielleicht drei', 3], ['noch viele', 15], ['fünf', 5]],
    fr: [['aucune', 0], ['deux ou trois', 2], ['encore cinq', 5], ['beaucoup', 15]],
    ar: [['ولا واحد', 0], ['ثلاثة', 3], ['خمسة', 5], ['كثير', 15]],
  }
  for (const [lang, list] of Object.entries(said)) it(lang, () => { for (const [text, n] of list) expect(howManyMore(text), text).toBe(n) })
  it('leaves everything else alone', () => {
    for (const text of ['my knee hurts', 'add 5 kilos', 'this one is taken', 'give me one more minute of rest', 'ten seconds']) expect(howManyMore(text), text).toBeNull()
    expect(understand('my knee hurts', 'more', 'kg', null).actions[0]).toEqual({ do: 'pain', part: 'knee' })
    expect(understand('I feel dizzy', 'more', 'kg', null).actions).toEqual([{ do: 'unwell' }])
    // the model on the phone never saw this question; it gets the nearest one it knows
    expect(promptFor('rest', 'more', 'three')).toBe('rest reps: three\n')
  })
})
