import { describe, expect, it } from 'vitest'
import type { Profile } from '../contracts/nutrition'
import { targets } from '../nutrition'
import { addDays, dayStart, type Entry, mondayOf } from '../person/log'
import { FRESH, type Person } from '../person/person'
import { type DayFocus, planWeek } from '../person/week'
import { bestOpen, clock, fitOf, mealsOf, PATTERNS, phaseAt, ramadanSlots, windowOf } from './fasting'
import { asks, costOf, isHard, lowDays, lowNow, LOW_DAY_MIN, macros, strengthFalls, todayOf, weekNumbers } from './link'
import { correct, firstGoal, forecast, gate, leastKg, phaseOf, rate, trend, type Weight } from './programme'

const NOW = new Date(2027, 0, 11, 9).getTime() // a Monday, so the whole week is ahead
const P: Profile = { sex: 'male', age: 32, heightCm: 180, weightKg: 92, activity: 'moderate', trainingDays: 4, goal: 'lose_fat', pace: 'normal', diet: 'none', avoid: [], mealsPerDay: 4 }
const HE: Person = { ...FRESH, aims: ['fat'], since: 'some', days: [1, 3, 5, 6], minutes: 45, since_at: addDays(NOW, -60), asked: true }
const T = (p: Profile) => { const t = targets(p); if (!t.ok) throw new Error('targets'); return t.value }
const SUN = { fajr: 330, maghrib: 1110 }
const link = (o: Partial<Parameters<typeof weekNumbers>[0]> = {}) => weekNumbers({ profile: P, targets: T(P), week: planWeek(HE, [], NOW), minutes: 45, style: 'balanced', pattern: 'none', phase: 'lose', shift: 0, now: NOW, ...o })
const avg = (x: number[]): number => x.reduce((a, b) => a + b, 0) / x.length

describe('when to eat', () => {
  it('has the hours its name says', () => {
    const w = windowOf('h16', 720, SUN)
    expect([clock(w.open), clock(w.close)]).toEqual(['12:00', '20:00'])
    expect(phaseAt(w, 9 * 60)).toMatchObject({ eating: false, left: 180, since: 13 * 60 })
    expect(phaseAt(w, 13 * 60)).toMatchObject({ eating: true, left: 420 })
  })
  it('keeps every meal inside the window, in order, and shares out the whole day', () => {
    for (const p of PATTERNS) for (const open of [420, 600, 720, 780]) for (const n of [3, 4, 5] as const) for (const low of [false, p === 'five_two']) {
      const w = windowOf(p, open, SUN)
      const m = mealsOf(p, w, n, low)
      expect(m.reduce((a, x) => a + x.share, 0)).toBeCloseTo(1, 5)
      m.forEach((x, i) => { expect(x.at, `${p} ${open}`).toBeGreaterThanOrEqual(w.open); expect(x.at).toBeLessThan(w.close); if (i) expect(x.at).toBeGreaterThan(m[i - 1].at + 60) })
    }
  })
  it('is eating at night and fasting by day in Ramadan', () => {
    const w = windowOf('ramadan', 0, SUN)
    expect(phaseAt(w, 12 * 60)).toMatchObject({ eating: false, left: 1110 - 720 })
    expect(phaseAt(w, 2 * 60).eating).toBe(true)
    expect(phaseAt(w, 21 * 60).eating).toBe(true)
    const s = ramadanSlots(w, 45)
    expect(clock(s.hard)).toBe('20:45'); expect(s.easy + 45).toBeLessThan(w.open)
  })
  it('lets a missed session go: less was used, so less is eaten that week', () => { const wed = addDays(NOW, 2); expect(avg(link({ week: planWeek(HE, [], wed), now: wed }).map((d) => d.kcal))).toBeLessThan(T(P).calories) })
  it('knows when training does not fit the meals, and moves the window', () => {
    const early = { at: 390, minutes: 60, hard: true }
    expect(fitOf(mealsOf('h16', windowOf('h16', 720, SUN), 3), early).verdict).toBe('no_meal_after')
    const open = bestOpen('h16', 720, 3, [early])
    expect(open).toBeLessThan(570)
    expect(fitOf(mealsOf('h16', windowOf('h16', open, SUN), 3), early).verdict).not.toBe('no_meal_after')
    const evening = { at: 1050, minutes: 60, hard: true }
    expect(fitOf(mealsOf('h16', windowOf('h16', 720, SUN), 3), evening).verdict).toBe('good')
    expect(bestOpen('h16', 720, 3, [evening])).toBe(720)
  })
})

