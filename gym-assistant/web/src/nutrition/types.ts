import type { Food, Profile } from '../contracts/nutrition'
import type { StyleId } from './styles'

export type { Food, Profile }

/** One thing wrong with the input, in words the interface can show next to the field. */
export interface InputProblem {
  /** The profile field (or 'foods', 'grams' …) the message is about. */
  field: string
  message: string
}

/** Either a value or the list of reasons there is none. Never NaN, never a throw. */
export type Result<T> = { ok: true; value: T } | { ok: false; errors: InputProblem[] }

/** Energy and macronutrients of some amount of food. Grams except kcal. */
export interface Nutrients {
  kcal: number
  protein: number
  carbs: number
  fat: number
  fibre: number
}

export type WarningCode =
  | 'not_medical_advice'
  | 'under_18'
  | 'over_65'
  | 'bmi_underweight'
  | 'bmi_very_high'
  | 'no_deficit_underweight'
  | 'no_deficit_under_18'
  | 'no_surplus_high_bmi'
  | 'deficit_capped'
  | 'surplus_capped'
  | 'calorie_floor'
  | 'needs_below_floor'
  | 'protein_capped'
  | 'body_fat_ignored'
  | 'value_adjusted'
  | 'formula_less_reliable'

export interface Warning {
  code: WarningCode
  message: string
}

export type BmiCategory = 'underweight' | 'normal' | 'overweight' | 'obesity_1' | 'obesity_2' | 'obesity_3'

export interface BmiResult {
  /** kg/m², one decimal. */
  value: number
  /** WHO adult category; `null` under 18, where adult cut-offs do not apply. */
  category: BmiCategory | null
  /** Category in words, e.g. "Normal weight". */
  label: string
  /** Plain-language caveat: BMI cannot tell muscle from fat. Always present. */
  note: string
}

export type RestingFormula = 'mifflin_st_jeor' | 'katch_mcardle'

export interface EnergyNeeds {
  /** Resting energy, kcal/day. */
  restingKcal: number
  formula: RestingFormula
  /** Lean body mass in kg, when body fat was given and used. */
  leanMassKg?: number
  activityFactor: number
  /** Total daily energy expenditure, kcal/day. */
  totalKcal: number
  warnings: Warning[]
}

export interface Targets {
  /** Daily calorie target, kcal. */
  calories: number
  /** Grams per day. */
  protein: number
  fat: number
  carbs: number
  proteinPerKg: number
  /** Grams per day. */
  fibre: number
  /** Total water from drinks and food, litres per day. */
  waterLitres: number
  waterNote: string
  /** Expected change in body weight, kg per week; negative means loss. */
  weeklyChangeKg: number
  /** The goal the numbers are for; differs from `profile.goal` when a safety rule stepped in. */
  goalApplied: Profile['goal']
  /** The lowest calorie target the engine will set for this person. */
  floorKcal: number
  energy: EnergyNeeds
  bmi: BmiResult
  /** Plain-language messages to show with the numbers. */
  warnings: string[]
  /** The same warnings with a stable code each, for tests and translation. */
  notices: Warning[]
  disclaimer: string
}

export type MealSlot = 'breakfast' | 'lunch' | 'dinner' | 'snack'

/** What an item is doing in a meal. */
export type Role =
  | 'breakfast_starch'
  | 'breakfast_protein'
  | 'breakfast_fat'
  | 'protein'
  | 'starch'
  | 'bread'
  | 'vegetable'
  | 'fruit'
  | 'oil'
  | 'dish'
  | 'dairy'
  /** Nuts, avocado, olives or seeds beside a main meal. */
  | 'fat_side'
  | 'snack_protein'
  | 'snack_carb'

export interface PlanItem extends Nutrients {
  foodId: string
  name: Food['name']
  group: string
  role: Role
  grams: number
  /** `grams` as a multiple of the food's usual portion, one decimal. */
  portions: number
  /** The usual portion in words, e.g. "1 fillet". */
  portionLabel: string
  /** Foods that were in this place before, filled in by `swap`. */
  swappedFrom?: string[]
}

export interface PlanMeal {
  slot: MealSlot
  items: PlanItem[]
  totals: Nutrients
  /** The share of the day's calories this meal aims for, kcal. */
  targetKcal: number
}

export type Region = 'tunisia' | 'germany' | 'any'

export interface PlanOptions {
  /** Same profile, foods and seed always give the same plan. Default 1. */
  seed?: number
  /** Favour foods tagged for this cuisine. Default 'any'. */
  region?: Region
  /** Food ids to avoid repeating (used by the week plan for variety). */
  recentlyUsed?: string[]
}

export interface DayPlan {
  meals: PlanMeal[]
  totals: Nutrients
  target: { kcal: number; protein: number; carbs: number; fat: number }
  /** (plan − target) / target for calories and protein. */
  deviation: { kcal: number; protein: number }
  /** True when calories are within ±5 % and protein within ±10 % of the target. */
  withinTolerance: boolean
  diet: Profile['diet']
  avoid: string[]
  region: Region
  seed: number
  /** The lowest calorie target allowed for this person, carried along for `swap`. */
  floorKcal: number
  /** The way of eating it was built by, if it comes from a programme. */
  style?: StyleId
  warnings: string[]
  disclaimer: string
}

export interface WeekPlan {
  days: DayPlan[]
  /** Mean of the seven days. */
  averages: Nutrients
  /** How many different foods the week uses. */
  distinctFoods: number
  warnings: string[]
  disclaimer: string
}

export interface LogEntry extends Nutrients {
  foodId: string
  name: string
  grams: number
  meal?: MealSlot
  /** Whatever timestamp the caller passes (the engine never reads the clock). */
  time?: string
}

export interface Remaining extends Nutrients {
  /** True for each value already above its target. */
  over: { kcal: boolean; protein: boolean; carbs: boolean; fat: boolean; fibre: boolean }
}
