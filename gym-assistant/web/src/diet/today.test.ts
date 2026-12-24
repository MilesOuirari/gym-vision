import { describe, expect, it } from 'vitest'
import type { Profile } from '../contracts/nutrition'
import { addDays, dayStart } from '../person/log'
import { FRESH, type Person } from '../person/person'
import { planWeek } from '../person/week'
import type { Today } from '../person/use'
import { PATTERNS } from './fasting'
import { gate } from './programme'
import type { Diet } from './store'
import { dietDay, plateFor, weekPlates } from './today'

const NOW = new Date(2027, 0, 12, 9).getTime()
const P: Profile = { sex: 'male', age: 32, heightCm: 180, weightKg: 92, activity: 'moderate', trainingDays: 4, goal: 'lose_fat', pace: 'normal', diet: 'none', avoid: [], mealsPerDay: 4 }
const HE: Person = { ...FRESH, aims: ['fat'], since: 'some', days: [1, 2, 4, 6], minutes: 45, since_at: addDays(NOW, -60), asked: true }
const D: Diet = { v: 1, startedAt: addDays(dayStart(NOW), -20), startKg: 94, goalKg: 85, reachedAt: null, style: 'balanced', pattern: 'h16', open: 720, trainAt: 1050, sun: { fajr: 330, maghrib: 1110 }, health: [], shift: 0, shiftAt: null }
const today = (): Today => ({ person: HE, log: [], week: planWeek(HE, [], NOW), own: null, minutes: 45, session: null, cardio: null, lasts: 45 })
const day = (d: Partial<Diet> = {}, p: Partial<Profile> = {}) => dietDay({ ...D, ...d }, { ...P, ...p }, today(), [], [], NOW)

describe('a day of the programme', () => {
  it('has a plate on target for every pattern, meals and plate in step', () => {
    for (const pattern of PATTERNS) for (const style of gate(P, []).styles) {
      const x = day({ pattern, style })!
      const plate = plateFor(x, 5, 'any', 4)!
      expect(plate, `${pattern} ${style}`).not.toBeNull()
      expect(plate.meals).toHaveLength(x.meals.length)
      expect(Math.abs(plate.totals.kcal - x.today.kcal) / x.today.kcal, `${pattern} ${style} ${plate.totals.kcal} ${x.today.kcal}`).toBeLessThan(0.12)
    }
  })
  it('plans a week in which training days have more on the plate', () => {
    const x = day()!
    const w = weekPlates(x, null, 'any')!
    expect(w.days).toHaveLength(7); expect(w.distinctFoods).toBeGreaterThan(20)
    const i = x.days.indexOf(x.today)
    w.days.forEach((d, k) => expect(Math.abs(d.totals.kcal - x.days[(i + k) % 7].kcal)).toBeLessThan(260))
  })
  it('offers a better time only if it helps', () => {
    expect(day({ trainAt: 390 })!.better).not.toBeNull(); expect(day()!.better).toBeNull(); expect(day()!.fit!.verdict).toBe('good')
  })
  it('falls back when the profile no longer fits, and stops when it must', () => {
    expect(day({ style: 'keto' }, { diet: 'vegan' })!.diet.style).toBe('balanced')
    expect(day({ health: ['diabetes_meds'] })!.diet.pattern).toBe('none')
    expect(day({ health: ['pregnant'] }, { sex: 'female' })).toBeNull()
    expect(day({}, { weightKg: 58 })).toBeNull()
    expect(day({}, { weightKg: 64 })!.phase).toBe('hold')
  })
})
