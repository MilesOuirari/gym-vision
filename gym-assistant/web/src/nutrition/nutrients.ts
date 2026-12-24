/** The vitamins, minerals and special fats the app counts, with their units. Contract for `data/micros.json` and `data/reference.json`. */
export const VITAMINS = ['vit_a', 'vit_b1', 'vit_b2', 'vit_b3', 'vit_b5', 'vit_b6', 'vit_b7', 'vit_b9', 'vit_b12', 'vit_c', 'vit_d', 'vit_e', 'vit_k'] as const
export const MINERALS = ['calcium', 'copper', 'iodine', 'iron', 'magnesium', 'manganese', 'phosphorus', 'potassium', 'selenium', 'sodium', 'zinc'] as const
export const EXTRA = ['omega3', 'saturated', 'sugars'] as const
export const NUTRIENTS = [...VITAMINS, ...MINERALS, ...EXTRA] as const
export type NutrientId = (typeof NUTRIENTS)[number]

/** vit_a: µg retinol equivalents (retinol + beta-carotene / 6). vit_b3: mg niacin. omega3: mg EPA + DHA. saturated, sugars: g. */
export const UNIT: Record<NutrientId, 'µg' | 'mg' | 'g'> = {
  vit_a: 'µg', vit_b1: 'mg', vit_b2: 'mg', vit_b3: 'mg', vit_b5: 'mg', vit_b6: 'mg', vit_b7: 'µg', vit_b9: 'µg', vit_b12: 'µg', vit_c: 'mg', vit_d: 'µg', vit_e: 'mg', vit_k: 'µg',
  calcium: 'mg', copper: 'mg', iodine: 'µg', iron: 'mg', magnesium: 'mg', manganese: 'mg', phosphorus: 'mg', potassium: 'mg', selenium: 'µg', sodium: 'mg', zinc: 'mg',
  omega3: 'mg', saturated: 'g', sugars: 'g',
}

/**
 * Per 100 g of a food of `foods.json`, by food id. A nutrient whose value is not known is left out:
 * the app then says so and never counts it as nothing.
 */
export interface Micro { /** Name and code of the record the values come from. */ from: string; /** Set if the record is a near relative, not the same food. */ near?: true; per100g: Partial<Record<NutrientId, number>> }
export type Micros = Record<string, Micro>

export interface Source { title: string; url: string }
type Four = { en: string; de: string; fr: string; ar: string }
/** Daily amounts for adults (EFSA). `kind`: a need that covers nearly everybody (pri), an adequate intake (ai), or an amount to stay under (max). */
export interface Reference {
  kind: 'pri' | 'ai' | 'max'
  male: number
  female: number
  /** Where women before the menopause, pregnant or older people differ. */
  femaleBefore50?: number
  over?: { age: number; male: number; female: number }
  /** The most that is safe in a day, from everything, or only from supplements; null if none was set. */
  upper: number | null
  upperFrom?: 'all' | 'supplements'
  /** What it does, in one short plain sentence. */
  does: Four
  /** Who often gets too little: tags the app matches with diet and training. */
  short: ('vegan' | 'vegetarian' | 'low_calorie' | 'keto' | 'dairy_free' | 'women' | 'over_65' | 'little_sun' | 'much_sweat' | 'endurance' | 'no_fish')[]
  sources: Source[]
}
export interface Supplement {
  id: string
  name: Four
  /** works: good evidence for a healthy trainee. lack: only if there is too little. weak: little or mixed evidence. avoid: not worth the risk. */
  grade: 'works' | 'lack' | 'weak' | 'avoid'
  /** One or two short sentences: what it does and does not do. */
  what: Four
  /** The amount studied, in plain words with units; empty for 'avoid'. */
  dose: Four
  /** When to take it, seen from training and meals; empty if it does not matter. */
  when: Four
  /** Who must not take it or must ask a doctor, and what it must not be combined with. */
  care: Four
  /** The nutrient it fills, if it is one. */
  fills?: NutrientId
  /** 'vegan' if it can be bought so, 'animal' if it cannot. */
  origin: 'vegan' | 'animal' | 'both'
  sources: Source[]
}
