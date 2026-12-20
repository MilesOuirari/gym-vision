import { describe, expect, it } from 'vitest'
import { draftFrom, errorsByField, profileFromDraft } from './Setup'

describe('set-up draft', () => {
  it('turns the default draft into a valid profile', () => {
    const p = profileFromDraft(draftFrom(null, 'any'))
    expect(errorsByField(p)).toEqual({})
    expect(p.bodyFatPercent).toBeUndefined()
  })
  it('passes empty or silly boxes to the engine, which names the field', () => {
    const d = { ...draftFrom(null, 'any'), age: '', heightCm: '9', weightKg: '70,5' }
    const p = profileFromDraft(d)
    expect(p.weightKg).toBe(70.5)
    const e = errorsByField(p)
    expect(Object.keys(e).sort()).toEqual(['age', 'heightCm'])
    expect(e.age).toMatch(/age/i)
  })
  it('keeps a typed body-fat value and drops an empty one', () => {
    expect(profileFromDraft({ ...draftFrom(null, 'any'), bodyFat: '18' }).bodyFatPercent).toBe(18)
    expect(profileFromDraft({ ...draftFrom(null, 'any'), bodyFat: '' }).bodyFatPercent).toBeUndefined()
  })
  it('round-trips a stored profile into the draft', () => {
    const p = profileFromDraft(draftFrom({ sex: 'female', age: 41, heightCm: 165, weightKg: 58.5, bodyFatPercent: 27, activity: 'active', trainingDays: 5, goal: 'lose_fat', pace: 'slow', diet: 'halal', avoid: ['pork'], mealsPerDay: 5 }, 'tunisia'))
    expect(p).toMatchObject({ sex: 'female', age: 41, weightKg: 58.5, bodyFatPercent: 27, diet: 'halal', mealsPerDay: 5 })
  })
})
