import type { Profile } from '../contracts/nutrition'
import { ACTIVITY_FACTOR, AGE_ADULT, BMI_CUTOFFS, KATCH_MCARDLE, MIFFLIN } from './constants'
import type { BmiCategory, BmiResult, EnergyNeeds, Result, Warning } from './types'
import { checkProfile } from './validate'

const BMI_LABEL: Record<BmiCategory, string> = {
  underweight: 'Underweight',
  normal: 'Normal weight',
  overweight: 'Overweight',
  obesity_1: 'Obesity class I',
  obesity_2: 'Obesity class II',
  obesity_3: 'Obesity class III',
}

const BMI_NOTE =
  'BMI only compares weight with height. It cannot tell muscle from fat, so very muscular people can land in ' +
  '"overweight" while being lean, and it says nothing about where fat sits. Treat it as a rough screen, not a verdict.'
const BMI_NOTE_MINOR =
  ' The adult categories do not apply under 18; growing bodies are assessed with age-specific charts by a doctor.'

/** WHO adult category for a BMI value (see constants.ts for the source). */
export function bmiCategory(bmi: number): BmiCategory {
  if (bmi < BMI_CUTOFFS.underweight) return 'underweight'
  if (bmi < BMI_CUTOFFS.overweight) return 'normal'
  if (bmi < BMI_CUTOFFS.obesity1) return 'overweight'
  if (bmi < BMI_CUTOFFS.obesity2) return 'obesity_1'
  if (bmi < BMI_CUTOFFS.obesity3) return 'obesity_2'
  return 'obesity_3'
}

/** BMI without input checks; callers pass a checked profile. */
export function bmiOf(profile: Profile): BmiResult {
  const m = profile.heightCm / 100
  const raw = profile.weightKg / (m * m)
  const adult = profile.age >= AGE_ADULT
  // Classify the value people will see, so 24.96 is shown as 25.0 and called overweight.
  const value = Math.round(raw * 10) / 10
  const category = adult ? bmiCategory(value) : null
  return {
    value,
    category,
    label: category ? BMI_LABEL[category] : 'Not classified (under 18)',
    note: adult ? BMI_NOTE : BMI_NOTE + BMI_NOTE_MINOR,
  }
}

/**
 * Body mass index (weight / height²) with the WHO adult category and a plain-language note on
 * what BMI cannot see. Returns an error result for impossible height, weight or age.
 */
export function bodyMassIndex(profile: Profile): Result<BmiResult> {
  const checked = checkProfile(profile)
  if (!checked.ok) return checked
  return { ok: true, value: bmiOf(checked.value.profile) }
}

/** Unrounded resting and total energy; callers pass a checked profile. */
export function energyOf(profile: Profile): { resting: number; total: number; formula: EnergyNeeds['formula']; leanMassKg?: number; factor: number } {
  const factor = ACTIVITY_FACTOR[profile.activity]
  if (profile.bodyFatPercent !== undefined) {
    const lean = profile.weightKg * (1 - profile.bodyFatPercent / 100)
    const resting = KATCH_MCARDLE.base + KATCH_MCARDLE.perKgLean * lean
    return { resting, total: resting * factor, formula: 'katch_mcardle', leanMassKg: lean, factor }
  }
  const resting =
    MIFFLIN.weight * profile.weightKg +
    MIFFLIN.height * profile.heightCm -
    MIFFLIN.age * profile.age +
    (profile.sex === 'male' ? MIFFLIN.male : MIFFLIN.female)
  return { resting, total: resting * factor, formula: 'mifflin_st_jeor', factor }
}

/**
 * Resting energy (Mifflin-St Jeor, or Katch-McArdle when body fat is given), the activity
 * factor and total daily energy, all in kcal/day. `formula` says which equation was used.
 * These are population estimates: an individual can differ by 10 % or more.
 */
export function energyNeeds(profile: Profile): Result<EnergyNeeds> {
  const checked = checkProfile(profile)
  if (!checked.ok) return checked
  const p = checked.value.profile
  const e = energyOf(p)
  const warnings: Warning[] = [...checked.value.adjustments]
  if (p.age < AGE_ADULT || p.age > 78)
    warnings.push({
      code: 'formula_less_reliable',
      message: 'The energy formula was developed with adults aged 19 to 78, so the estimate is rougher at your age.',
    })
  const value: EnergyNeeds = {
    restingKcal: Math.round(e.resting),
    formula: e.formula,
    activityFactor: e.factor,
    totalKcal: Math.round(e.total),
    warnings,
  }
  if (e.leanMassKg !== undefined) value.leanMassKg = Math.round(e.leanMassKg * 10) / 10
  return { ok: true, value }
}
