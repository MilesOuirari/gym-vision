/**
 * Every number the nutrition engine relies on, with where it comes from.
 *
 * Sources were looked up on the web while this file was written (abstracts and official
 * pages, December 2026). Where only secondary sources could be reached, that is said.
 */
import type { Profile } from '../contracts/nutrition'

/** Shown wherever targets or plans are displayed. */
export const DISCLAIMER =
  'General guidance for healthy adults, calculated from standard formulas. It is not medical advice ' +
  'and does not replace a doctor or registered dietitian. Talk to a professional before changing your ' +
  'diet if you are pregnant or breastfeeding, under 18, over 65, have a medical condition (for example ' +
  'diabetes, kidney or heart disease), take regular medication, or have or had an eating disorder.'

// ---- Accepted input ranges --------------------------------------------------------------
// Outside these the engine returns an error result instead of a number. They are plausibility
// bounds for people the formulas could apply to, not medical cut-offs.
export const LIMITS = {
  /** Mifflin-St Jeor was derived from adults aged 19-78; teenagers get extra warnings. */
  age: { min: 13, max: 100 },
  heightCm: { min: 120, max: 230 },
  weightKg: { min: 30, max: 300 },
  /** Outside this the body-fat value is ignored (with a warning), not rejected. */
  bodyFatPercent: { min: 3, max: 60 },
  trainingDays: { min: 0, max: 7 },
} as const

// ---- Body mass index ---------------------------------------------------------------------
// WHO adult BMI classification (WHO Technical Report Series 894, 2000; WHO fact sheet
// "Obesity and overweight"): underweight < 18.5, normal 18.5-24.9, overweight (pre-obesity)
// 25-29.9, obesity class I 30-34.9, class II 35-39.9, class III >= 40. Adults only: under 18,
// WHO uses BMI-for-age growth references instead, so no category is given.
export const BMI_CUTOFFS = { underweight: 18.5, overweight: 25, obesity1: 30, obesity2: 35, obesity3: 40 } as const
/** From this BMI on (obesity class II) the engine asks the person to see a doctor first. */
export const BMI_SEE_DOCTOR = BMI_CUTOFFS.obesity2
export const AGE_ADULT = 18
/** Above this age the engine asks the person to check with a doctor first. */
export const AGE_SEE_DOCTOR_OVER = 65

// ---- Resting energy -----------------------------------------------------------------------
// Mifflin MD, St Jeor ST, et al. "A new predictive equation for resting energy expenditure
// in healthy individuals." Am J Clin Nutr 1990;51:241-7:
//   REE = 10 x weight(kg) + 6.25 x height(cm) - 5 x age(y) + 5 (men) / - 161 (women)
export const MIFFLIN = { weight: 10, height: 6.25, age: 5, male: 5, female: -161 } as const
// Katch-McArdle: REE = 370 + 21.6 x lean body mass(kg). Widely attributed to Katch & McArdle
// (textbook "Nutrition, Weight Control, and Exercise" / "Exercise Physiology"); the primary
// source could not be checked online. The 21.6 kcal/kg slope matches the regression in
// Cunningham JJ, Am J Clin Nutr 1980;33:2372-4 (BMR = 501.6 + 21.6 x LBM), which was checked.
export const KATCH_MCARDLE = { base: 370, perKgLean: 21.6 } as const

// ---- Activity -----------------------------------------------------------------------------
// The conventional multipliers used with resting-energy equations (often called the
// "Harris-Benedict activity factors"). Their original publication could not be verified
// online; they sit inside the physical-activity-level bands of FAO/WHO/UNU, "Human energy
// requirements" (Rome 2001, published 2004): sedentary/light 1.40-1.69, active 1.70-1.99,
// vigorous 2.00-2.39 — except "sedentary" 1.2 and "light" 1.375, which are deliberately lower
// for people who sit most of the day. They describe the whole day, so `trainingDays` is NOT
// added on top (that would count training twice).
export const ACTIVITY_FACTOR: Record<Profile['activity'], number> = {
  sedentary: 1.2,
  light: 1.375,
  moderate: 1.55,
  active: 1.725,
  very_active: 1.9,
}

// ---- Energy balance -----------------------------------------------------------------------
// About 7700 kcal per kg of body weight change (3500 kcal per pound, the figure used in the
// NHLBI patient material; first proposed by Wishnofsky 1958 — that attribution was not checked
// online). It overstates long-term change, so `weeklyChangeKg` is an expectation, not a promise.
export const KCAL_PER_KG = 7700

