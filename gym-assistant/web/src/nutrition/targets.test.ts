import { describe, expect, it } from 'vitest'
import type { Profile } from '../contracts/nutrition'
import { FLOOR_KCAL } from './constants'
import { DISCLAIMER, targets } from './index'
import { BASE, person, profileGrid } from './testing'
import type { Targets, WarningCode } from './types'

function get(p: Profile): Targets {
  const r = targets(p)
  if (!r.ok) throw new Error('expected targets, got ' + JSON.stringify(r.errors))
  return r.value
}
const codes = (t: Targets): WarningCode[] => t.notices.map((n) => n.code)

describe('targets: pinned cases', () => {
  it('reference man, maintaining', () => {
    const t = get(BASE)
    expect(t.calories).toBe(2760) // 1780 × 1.55 = 2759, rounded to 10
    expect(t.protein).toBe(128) // 1.6 g/kg × 80
    expect(t.fat).toBe(77) // 25 % of 2760 / 9
    expect(t.carbs).toBe(389) // the rest
    expect(t.fibre).toBe(39) // 14 g per 1000 kcal
    expect(t.waterLitres).toBe(2.5)
    expect(t.weeklyChangeKg).toBe(0)
    expect(t.goalApplied).toBe('maintain')
    expect(t.energy.restingKcal).toBe(1780)
    expect(t.bmi.value).toBe(24.7)
  })

  it('reference man, losing fat at the normal pace (0.5 % of body weight a week)', () => {
    const t = get(person({ goal: 'lose_fat' }))
    expect(t.calories).toBe(2320) // 2759 − 0.4 kg × 7700 / 7 = 2319
    expect(t.protein).toBe(160) // 2.0 g/kg
    expect(t.weeklyChangeKg).toBe(-0.4)
  })

  it('reference man, building muscle at the normal pace (0.25 % a week)', () => {
    const t = get(person({ goal: 'build_muscle' }))
    expect(t.calories).toBe(2980) // 2759 + 0.2 kg × 7700 / 7 = 2979
    expect(t.protein).toBe(144) // 1.8 g/kg
    expect(t.weeklyChangeKg).toBe(0.2)
  })

  it('women get 2.0 litres of water, and fibre never falls under 25 g', () => {
    const t = get(person({ sex: 'female', heightCm: 160, weightKg: 52, activity: 'sedentary', trainingDays: 0 }))
    expect(t.waterLitres).toBe(2.0)
    expect(t.fibre).toBe(25)
  })

  it('carries the not-medical-advice text', () => {
    expect(DISCLAIMER).toMatch(/not medical advice/)
    const t = get(BASE)
    expect(t.disclaimer).toBe(DISCLAIMER)
    expect(t.warnings).toContain(DISCLAIMER)
  })
})

