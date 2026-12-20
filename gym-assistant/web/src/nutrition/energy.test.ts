import { describe, expect, it } from 'vitest'
import type { Profile } from '../contracts/nutrition'
import { bodyMassIndex, energyNeeds } from './index'
import { BASE, person } from './testing'

describe('bodyMassIndex', () => {
  it('pins the reference man: 80 kg, 180 cm gives BMI 24.7, normal weight', () => {
    const r = bodyMassIndex(BASE)
    expect(r.ok).toBe(true)
    if (!r.ok) return
    expect(r.value.value).toBe(24.7)
    expect(r.value.category).toBe('normal')
    expect(r.value.label).toBe('Normal weight')
  })

  it('uses the WHO adult cut-offs', () => {
    const at = (weightKg: number) => {
      const r = bodyMassIndex(person({ heightCm: 200, weightKg }))
      return r.ok ? r.value.category : 'error'
    }
    // At 2.00 m, BMI = weight / 4.
    expect(at(73.6)).toBe('underweight') // 18.4
    expect(at(74)).toBe('normal') // 18.5
    expect(at(99.6)).toBe('normal') // 24.9
    expect(at(100)).toBe('overweight') // 25.0
    expect(at(119.6)).toBe('overweight') // 29.9
    expect(at(120)).toBe('obesity_1') // 30.0
    expect(at(140)).toBe('obesity_2') // 35.0
    expect(at(160)).toBe('obesity_3') // 40.0
  })

  it('always says in plain words that BMI misreads muscular people', () => {
    const r = bodyMassIndex(BASE)
    expect(r.ok && r.value.note).toMatch(/muscular/)
    expect(r.ok && r.value.note).toMatch(/muscle from fat/)
  })

  it('gives no adult category under 18', () => {
    const r = bodyMassIndex(person({ age: 15, heightCm: 165, weightKg: 48 }))
    expect(r.ok).toBe(true)
    if (!r.ok) return
    expect(r.value.category).toBeNull()
    expect(r.value.note).toMatch(/under 18/)
  })
})

describe('energyNeeds', () => {
  it('pins Mifflin-St Jeor for the reference man: 1780 kcal resting', () => {
    const r = energyNeeds(BASE)
    expect(r.ok).toBe(true)
    if (!r.ok) return
    expect(r.value.restingKcal).toBe(1780) // 10·80 + 6.25·180 − 5·30 + 5
    expect(r.value.formula).toBe('mifflin_st_jeor')
    expect(r.value.activityFactor).toBe(1.55)
    expect(r.value.totalKcal).toBe(2759) // 1780 × 1.55
  })

  it('pins Mifflin-St Jeor for a woman of the same size: 1614 kcal', () => {
    const r = energyNeeds(person({ sex: 'female' }))
    expect(r.ok && r.value.restingKcal).toBe(1614) // 1780 − 5 − 161
  })

  it('uses Katch-McArdle when body fat is given and says so', () => {
    const r = energyNeeds(person({ bodyFatPercent: 15 }))
    expect(r.ok).toBe(true)
    if (!r.ok) return
    expect(r.value.formula).toBe('katch_mcardle')
    expect(r.value.leanMassKg).toBe(68)
    expect(r.value.restingKcal).toBe(1839) // 370 + 21.6·68 = 1838.8
  })

  it('uses each activity factor', () => {
    const factors = { sedentary: 1.2, light: 1.375, moderate: 1.55, active: 1.725, very_active: 1.9 } as const
    for (const [activity, factor] of Object.entries(factors)) {
      const r = energyNeeds(person({ activity: activity as Profile['activity'] }))
      expect(r.ok && r.value.activityFactor).toBe(factor)
      expect(r.ok && r.value.totalKcal).toBe(Math.round(1780 * factor))
    }
  })

  it('ignores an impossible body-fat value, falls back to Mifflin-St Jeor and says so', () => {
    for (const bodyFatPercent of [80, -5, 0, Number.NaN]) {
      const r = energyNeeds(person({ bodyFatPercent }))
      expect(r.ok).toBe(true)
      if (!r.ok) return
      expect(r.value.formula).toBe('mifflin_st_jeor')
      expect(r.value.restingKcal).toBe(1780)
      expect(r.value.warnings.map((w) => w.code)).toContain('body_fat_ignored')
    }
  })
})

describe('impossible inputs give a clear error, never NaN', () => {
  const bad: [string, Partial<Profile>, string][] = [
    ['height not a number', { heightCm: Number.NaN }, 'heightCm'],
    ['height zero', { heightCm: 0 }, 'heightCm'],
    ['height in metres by mistake', { heightCm: 1.8 }, 'heightCm'],
    ['height too large', { heightCm: 300 }, 'heightCm'],
    ['weight zero', { weightKg: 0 }, 'weightKg'],
    ['weight negative', { weightKg: -70 }, 'weightKg'],
    ['weight infinite', { weightKg: Number.POSITIVE_INFINITY }, 'weightKg'],
    ['weight too large', { weightKg: 700 }, 'weightKg'],
    ['age of a small child', { age: 5 }, 'age'],
    ['age impossible', { age: 150 }, 'age'],
    ['age not a number', { age: 'thirty' as unknown as number }, 'age'],
    ['unknown activity', { activity: 'couch' as unknown as Profile['activity'] }, 'activity'],
    ['unknown sex', { sex: undefined as unknown as Profile['sex'] }, 'sex'],
  ]
  for (const [name, change, field] of bad) {
    it(name, () => {
      for (const fn of [bodyMassIndex, energyNeeds]) {
        const r = fn(person(change))
        expect(r.ok).toBe(false)
        if (r.ok) return
        expect(r.errors.map((e) => e.field)).toContain(field)
        expect(r.errors.every((e) => e.message.length > 10)).toBe(true)
      }
    })
  }

  it('reports every wrong field at once', () => {
    const r = energyNeeds(person({ heightCm: 0, weightKg: 0, age: -1 }))
    expect(r.ok).toBe(false)
    if (r.ok) return
    expect(r.errors.map((e) => e.field).sort()).toEqual(['age', 'heightCm', 'weightKg'])
  })

  it('rejects a missing profile', () => {
    expect(energyNeeds(null as unknown as Profile).ok).toBe(false)
  })
})
