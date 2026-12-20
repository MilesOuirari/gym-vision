import type { Profile } from '../contracts/nutrition'
import { LIMITS } from './constants'
import type { InputProblem, Result, Warning } from './types'

/** A profile whose numbers are known to be finite and inside the accepted ranges. */
export interface CheckedProfile {
  profile: Profile
  /** Things that were quietly corrected (e.g. an impossible body-fat value was dropped). */
  adjustments: Warning[]
}

const SEXES = ['male', 'female']
const ACTIVITIES = ['sedentary', 'light', 'moderate', 'active', 'very_active']
const GOALS = ['lose_fat', 'maintain', 'build_muscle']
const PACES = ['slow', 'normal', 'fast']
const DIETS = ['none', 'vegetarian', 'vegan', 'halal', 'pescatarian']

function isNumber(x: unknown): x is number {
  return typeof x === 'number' && Number.isFinite(x)
}

/**
 * Checks a profile before any formula runs.
 *
 * Impossible height, weight or age (or a value that is not a number at all) is REJECTED with a
 * message per field, so nothing downstream can produce NaN. Values that are merely untidy are
 * CLAMPED and reported in `adjustments`: age is rounded down to whole years, training days are
 * limited to 0-7, meals per day to 3-5, and a body-fat value outside 3-60 % is ignored.
 */
export function checkProfile(input: Profile): Result<CheckedProfile> {
  const errors: InputProblem[] = []
  const adjustments: Warning[] = []
  if (input === null || typeof input !== 'object') {
    return { ok: false, errors: [{ field: 'profile', message: 'No profile was given.' }] }
  }
  const p = input as Partial<Profile>

  const range = (field: 'age' | 'heightCm' | 'weightKg', unit: string, what: string) => {
    const v = p[field]
    const { min, max } = LIMITS[field]
    if (!isNumber(v)) errors.push({ field, message: `Please enter your ${what} as a number.` })
    else if (v < min || v > max)
      errors.push({ field, message: `Your ${what} must be between ${min} and ${max} ${unit}. Please check the value.` })
  }
  range('age', 'years', 'age')
  range('heightCm', 'cm', 'height')
  range('weightKg', 'kg', 'weight')

  const oneOf = (field: keyof Profile, allowed: string[]) => {
    if (typeof p[field] !== 'string' || !allowed.includes(p[field] as string))
      errors.push({ field, message: `"${String(p[field])}" is not a valid value for ${field}. Use one of: ${allowed.join(', ')}.` })
  }
  oneOf('sex', SEXES)
  oneOf('activity', ACTIVITIES)
  oneOf('goal', GOALS)
  oneOf('pace', PACES)
  oneOf('diet', DIETS)

  if (errors.length > 0) return { ok: false, errors }

  const profile: Profile = {
    sex: p.sex!,
    age: Math.floor(p.age!),
    heightCm: p.heightCm!,
    weightKg: p.weightKg!,
    activity: p.activity!,
    trainingDays: 0,
    goal: p.goal!,
    pace: p.pace!,
    diet: p.diet!,
    avoid: Array.isArray(p.avoid) ? p.avoid.filter((x): x is string => typeof x === 'string' && x.trim() !== '') : [],
    mealsPerDay: 3,
  }

  const td = isNumber(p.trainingDays) ? Math.round(p.trainingDays) : 0
  profile.trainingDays = Math.min(LIMITS.trainingDays.max, Math.max(LIMITS.trainingDays.min, td))
  if (profile.trainingDays !== p.trainingDays)
    adjustments.push({ code: 'value_adjusted', message: `Training days per week was set to ${profile.trainingDays} (it must be a whole number from 0 to 7).` })

  const meals = isNumber(p.mealsPerDay) ? Math.round(p.mealsPerDay) : 3
  profile.mealsPerDay = Math.min(5, Math.max(3, meals)) as 3 | 4 | 5
  if (profile.mealsPerDay !== p.mealsPerDay)
    adjustments.push({ code: 'value_adjusted', message: `Meals per day was set to ${profile.mealsPerDay} (plans are built for 3, 4 or 5 meals).` })

  if (p.bodyFatPercent !== undefined && p.bodyFatPercent !== null) {
    const bf = p.bodyFatPercent
    if (isNumber(bf) && bf >= LIMITS.bodyFatPercent.min && bf <= LIMITS.bodyFatPercent.max) profile.bodyFatPercent = bf
    else
      adjustments.push({
        code: 'body_fat_ignored',
        message: `The body-fat value was ignored because it is outside ${LIMITS.bodyFatPercent.min}-${LIMITS.bodyFatPercent.max} %. Energy needs were estimated from height, weight and age instead.`,
      })
  }
  return { ok: true, value: { profile, adjustments } }
}