describe('training decides what a day may eat', () => {
  const days = link()
  it('gives training days more and rest days less, with the same week', () => {
    const on = days.filter((d) => d.focus), off = days.filter((d) => !d.focus)
    expect(on).toHaveLength(4)
    expect(Math.min(...on.map((d) => d.kcal))).toBeGreaterThan(Math.max(...off.map((d) => d.kcal)))
    expect(Math.abs(avg(days.map((d) => d.kcal)) - T(P).calories)).toBeLessThan(15)
  })
  it('moves carbohydrate, not protein', () => {
    expect(new Set(days.map((d) => d.protein)).size).toBe(1)
    const by = [...days].sort((a, b) => a.kcal - b.kcal)
    expect(by[6].carbs).toBeGreaterThan(by[0].carbs + 30)
    expect(by[6].water).toBeGreaterThan(by[0].water)
  })
  it('keeps the deficit the same every day', () => { for (const d of days) expect(Math.abs(d.kcal - d.cost - (days[0].kcal - days[0].cost))).toBeLessThanOrEqual(11) })
  it('gives back half of what was done beyond the plan, and takes back what was not done', () => {
    const e = (kcal: number, minutes: number): Entry => ({ at: NOW - 3_600_000, kind: 'cardio', minutes, kcal, items: [], zones: [0, minutes * 60, 0, 0, 0] })
    const at = (kcal: number, minutes: number) => { const l = [e(kcal, minutes)]; return todayOf(link({ week: planWeek(HE, l, NOW) }), NOW) }
    const usual = at(450, 45), more = at(1200, 100), little = at(100, 10)
    expect(more.kcal).toBeGreaterThan(usual.kcal + 200); expect(more.kcal).toBeLessThan(usual.kcal + 500)
    expect(little.kcal).toBeLessThan(usual.kcal)
  })
  it('never goes below the floor, for small people, any pattern and any correction', () => {
    for (const sex of ['female', 'male'] as const) for (const weightKg of [52, 60, 75, 110]) for (const activity of ['sedentary', 'moderate'] as const) for (const pattern of PATTERNS) for (const shift of [-400, 0, 400]) {
      const p: Profile = { ...P, sex, weightKg, activity, heightCm: 160, pace: 'fast' }
      const t = T(p)
      for (const d of link({ profile: p, targets: t, pattern, shift })) {
        if (d.low) expect(d.kcal).toBeGreaterThanOrEqual(LOW_DAY_MIN); else expect(d.kcal).toBeGreaterThanOrEqual(t.floorKcal)
        expect(d.protein * 4 + d.carbs * 4 + d.fat * 9).toBeGreaterThan(d.kcal - 15); expect(d.protein * 4 + d.carbs * 4 + d.fat * 9).toBeLessThan(d.kcal + 15)
      }
    }
  })
  it('eats at maintenance in the week off and after the goal', () => { for (const phase of ['break', 'hold'] as const) expect(avg(link({ phase }).map((d) => d.kcal))).toBeCloseTo(T(P).energy.totalKcal, -2) })
  it('holds carbohydrate down where the style says so', () => {
    expect(macros(2200, 160, 'keto').carbs).toBeLessThanOrEqual(45); expect(macros(2200, 160, 'low_carb').carbs).toBe(130)
    expect(macros(2200, 160, 'low_fat').fat).toBeLessThan(macros(2200, 160, 'mediterranean').fat)
  })
  it('puts the low days of 5:2 on days without hard training, apart from each other', () => {
    const w: (DayFocus | null)[] = ['full', null, 'full', null, 'full', null, null]
    const l = lowDays(w)
    expect(l).toHaveLength(2); l.forEach((i) => expect(isHard(w[i])).toBe(false)); expect(l[1] - l[0]).toBeGreaterThan(1)
    expect(lowDays(['full', 'upper', 'lower', 'full', 'upper', 'lower', 'full'])).toEqual([])
    const five = link({ pattern: 'five_two' })
    expect(five.filter((d) => d.low)).toHaveLength(2)
    // the other days never eat more than is needed for that
    expect(avg(five.map((d) => d.kcal))).toBeLessThanOrEqual(T(P).calories + 60)
  })
  it('keeps the low days when a session is missed, and moves one that meets hard training', () => {
    const p: (DayFocus | null)[] = ['full', null, 'full', null, 'full', null, null]
    const [a, b] = lowDays(p)
    // Monday and Wednesday were missed, and today is Thursday
    expect(lowNow(p, [null, null, null, 'full', null, null, null], 3).length).toBeGreaterThan(0)
    expect(lowNow(p, p.map((f, i) => (i === 0 ? null : f)), 2)).toEqual([a, b])
    const moved = lowNow(p, p.map((f, i) => (i === b ? 'full' : i === b + 1 ? null : f)), b)
    expect(moved).not.toContain(b); expect(moved).toContain(a)
  })
  it('gives a 5:2 week its low days on the day itself, whatever was trained', () => {
    for (let skip = 0; skip < 8; skip++) {
      let low = 0
      const monday = mondayOf(NOW), log: Entry[] = []
      const planned = planWeek(HE, [], monday).days.map((d) => d.focus)
      for (let i = 0; i < 7; i++) {
        const now = addDays(monday, i) + 9 * 3_600_000
        const w = planWeek(HE, log, now)
        const t = todayOf(link({ pattern: 'five_two', week: w, planned, now }), now)
        if (t.low) { low++; expect(isHard(t.focus)).toBe(false) }
        else if (t.focus && (i + skip) % 3 !== 0) log.push({ at: now + 3_600_000, kind: 'gym', focus: t.focus, minutes: 45, kcal: 250, items: [] } as unknown as Entry)
      }
      expect(low, `skip ${skip}`).toBeGreaterThanOrEqual(1); expect(low).toBeLessThanOrEqual(2)
    }
  })
  it('costs what the tables say', () => { expect(costOf('cardio_hard', 60, 80)).toBeCloseTo(544, 0); expect(costOf(null, 60, 80)).toBe(0) })
  it('asks training to give way when food is short', () => {
    const today = { ...days[2], low: true }
    expect(asks({ today, pattern: 'five_two', style: 'keto', weeks: 0, falling: true, ready: 'light' })).toEqual(['low_day', 'keto_start', 'strength_falls', 'eat_more_today'])
  })
  it('sees strength slipping, and does not see it when one thing goes up', () => {
    const e = (days_: number, a: number, b: number): Entry => ({ at: addDays(NOW, -days_), kind: 'gym', minutes: 40, kcal: 200, items: [{ id: 'dumbbell_overhead_press', sets: [{ n: 10, kg: a }] }, { id: 'dumbbell_deadlift', sets: [{ n: 10, kg: b }] }] })
    expect(strengthFalls([e(30, 20, 40), e(3, 18, 34)], NOW)).toBe(true)
    expect(strengthFalls([e(30, 20, 40), e(3, 18, 44)], NOW)).toBe(false)
    expect(strengthFalls([], NOW)).toBe(false)
  })
})

