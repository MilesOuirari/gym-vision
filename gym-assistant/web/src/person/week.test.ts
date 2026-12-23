import { describe, expect, it } from 'vitest'
import { addDays, dayStart, type Entry, mondayOf, tired, validLog, weekday } from './log'
import { AIMS, FRESH, type Person, validPerson } from './person'
import { activeMinutes, facts, isCardio, lighterWeek, needsOf, planWeek, readiness, worksOf } from './week'

const who = (x: Partial<Person>): Person => validPerson({ ...FRESH, since_at: 1, ...x })!
const MON = mondayOf(new Date(2026, 5, 10).getTime())
const at = (day: number, hour = 18): number => addDays(MON, day - 1) + hour * 3_600_000
const did = (when: number, focus: string, ids: string[] = ['push_up']): Entry => ({ at: when, kind: 'home', focus, minutes: 30, kcal: 150, items: ids.map((id) => ({ id, sets: [{ n: 10, kg: 0 }, { n: 10, kg: 0 }, { n: 9, kg: 0 }], feel: 'good' })) })

describe('the week', () => {
  it('plans exactly the days asked for, for every aim and number of days', () => {
    for (const aim of AIMS) for (const second of [undefined, ...AIMS]) for (let n = 1; n <= 7; n++) {
      if (second === aim) continue
      const days = [1, 3, 5, 6, 2, 4, 7].slice(0, n).sort()
      const p = who({ aims: second ? [aim, second] : [aim], days, since: 'some', skill: 'handstand' })
      const w = planWeek(p, [], at(1, 8))
      expect(w.days.filter((d) => d.focus).map((d) => weekday(d.at)), `${aim} ${second} ${n}`).toEqual(days)
      expect(needsOf(p)).toHaveLength(n)
    }
  })
  it('does not put the same muscles on days that follow, where it can be helped', () => {
    const w = planWeek(who({ aims: ['muscle'], days: [1, 2, 4, 5], since: 'some' }), [], at(1, 8))
    const f = w.days.map((d) => d.focus)
    expect(f[0]).not.toBe(f[1])
    expect(f[3]).not.toBe(f[4])
    const h = planWeek(who({ aims: ['health'], days: [1, 2, 3, 4], since: 'some' }), [], at(1, 8)).days.map((d) => d.focus)
    for (let i = 0; i < 3; i++) expect(h[i] === 'full' && h[i + 1] === 'full').toBe(false)
  })
  it('moves what was missed to the days that are left, the most important first', () => {
    const p = who({ aims: ['muscle'], days: [1, 3, 5], since: 'some' })
    const w = planWeek(p, [], at(3, 8))
    expect(w.days[0].status).toBe('missed')
    expect(w.today.why.some((x) => x.k === 'missed')).toBe(true)
    expect(w.days.filter((d) => d.focus)).toHaveLength(2)
  })
  it('does not call a day missed that was before the person started', () => {
    const w = planWeek(who({ days: [1, 3, 5], since_at: at(3, 7) }), [], at(3, 8))
    expect(w.days[0].status).toBe('rest')
  })
  it('takes the fresh half of the body when the other was trained yesterday evening', () => {
    const p = who({ aims: ['muscle'], days: [2, 3, 5, 6], since: 'some' })
    // Monday, a day off, legs were trained anyway: Tuesday should not be legs
    const w = planWeek(p, [did(at(1, 21), 'lower', ['squat', 'split_squat', 'glute_bridge'])], at(2, 8))
    expect(w.today.focus).toBe('upper')
  })
  it('counts something of one’s own, and leaves today free once it is done', () => {
    const p = who({ aims: ['health'], days: [1, 3, 5] })
    const w = planWeek(p, [did(at(1, 10), 'full')], at(1, 12))
    expect(w.today.status).toBe('done')
    expect(w.days.filter((d) => d.focus && d.status === 'plan').map((d) => d.focus)).toEqual(expect.arrayContaining(['full', 'cardio_easy']))
  })
  it('listens to how today feels', () => {
    const p = who({ aims: ['muscle'], days: [1, 3, 5] })
    const day = dayStart(at(1))
    expect(readiness({ day, sleep: 1, energy: 1, sore: 2 })).toBe('light')
    expect(planWeek(p, [], at(1, 8), { day, sleep: 1, energy: 1, sore: 1 }).today.focus).toBe('light')
    const less = planWeek(p, [], at(1, 8), { day, sleep: 1, energy: 3, sore: 3 })
    expect(less.today.focus).toBe('full')
    expect(less.amount).toBeLessThan(1)
    expect(less.today.why[0].k).toBe('less')
  })
  it('makes the fourth week lighter, and only that one', () => {
    const p = who({ days: [1, 3, 5] })
    const l: Entry[] = []
    for (let w = 1; w <= 3; w++) for (const d of [1, 3, 5]) l.push(did(addDays(at(d), -7 * w), 'full'))
    expect(lighterWeek(l, at(1, 8), 3)).toBe(true)
    for (const d of [1, 3, 5]) l.push(did(addDays(at(d), -28), 'full'))
    expect(lighterWeek(l, at(1, 8), 3)).toBe(false)
    expect(planWeek(p, l, at(1, 8)).amount).toBe(1)
  })
  it('never plans hard cardio for beginners or when a doctor should be asked first', () => {
    for (const aim of AIMS) for (const x of [{ since: 'new' as const }, { since: 'years' as const, care: true }]) expect(needsOf(who({ aims: [aim], days: [1, 2, 3, 4, 5], ...x }))).not.toContain('cardio_hard')
  })
  it('what the person chose for today counts', () => {
    const w = planWeek(who({ days: [1, 3, 5], places: ['home', 'gym'] }), [], at(1, 8), null, { day: dayStart(at(1)), focus: 'cardio_easy', place: 'gym' })
    expect(isCardio(w.today.focus!)).toBe(true)
    expect(w.today.place).toBe('gym')
    expect(planWeek(who({ days: [1] }), [], at(1, 8), null, { day: dayStart(at(1)), focus: 'rest' }).today.focus).toBeNull()
  })
})

describe('looking back', () => {
  it('sees what got better', () => {
    const l = validLog([{ ...did(at(1), 'full'), items: [{ id: 'push_up', sets: [{ n: 14, kg: 0 }] }] }, { ...did(addDays(at(1), -21), 'full'), items: [{ id: 'push_up', sets: [{ n: 8, kg: 0 }] }] }])
    expect(facts(who({}), l, at(1, 20))).toContainEqual({ k: 'better', id: 'push_up', from: 8, to: 14, weeks: 3 })
  })
  it('counts hard minutes twice', () => {
    expect(activeMinutes([{ at: 1, kind: 'cardio', minutes: 30, kcal: 1, items: [], zones: [0, 600, 0, 600, 0] }])).toBe(30)
  })
  it('tiredness fades', () => {
    const l = [did(at(1), 'push')]
    expect(tired(l, at(1, 19)).chest!).toBeGreaterThan(tired(l, at(3)).chest! * 2)
  })
  it('throws damaged entries away', () => {
    expect(validLog([{ at: 'x' }, null, { at: 5, kind: 'home', minutes: 3, kcal: 2, items: [{ id: 'nope', sets: [] }] }])).toEqual([{ at: 5, kind: 'home', focus: undefined, minutes: 3, kcal: 2, items: [], zones: undefined, feel: undefined }])
  })
  it('every day of a week works on something or nothing on purpose', () => { expect(worksOf('light')).toEqual([]) })
})
