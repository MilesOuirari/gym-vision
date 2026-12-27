import { beforeEach, describe, expect, it } from 'vitest'
import type { SetRecord, SpotRecord } from '../contracts/bridge'
import { sampleSet } from '../native/sample'
import { personOr } from '../person/person'
import { WEIGHTED } from '../train/machines'
import { memory } from '../train/memory'
import { answerFor, learn, LIFTS, lost, nextLoad, spotBook, spots, validSpots } from './spot'
import { SPOT_WORDS, type SpotWord } from './words'

const set = (spot: Partial<SpotRecord> = {}, at = 1000, o: Partial<SetRecord> = {}): SetRecord => {
  const s = sampleSet('en', at)
  return { ...s, goodReps: s.reps.length, ...o, spot: { ...s.spot!, ...spot } }
}
beforeEach(() => {
  spots.set({ chosen: {}, sets: {} })
  memory.set((m) => ({ ...m, machines: {} }))
})

describe('the next weight', () => {
  it('keeps the weight that was right, and changes it by what was left', () => {
    // Ten at 60 with two left, two to be kept: exactly right.
    expect(nextLoad(set(), 2, null)).toEqual({ load: 60, reps: 10, why: 'same' })
    expect(nextLoad(set(), 6, null)).toMatchObject({ load: 65, why: 'up' })
    expect(nextLoad(set(), 0, null)).toMatchObject({ load: 55, why: 'down' })
  })
  it('never jumps, however much was left', () => {
    const n = nextLoad(set({ goal: 5 }), 15, null)!
    expect(n.why).toBe('up')
    expect(n.load).toBeLessThanOrEqual(72.5)
    expect(nextLoad(set({ load: 20, goal: 5 }), 15, null)!.load).toBeGreaterThan(20)
  })
  it('does not add weight to a poor form, and goes down after a failed lift', () => {
    expect(nextLoad(set({}, 1, { goodReps: 4 }), 6, null)).toEqual({ load: 60, reps: 10, why: 'form' })
    const n = nextLoad(set({ failed: true, left: [0, 0, 0] }), null, null)!
    expect(n.why).toBe('heavy')
    expect(n.load).toBeLessThan(60)
  })
  it('sees a warm-up for what it is', () => {
    expect(nextLoad(set({ load: 40 }), 10, { load: 60, reps: 8 })).toEqual({ load: 60, reps: 8, why: 'warm' })
  })
  it('says nothing without a weight or without an idea', () => {
    expect(nextLoad(set({ load: 0 }), 3, null)).toBeNull()
    expect(nextLoad(set({ lift: 'body', load: 0 }), 3, null)).toBeNull()
    expect(nextLoad(set({ left: [] }), null, null)).toBeNull()
    const { spot: _, ...plain } = set()
    expect(nextLoad(plain, 3, null)).toBeNull()
  })
})

describe('learning', () => {
  it('hands the weight on, and a changed answer starts again from before the set', () => {
    memory.set((m) => ({ ...m, machines: { back_squat: { load: 60, reps: 10 } } }))
    learn(set())
    const first = memory.get().machines.back_squat!.load
    learn(set())
    expect(memory.get().machines.back_squat!.load).toBe(first)
    expect(spots.get().sets.SQUAT).toHaveLength(1)
    learn(set(), 10)
    const up = memory.get().machines.back_squat!.load
    expect(up).toBeGreaterThan(60)
    learn(set(), 2)
    expect(memory.get().machines.back_squat).toMatchObject({ load: 60 })
    expect(spots.get().sets.SQUAT![0]).toMatchObject({ more: 2, before: { load: 60, reps: 10 } })
  })
  it('lets an older set answer without undoing a newer one', () => {
    learn(set({}, 1000))
    learn(set({ load: 70 }, 2000), 2)
    const now = memory.get().machines.back_squat
    learn(set({}, 1000), 0)
    expect(memory.get().machines.back_squat).toEqual(now)
    expect(spots.get().sets.SQUAT!.map((s) => s.at)).toEqual([2000, 1000])
  })
  it('a warm-up leaves the working weight alone', () => {
    memory.set((m) => ({ ...m, machines: { back_squat: { load: 80, reps: 8 } } }))
    learn(set({ load: 40 }), 15)
    expect(memory.get().machines.back_squat).toMatchObject({ load: 80, reps: 8 })
  })
  it('only answered sets teach the limit, and only in the same measure', () => {
    learn(set({}, 1000)); learn(set({}, 2000), 1.5); learn(set({ scaled: false }, 3000), 0)
    // The person has not given a height: only the unscaled set counts.
    expect(spotBook(null).sets.SQUAT!.past).toEqual([{ speeds: sampleSet().spot!.speeds, left: 0 }])
    expect(spotBook({ ...personOr(), asked: true }).sets.SQUAT!.past).toEqual([{ speeds: sampleSet().spot!.speeds, left: 2 }])
  })
})

describe('before the set', () => {
  it('knows every lift, with a careful first weight and the found one later', () => {
    const ids = new Set(WEIGHTED.map((m) => m.id))
    for (const id of Object.values(LIFTS).flat()) if (id !== 'body') expect(ids).toContain(id)
    const fresh = spotBook(null)
    expect(fresh.heightCm).toBe(0)
    for (const s of Object.values(fresh.sets)) for (const l of s.lifts) {
      expect(l.name.length).toBeLessThan(20)
      expect(l.best).toBe(0)
      if (l.id !== 'body') expect(l.load).toBeGreaterThanOrEqual(l.least)
    }
    memory.set((m) => ({ ...m, machines: { back_squat: { load: 82.5, reps: 8 } } }))
    spots.set((m) => ({ ...m, chosen: { SQUAT: 'smith_squat' } }))
    const squat = spotBook({ ...personOr(), asked: true, since: 'years' }).sets.SQUAT!
    expect(squat.chosen).toBe(1)
    expect(squat.lifts[0]).toMatchObject({ load: 82.5, reps: 8, step: 2.5, least: 20 })
    expect(squat.lifts[0]!.best).toBeCloseTo(82.5 * (1 + 10 / 30), 0)
    expect(squat.lifts[1]!.load).toBeGreaterThan(0)
  })
  it('does not believe what is broken on the phone', () => {
    for (const v of [null, 3, 'x', { chosen: 4, sets: { SQUAT: 'x' } }, { sets: { SQUAT: [null, { at: 'x' }] } }]) expect(() => validSpots(v)).not.toThrow()
    expect(validSpots({ chosen: { SQUAT: 'nonsense' }, sets: { SQUAT: [{ at: 1, lift: 'a', load: 1, reps: 3, speeds: [9, 0.4, 'x'], more: 7 }] } }))
      .toEqual({ chosen: {}, sets: { SQUAT: [{ at: 1, lift: 'a', load: 1, goal: 8, reps: 3, speeds: [null, 0.4, null], scaled: false, more: null, before: null }] } })
  })
})

it('numbers and words', () => {
  expect(lost(sampleSet().spot!)).toBeCloseTo(1 - 0.44 / 0.76)
  expect([0, 1, 2, 3, 5, 20].map(answerFor)).toEqual([0, 1.5, 1.5, 3.5, 6, 15])
  const en = SPOT_WORDS.en
  for (const lang of ['de', 'fr', 'ar'] as const) for (const key of Object.keys(en) as SpotWord[]) {
    expect(SPOT_WORDS[lang][key], `${lang} ${key}`).toBeTruthy()
    expect((SPOT_WORDS[lang][key].match(/\{\w+\}/g) ?? []).sort()).toEqual((en[key].match(/\{\w+\}/g) ?? []).sort())
  }
})