describe('who the programme is for', () => {
  it('has none for those it could harm', () => {
    for (const h of ['pregnant', 'breastfeeding', 'eating_disorder', 'kidney'] as const) { const g = gate(P, [h]); expect(g.stop).toBe(h); expect(g.patterns).toEqual([]) }
    expect(gate({ ...P, age: 16 }, []).stop).toBe('minor')
    expect(gate({ ...P, weightKg: 58 }, []).stop).toBe('underweight')
    expect(gate({ ...P, weightKg: 62 }, []).stop).toBe('at_goal')
  })
  it('offers no fasting and no keto with medicine for blood sugar', () => {
    const g = gate(P, ['diabetes_meds'])
    expect(g.stop).toBeNull(); expect(g.doctor).toBe(true); expect(g.patterns).toEqual(['none', 'h12']); expect(g.styles).not.toContain('keto')
  })
  it('leaves out what a diet cannot fill', () => { expect(gate({ ...P, diet: 'vegan' }, []).styles).not.toContain('keto'); expect(gate({ ...P, diet: 'vegetarian' }, []).styles).not.toContain('paleo') })
  it('never aims below a healthy weight', () => { expect(firstGoal(66, 180)).toBe(leastKg(180)); expect(firstGoal(92, 180)).toBe(86) })
})

