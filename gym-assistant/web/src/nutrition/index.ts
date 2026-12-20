/**
 * Nutrition module: fixed, published formulas and a bundled food table. No AI model, no
 * network, no clock, no randomness beyond an explicit seed. Pure TypeScript.
 *
 *   bodyMassIndex(profile)            BMI, WHO adult category, note on its limits
 *   energyNeeds(profile)              resting energy, activity factor, total daily energy
 *   targets(profile)                  calories, protein / fat / carbs, fibre, water, warnings
 *   mealPlan(profile, FOODS, opts?)   one day of meals on target
 *   weekPlan(profile, FOODS, opts?)   seven days with variety
 *   swap(plan, meal, item, FOODS)     exchange one item for a comparable food
 *   addEntry / dayTotals / remaining  food log
 *
 * Functions that take a profile return a `Result`: `{ ok: true, value }` or
 * `{ ok: false, errors }` with a message per field — never NaN and never a throw.
 * Show `DISCLAIMER` wherever these numbers appear. Sources are in constants.ts.
 */
export { DISCLAIMER, PLAN_TOLERANCE, LIMITS, FLOOR_KCAL, ACTIVITY_FACTOR, PROTEIN_PER_KG } from './constants'
export { bodyMassIndex, energyNeeds, bmiCategory } from './energy'
export { targets, trainingTier } from './targets'
export { mealPlan, weekPlan, swap } from './plan'
export { addEntry, dayTotals, remaining } from './log'
export { FOODS, DIET_EXCLUDES, allowedByDiet, isAvoided, filterFoods, nutrientsOf, fitsRole } from './foods'
export { checkProfile } from './validate'
export type {
  BmiCategory,
  BmiResult,
  DayPlan,
  EnergyNeeds,
  InputProblem,
  LogEntry,
  MealSlot,
  Nutrients,
  PlanItem,
  PlanMeal,
  PlanOptions,
  Region,
  Remaining,
  RestingFormula,
  Result,
  Role,
  Targets,
  Warning,
  WarningCode,
  WeekPlan,
} from './types'