describe('targets: safety rules', () => {
  it('never sets calories below resting energy', () => {
    // A sedentary person has only 20 % between resting and total energy; a fast cut would cross it.
    const t = get(person({ activity: 'sedentary', trainingDays: 0, goal: 'lose_fat', pace: 'fast', weightKg: 100 }))
    expect(t.calories).toBeGreaterThanOrEqual(t.energy.restingKcal)
    expect(codes(t)).toContain('calorie_floor')
  })

  it('never sets calories below 1200 kcal for women', () => {
    // Body fat given, so resting energy (Katch-McArdle) is under 1200 and the absolute floor decides.
    const t = get(person({ sex: 'female', heightCm: 155, weightKg: 60, bodyFatPercent: 40, age: 50, activity: 'light', trainingDays: 0, goal: 'lose_fat', pace: 'fast' }))
    expect(t.energy.restingKcal).toBeLessThan(1200)
    expect(t.energy.totalKcal).toBeGreaterThan(1200)
    expect(t.calories).toBe(FLOOR_KCAL.female)
    expect(codes(t)).toContain('calorie_floor')
  })

  it('never sets calories below 1500 kcal for men', () => {
    const t = get(person({ heightCm: 165, weightKg: 70, bodyFatPercent: 35, age: 60, activity: 'light', trainingDays: 0, goal: 'lose_fat', pace: 'fast' }))
    expect(t.energy.restingKcal).toBeLessThan(1500)
    expect(t.energy.totalKcal).toBeGreaterThan(1500)
    expect(t.calories).toBe(FLOOR_KCAL.male)
    expect(codes(t)).toContain('calorie_floor')
  })

  it('sets no deficit when needs are already under the absolute floor', () => {
    const t = get(person({ heightCm: 150, weightKg: 46, age: 80, activity: 'sedentary', trainingDays: 0, goal: 'lose_fat' }))
    expect(t.energy.totalKcal).toBeLessThan(1500)
    expect(t.calories).toBeGreaterThanOrEqual(t.energy.totalKcal)
    expect(t.calories).toBeGreaterThanOrEqual(t.energy.restingKcal)
    expect(t.weeklyChangeKg).toBeGreaterThanOrEqual(0)
    expect(codes(t)).toContain('needs_below_floor')
  })

  it('caps the deficit at 1000 kcal a day', () => {
    // 150 kg at 0.75 % a week would need about 1240 kcal a day.
    const t = get(person({ weightKg: 150, heightCm: 185, activity: 'very_active', goal: 'lose_fat', pace: 'fast' }))
    expect(t.energy.totalKcal - t.calories).toBeLessThanOrEqual(1005)
    expect(t.energy.totalKcal - t.calories).toBeGreaterThan(990)
    expect(codes(t)).toContain('deficit_capped')
  })

  it('caps the deficit at a quarter of total needs', () => {
    const t = get(person({ weightKg: 120, heightCm: 170, bodyFatPercent: 45, activity: 'active', goal: 'lose_fat', pace: 'fast' }))
    expect(t.energy.totalKcal - t.calories).toBeLessThanOrEqual(0.25 * t.energy.totalKcal + 5)
    expect(codes(t)).toContain('deficit_capped')
  })

  it('caps the surplus at 500 kcal a day', () => {
    // 110 kg at 0.5 % a week would need about 605 kcal a day.
    const t = get(person({ weightKg: 110, heightCm: 200, activity: 'active', goal: 'build_muscle', pace: 'fast' }))
    expect(t.calories - t.energy.totalKcal).toBeLessThanOrEqual(505)
    expect(t.calories - t.energy.totalKcal).toBeGreaterThan(490)
    expect(codes(t)).toContain('surplus_capped')
  })

  it('caps the surplus at 20 % of total needs', () => {
    for (const p of profileGrid().filter((x) => x.goal === 'build_muscle')) {
      const t = get(p)
      expect(t.calories - t.energy.totalKcal).toBeLessThanOrEqual(Math.min(500, 0.2 * t.energy.totalKcal) + 10)
    }
  })

  it('BMI under 18.5: no fat-loss target, maintenance and a warning instead', () => {
    const t = get(person({ heightCm: 180, weightKg: 58, goal: 'lose_fat', pace: 'fast' }))
    expect(t.bmi.value).toBeLessThan(18.5)
    expect(t.goalApplied).toBe('maintain')
    expect(t.calories).toBeGreaterThanOrEqual(t.energy.totalKcal - 5)
    expect(t.weeklyChangeKg).toBeGreaterThanOrEqual(0)
    expect(codes(t)).toContain('no_deficit_underweight')
    expect(codes(t)).toContain('bmi_underweight')
  })

  it('under 18: no deficit, and a note to involve a parent and a doctor', () => {
    const t = get(person({ age: 16, heightCm: 170, weightKg: 85, goal: 'lose_fat', pace: 'fast' }))
    expect(t.goalApplied).toBe('maintain')
    expect(t.calories).toBeGreaterThanOrEqual(t.energy.totalKcal - 5)
    expect(codes(t)).toContain('no_deficit_under_18')
    const note = t.notices.find((n) => n.code === 'under_18')
    expect(note?.message).toMatch(/parent/)
    expect(note?.message).toMatch(/doctor/)
  })

  it('under 18 with another goal still gets the parent-and-doctor note', () => {
    expect(codes(get(person({ age: 17, goal: 'build_muscle' })))).toContain('under_18')
    expect(codes(get(person({ age: 18, goal: 'build_muscle' })))).not.toContain('under_18')
  })

  it('very high BMI (35 or more): a note to check with a doctor first', () => {
    const high = get(person({ heightCm: 170, weightKg: 105, goal: 'lose_fat' })) // BMI 36.3
    expect(high.notices.find((n) => n.code === 'bmi_very_high')?.message).toMatch(/doctor/)
    const lower = get(person({ heightCm: 170, weightKg: 95, goal: 'lose_fat' })) // BMI 32.9
    expect(codes(lower)).not.toContain('bmi_very_high')
  })

  it('older than 65: a note to check with a doctor first', () => {
    expect(get(person({ age: 66 })).notices.find((n) => n.code === 'over_65')?.message).toMatch(/doctor/)
    expect(codes(get(person({ age: 65 })))).not.toContain('over_65')
  })

  it('BMI 30 or more: no calorie surplus', () => {
    const t = get(person({ heightCm: 175, weightKg: 100, goal: 'build_muscle', pace: 'fast' }))
    expect(t.goalApplied).toBe('maintain')
    expect(t.calories).toBeLessThanOrEqual(t.energy.totalKcal + 5)
    expect(codes(t)).toContain('no_surplus_high_bmi')
  })

  it('impossible inputs give an error result', () => {
    for (const change of [{ heightCm: 0 }, { weightKg: Number.NaN }, { age: 3 }, { age: 200 }, { goal: 'shred' as unknown as Profile['goal'] }]) {
      const r = targets(person(change))
      expect(r.ok).toBe(false)
      if (!r.ok) expect(r.errors.length).toBeGreaterThan(0)
    }
  })

  it('clamps untidy values instead of failing: training days, meals per day, fractional age', () => {
    const t = get(person({ trainingDays: 12, mealsPerDay: 9 as unknown as 5, age: 30.9 }))
    expect(t.energy.restingKcal).toBe(1780)
    expect(codes(t).filter((c) => c === 'value_adjusted').length).toBe(2)
  })
})