describe('the weeks', () => {
  it('has a week off after eight, and then holds', () => {
    const start = mondayOf(NOW)
    expect(phaseOf(start, null, addDays(start, 7 * 7 + 6))).toBe('lose'); expect(phaseOf(start, null, addDays(start, 8 * 7))).toBe('break')
    expect(phaseOf(start, null, addDays(start, 9 * 7))).toBe('lose'); expect(phaseOf(start, start, addDays(start, 8 * 7))).toBe('hold')
  })
  it('expects a slower and slower loss, and longer if not everything goes to plan', () => {
    const f = forecast(P, 80)
    expect(f.weeks).toBeGreaterThan(20); expect(f.weeks).toBeLessThan(45); expect(f.slow!).toBeGreaterThan(f.weeks!)
    expect(f.points[8].kg).toBe(f.points[9].kg)
    const first = f.points[0].kg - f.points[4].kg, later = f.points[18].kg - f.points[22].kg
    expect(later).toBeLessThanOrEqual(first + 0.05)
    expect(f.points[f.points.length - 1].kg).toBe(80)
  })
})

describe('the scales', () => {
  const start = addDays(dayStart(NOW), -40)
  const noise = [0.6, -0.4, 0.9, -0.8, 0.1, 0.5, -0.7]
  const line = (perWeek: number, from = 92, days = 40): Weight[] => Array.from({ length: days }, (_, i) => ({ at: addDays(start, i), kg: from + (perWeek * i) / 7 + noise[i % 7] }))
  const ask = (w: Weight[], o = {}) => correct({ profile: { ...P, weightKg: 90 }, weights: w, startedAt: start, style: 'balanced', shift: 0, shiftAt: null, falling: false, now: NOW, ...o })
  it('smooths the days', () => { const t = trend(line(-0.45)); const last = t.slice(-7).map((x) => x.kg); expect(Math.max(...last) - Math.min(...last)).toBeLessThan(0.9); expect(rate(line(-0.45), start)).toBeCloseTo(-0.45, 1) })
  it('waits for enough weighings', () => { expect(ask([]).k).toBe('wait'); expect(ask(line(-0.45).slice(0, 5)).k).toBe('wait'); expect(ask(line(-0.45), { profile: { ...P, sex: 'female', weightKg: 90 }, startedAt: addDays(NOW, -20) }).k).toBe('wait') })
  it('leaves a plan alone that works', () => expect(ask(line(-0.45)).k).toBe('fine'))
  it('takes a little off when nothing happens, and never more than 150 a time', () => { const c = ask(line(0)); expect(c.k).toBe('less'); if (c.k === 'less') { expect(c.by).toBeGreaterThan(80); expect(c.by).toBeLessThanOrEqual(150) } })
  it('gives more when it goes too fast or strength is lost', () => { expect(ask(line(-1.4)).k).toBe('more'); expect(ask(line(-0.5), { falling: true }).k).toBe('more') })
  it('says so when there is nothing left to take off', () => expect(ask(line(0, 52), { profile: { ...P, sex: 'female', age: 60, heightCm: 160, weightKg: 54, activity: 'sedentary' } }).k).toBe('floor'))
})
