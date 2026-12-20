import type { Profile } from '../contracts/nutrition'
import {
  AGE_ADULT,
  AGE_SEE_DOCTOR_OVER,
  BMI_CUTOFFS,
  BMI_SEE_DOCTOR,
  DISCLAIMER,
  FAT_SHARE,
  FIBRE_G_PER_1000_KCAL,
  FIBRE_MIN_G,
  FLOOR_KCAL,
  KCAL_PER_KG,
  MAX_DEFICIT_KCAL,
  MAX_DEFICIT_SHARE,
  MAX_PROTEIN_SHARE,
  MAX_SURPLUS_KCAL,
  MAX_SURPLUS_SHARE,
  PACE,
  PROTEIN_PER_KG,
  WATER_LITRES,
  type TrainingTier,
} from './constants'
import { bmiOf, energyOf } from './energy'
import type { Result, Targets, Warning } from './types'
import { checkProfile } from './validate'

/** How much the person trains, for the protein table. Activity counts too, so a builder's day is not 'low'. */
export function trainingTier(profile: Profile): TrainingTier {
  if (profile.trainingDays >= 3 || profile.activity === 'active' || profile.activity === 'very_active') return 'high'
  if (profile.trainingDays >= 1 || profile.activity === 'moderate') return 'mid'
  return 'low'
}

/**
 * Daily calorie and macronutrient targets for the profile's goal and pace.
 *
 * Calories start from total daily energy and move by the deficit or surplus the chosen pace
 * needs, inside the caps and floors in constants.ts. Protein is grams per kg of body weight by
 * goal, fat is a fixed share of calories, carbohydrate is what remains.
 *
 * Safety rules (each one adds a warning when it changes the result):
 *  - calories never go below resting energy, nor below 1200 kcal (women) / 1500 kcal (men);
 *  - the deficit is capped at 1000 kcal/day and 25 % of needs, the surplus at 500 kcal/day and 20 %;
 *  - BMI under 18.5: no fat-loss target, maintenance instead;
 *  - under 18: no deficit, and a note to involve a parent and a doctor;
 *  - BMI 30 or more: no surplus;
 *  - BMI 35 or more, or older than 65: a note to check with a doctor first.
 */
