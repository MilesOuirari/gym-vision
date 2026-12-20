/** What the person tells the app about themselves. Stored on the phone only. */
export interface Profile {
  sex: 'male' | 'female'
  /** Whole years. */
  age: number
  heightCm: number
  weightKg: number
  /** Optional, improves the estimate of energy needs when known. */
  bodyFatPercent?: number
  activity: 'sedentary' | 'light' | 'moderate' | 'active' | 'very_active'
  /** Training sessions per week. */
  trainingDays: number
  goal: 'lose_fat' | 'maintain' | 'build_muscle'
  /** How fast, as a share of body weight per week for losing or gaining. */
  pace: 'slow' | 'normal' | 'fast'
  diet: 'none' | 'vegetarian' | 'vegan' | 'halal' | 'pescatarian'
  /** Food ids or tags to leave out (allergies, dislikes). */
  avoid: string[]
  mealsPerDay: 3 | 4 | 5
}

export interface Food {
  id: string
  name: { en: string; de?: string; fr?: string; ar?: string }
  /** e.g. 'protein', 'grain', 'vegetable', 'fruit', 'dairy', 'fat', 'legume', 'dish', 'snack'. */
  group: string
  /** e.g. 'meat', 'pork', 'fish', 'dairy', 'egg', 'gluten', 'nuts', 'tunisian', 'german'. */
  tags: string[]
  /** Per 100 g of the food as eaten. */
  per100g: { kcal: number; protein: number; carbs: number; fat: number; fibre?: number }
  /** A usual portion. */
  portion: { grams: number; label: string }
  /** Where the numbers come from; 'estimate' marks a value worked out from a recipe. */
  source: string
  estimate?: boolean
}