describe('targets: properties over a grid of profiles', () => {
  const grid = profileGrid()

  it('holds every invariant for every profile', () => {
    expect(grid.length).toBeGreaterThan(1000)
    for (const p of grid) {
      const t = get(p)
      const tag = JSON.stringify(p)
      // No NaN anywhere.
      for (const v of [t.calories, t.protein, t.fat, t.carbs, t.fibre, t.waterLitres, t.weeklyChangeKg, t.proteinPerKg, t.floorKcal, t.bmi.value])
        expect(Number.isFinite(v), tag).toBe(true)
      // Floors.
      expect(t.calories, tag).toBeGreaterThanOrEqual(t.energy.restingKcal)
      expect(t.calories, tag).toBeGreaterThanOrEqual(Math.min(FLOOR_KCAL[p.sex], t.energy.totalKcal))
      expect(t.calories, tag).toBeGreaterThanOrEqual(t.floorKcal)
      // Caps.
      expect(t.energy.totalKcal - t.calories, tag).toBeLessThanOrEqual(Math.min(1000, 0.25 * t.energy.totalKcal) + 10)
      expect(t.calories - t.energy.totalKcal, tag).toBeLessThanOrEqual(Math.min(500, 0.2 * t.energy.totalKcal) + 10)
      // Never a deficit for minors or underweight adults.
      if (p.age < 18 || t.bmi.value < 18.5) expect(t.calories, tag).toBeGreaterThanOrEqual(t.energy.totalKcal - 5)
      // Protein inside the position-stand range, or capped at 35 % of calories.
      const share = (t.protein * 4) / t.calories
      expect(share, tag).toBeLessThanOrEqual(0.351)
      if (!codes(t).includes('protein_capped')) {
        expect(t.proteinPerKg, tag).toBeGreaterThanOrEqual(1.19)
        expect(t.proteinPerKg, tag).toBeLessThanOrEqual(2.01)
      }
      // Fat at least 20 % of calories, carbohydrate takes the rest, and the three add up.
      expect((t.fat * 9) / t.calories, tag).toBeGreaterThanOrEqual(0.2)
      expect(t.carbs, tag).toBeGreaterThan(0)
      expect(Math.abs(t.protein * 4 + t.fat * 9 + t.carbs * 4 - t.calories), tag).toBeLessThanOrEqual(12)
      expect(t.fibre, tag).toBeGreaterThanOrEqual(25)
      // Every result says it is not medical advice; warnings are sentences.
      expect(codes(t), tag).toContain('not_medical_advice')
      expect(t.warnings.length).toBe(t.notices.length)
      expect(t.warnings.every((w) => w.length > 20)).toBe(true)
    }
  })

  it('a faster pace never means more calories when losing, nor fewer when gaining', () => {
    for (const p of grid.filter((x) => x.pace === 'slow')) {
      const slow = get(p).calories
      const fast = get({ ...p, pace: 'fast' }).calories
      if (p.goal === 'lose_fat') expect(fast).toBeLessThanOrEqual(slow)
      if (p.goal === 'build_muscle') expect(fast).toBeGreaterThanOrEqual(slow)
    }
  })
})