export function targets(input: Profile): Result<Targets> {
  const checked = checkProfile(input)
  if (!checked.ok) return checked
  const profile = checked.value.profile
  const notices: Warning[] = [...checked.value.adjustments]
  const note = (code: Warning['code'], message: string) => notices.push({ code, message })

  const bmi = bmiOf(profile)
  const e = energyOf(profile)
  const minor = profile.age < AGE_ADULT

  // ---- Who should talk to someone first ------------------------------------------------------
  if (minor)
    note(
      'under_18',
      'You are under 18 and still growing. Please go through these numbers with a parent or guardian and a doctor before following them; they are rough estimates made for adults.',
    )
  if (profile.age > AGE_SEE_DOCTOR_OVER)
    note('over_65', 'Over 65, energy and protein needs vary more from person to person. Please check with your doctor before changing your diet or training.')
  if (bmi.value >= BMI_SEE_DOCTOR)
    note('bmi_very_high', `Your BMI is ${bmi.value}. Please see a doctor before starting a diet or training plan, so that it can be set up safely for you.`)
  if (!minor && bmi.value < BMI_CUTOFFS.underweight)
    note('bmi_underweight', `Your BMI is ${bmi.value}, which is below the healthy range. If you did not intend to be this light, please see a doctor.`)
  if (minor || profile.age > 78)
    note('formula_less_reliable', 'The energy formula was developed with adults aged 19 to 78, so the estimate is rougher at your age.')

  // ---- Which goal the numbers are for -------------------------------------------------------
  let goal = profile.goal
  if (goal === 'lose_fat' && minor) {
    goal = 'maintain'
    note('no_deficit_under_18', 'No calorie deficit is set under 18. The targets below keep your weight stable; a doctor can tell you whether losing weight is right for you.')
  } else if (goal === 'lose_fat' && bmi.value < BMI_CUTOFFS.underweight) {
    goal = 'maintain'
    note('no_deficit_underweight', 'Because your BMI is below 18.5, no fat-loss target is set. The targets below keep your weight stable instead.')
  } else if (goal === 'build_muscle' && bmi.value >= BMI_CUTOFFS.obesity1) {
    goal = 'maintain'
    note('no_surplus_high_bmi', 'With a BMI of 30 or more, eating above your needs is not recommended. The targets below keep calories at maintenance with enough protein to build muscle while training.')
  }

  // ---- Calories -------------------------------------------------------------------------------
  // The absolute floor only makes sense as a limit on deficits: when someone's total needs are
  // already below it, eating up to the floor would be a surplus, so needs win in that case.
  const absoluteFloor = Math.min(FLOOR_KCAL[profile.sex], e.total)
  const floor = Math.max(e.resting, absoluteFloor)
  const wanted = (PACE[goal][profile.pace] * profile.weightKg * KCAL_PER_KG) / 7 // kcal/day, signed
  let delta = wanted
  if (goal === 'lose_fat') {
    const cap = Math.min(MAX_DEFICIT_KCAL, MAX_DEFICIT_SHARE * e.total)
    if (-delta > cap) {
      delta = -cap
      note('deficit_capped', `The daily deficit was limited to ${Math.round(cap)} kcal, so weight loss will be slower than the pace you chose. Larger deficits cost muscle and are hard to sustain.`)
    }
  } else if (goal === 'build_muscle') {
    const cap = Math.min(MAX_SURPLUS_KCAL, MAX_SURPLUS_SHARE * e.total)
    if (delta > cap) {
      delta = cap
      note('surplus_capped', `The daily surplus was limited to ${Math.round(cap)} kcal. Eating more than that mostly adds fat, not muscle.`)
    }
  }
  let rawCalories = e.total + delta
  if (rawCalories < floor) {
    rawCalories = floor
    if (e.total <= FLOOR_KCAL[profile.sex])
      note('needs_below_floor', 'Your estimated energy needs are already low, so no further calorie cut is set. Moving more is the safer way to create a deficit; a doctor or dietitian can advise.')
    else
      note('calorie_floor', `Calories were kept at ${roundUp10(floor)} kcal, the lowest this app will set (never below your resting energy, nor below ${FLOOR_KCAL[profile.sex]} kcal). Going lower needs medical supervision.`)
  }
  // Round to 10 kcal, upwards at the floor so rounding can never dip under it.
  const floorKcal = roundUp10(floor)
  const calories = Math.max(floorKcal, Math.round(rawCalories / 10) * 10)

  // ---- Protein, fat, carbohydrate ----------------------------------------------------------
  const perKg = PROTEIN_PER_KG[goal][trainingTier(profile)]
  let protein = perKg * profile.weightKg
  const proteinCap = (MAX_PROTEIN_SHARE * calories) / 4
  if (protein > proteinCap) {
    protein = Math.floor(proteinCap) // rounded down so the share stays at or under the cap
    note('protein_capped', 'Protein was limited to 35 % of your calories; grams per kg of body weight would have asked for more than fits a balanced diet at this calorie level.')
  }
  protein = Math.round(protein)
  const fat = Math.round((FAT_SHARE * calories) / 9)
  const carbs = Math.max(0, Math.round((calories - protein * 4 - fat * 9) / 4))

  // ---- Fibre and water ---------------------------------------------------------------------
  const fibre = Math.max(FIBRE_MIN_G, Math.round((FIBRE_G_PER_1000_KCAL * calories) / 1000))
  const waterLitres = WATER_LITRES[profile.sex]
  const waterNote = `About ${waterLitres} litres of water a day from drinks and food together. You need more when you sweat a lot: on training days and in hot weather, drink extra.`

  note('not_medical_advice', DISCLAIMER)

  const energy = {
    restingKcal: Math.round(e.resting),
    formula: e.formula,
    activityFactor: e.factor,
    totalKcal: Math.round(e.total),
    warnings: [],
    ...(e.leanMassKg !== undefined ? { leanMassKg: Math.round(e.leanMassKg * 10) / 10 } : {}),
  }

  return {
    ok: true,
    value: {
      calories,
      protein,
      fat,
      carbs,
      proteinPerKg: Math.round((protein / profile.weightKg) * 100) / 100,
      fibre,
      waterLitres,
      waterNote,
      weeklyChangeKg: Math.round((((calories - e.total) * 7) / KCAL_PER_KG) * 100) / 100 + 0,
      goalApplied: goal,
      floorKcal,
      energy,
      bmi,
      warnings: notices.map((n) => n.message),
      notices,
      disclaimer: DISCLAIMER,
    },
  }
}

function roundUp10(x: number): number {
  return Math.ceil(x / 10 - 1e-9) * 10
}