/** Target change in body weight per week, as a share of body weight. */
// Loss: 0.25 / 0.5 / 0.75 % per week. Helms, Aragon & Fitschen (JISSN 2014;11:20) recommend
// about 0.5-1 % per week to keep muscle (wording recalled from the abstract, which could not be
// re-opened online; a later review, PubMed Central PMC7052702, prefers <= 0.5 %), so "fast"
// stays under 1 %.
// Gain: 0.1 / 0.25 / 0.5 % per week. Iraki et al., "Nutrition recommendations for bodybuilders
// in the off-season", Sports 2019;7:154: about 0.25-0.5 % per week with a 10-20 % surplus.
export const PACE: Record<Profile['goal'], Record<Profile['pace'], number>> = {
  lose_fat: { slow: -0.0025, normal: -0.005, fast: -0.0075 },
  maintain: { slow: 0, normal: 0, fast: 0 },
  build_muscle: { slow: 0.001, normal: 0.0025, fast: 0.005 },
}

// Caps on the daily deficit: the NHLBI clinical guidelines (1998) and Practical Guide (2000)
// describe a deficit of 500 to 1,000 kcal/day (0.5-1 kg per week); the 2013 AHA/ACC/TOS
// obesity guideline prescribes 500 or 750 kcal/day. So never more than 1000 kcal/day, and
// never more than a quarter of total needs (design choice so small people are not pushed hard).
export const MAX_DEFICIT_KCAL = 1000
export const MAX_DEFICIT_SHARE = 0.25
// Caps on the surplus: Iraki et al. 2019 give 10-20 % above maintenance; 500 kcal/day is the
// absolute ceiling here (design choice — more mostly adds fat).
export const MAX_SURPLUS_KCAL = 500
export const MAX_SURPLUS_SHARE = 0.2

// Absolute calorie floor. The 2013 AHA/ACC/TOS guideline (Jensen et al., Circulation
// 2014;129:S102-38) lists 1,200-1,500 kcal/day for women and 1,500-1,800 kcal/day for men as
// the lowest self-directed diet prescriptions and reserves diets under 800 kcal/day for medical
// supervision. The engine therefore never targets below 1200 (women) / 1500 (men), and also
// never below the person's own resting energy, whichever is higher.
export const FLOOR_KCAL: Record<Profile['sex'], number> = { female: 1200, male: 1500 }

// ---- Protein ------------------------------------------------------------------------------
// Grams per kg of body weight per day, by goal and by how much the person trains.
//  * ISSN position stand, Jäger et al., JISSN 2017;14:20: 1.4-2.0 g/kg/day for most exercising
//    people; higher intakes (2.3-3.1 g/kg of fat-free mass) may be needed to keep lean mass
//    during a calorie deficit in resistance-trained people.
//  * ACSM / Academy of Nutrition and Dietetics / Dietitians of Canada joint position
//    (Thomas et al. 2016): 1.2-2.0 g/kg/day (range recalled, not re-checked online).
//  * Morton et al., Br J Sports Med 2018;52:376-84: gains level off around 1.6 g/kg/day.
//  * Iraki et al. 2019: 1.6-2.2 g/kg/day when gaining.
// 'low' = no training and a sedentary or lightly active day, 'mid' = 1-2 sessions a week or
// a moderately active day, 'high' = 3+ sessions a week or an active / very active day.
export type TrainingTier = 'low' | 'mid' | 'high'
export const PROTEIN_PER_KG: Record<Profile['goal'], Record<TrainingTier, number>> = {
  lose_fat: { low: 1.6, mid: 1.8, high: 2.0 },
  maintain: { low: 1.2, mid: 1.4, high: 1.6 },
  build_muscle: { low: 1.6, mid: 1.6, high: 1.8 },
}
// Protein is capped at 35 % of calories, the top of the Acceptable Macronutrient Distribution
// Range of the US Institute of Medicine (Dietary Reference Intakes, 2002/2005: protein 10-35 %,
// carbohydrate 45-65 %, fat 20-35 %; the carbohydrate range and the fibre value were checked
// online, the protein range is cited from the ISSN abstract which refers to it). The cap matters
// for heavy people, where grams per kg of total weight would overshoot.
export const MAX_PROTEIN_SHARE = 0.35

// ---- Fat, carbohydrate, fibre, water ---------------------------------------------------------
// EFSA (Scientific Opinion on Dietary Reference Values for fats, 2010): total fat 20-35 % of
// energy for adults. The engine sets fat to 25 % and never lets it fall below 20 %.
export const FAT_SHARE = 0.25
export const MIN_FAT_SHARE = 0.2
// Fibre: 14 g per 1000 kcal (Institute of Medicine adequate intake, 2002/2005), and at least
// 25 g/day (EFSA 2010: 25 g/day is adequate for normal bowel function in adults).
export const FIBRE_G_PER_1000_KCAL = 14
export const FIBRE_MIN_G = 25
// Water: EFSA 2010 adequate intake of total water (drinks plus food): 2.5 L/day for men,
// 2.0 L/day for women, under moderate temperature and activity. More is needed with sweat loss.
export const WATER_LITRES: Record<Profile['sex'], number> = { male: 2.5, female: 2.0 }

// ---- Meal plans -----------------------------------------------------------------------------
/** A plan counts as on target within these relative deviations. */
export const PLAN_TOLERANCE = { kcal: 0.05, protein: 0.1 } as const
