/**
 * Ways of eating, as rules a plan can be built by. What a person never eats (vegan, halal, an
 * allergy) is `diet` and `avoid`; a style is about what the plan is made of, and goes on top.
 *
 * None of them loses more weight than another at the same calories: Ge et al., BMJ 2020;369:m696
 * (121 trials) found similar losses at six months and little left of the differences at twelve.
 * So the style is the person's choice, and the deficit is always the same.
 */
import type { Food, Profile } from '../contracts/nutrition'

export const STYLES = ['balanced', 'mediterranean', 'high_protein', 'low_carb', 'keto', 'low_fat', 'paleo', 'dash', 'plant_rich'] as const
export type StyleId = (typeof STYLES)[number]

export interface Style {
  id: StyleId
  /** Share of energy from fat; what carbohydrate leaves over goes to fat where there is a limit on it. */
  fat: number
  /** Most grams of (digestible) carbohydrate in a day. */
  carbMax?: number
  /** Multiplies the protein target, inside the engine's cap of 35 % of energy. */
  protein?: number
  /** Meals without bread, rice, pasta or potatoes. */
  noStarch?: true
  allow: (f: Food) => boolean
  /** How gladly a food is chosen: 1 is neutral. */
  like: (f: Food) => number
  /** Diets that leave too little to choose from. */
  not: readonly Profile['diet'][]
}

const has = (f: Food, ...t: string[]): boolean => t.some((x) => f.tags.includes(x))
const processed = (f: Food): boolean => has(f, 'coldcut', 'fried', 'salty') || ['bacon', 'bratwurst', 'frankfurter', 'salami', 'merguez'].includes(f.id)
const plant = (f: Food): boolean => ['vegetable', 'fruit', 'legume'].includes(f.group) || has(f, 'nuts', 'seeds', 'wholegrain')
const POTATO = /potato/

const all: Record<StyleId, Omit<Style, 'id'>> = {
  balanced: { fat: 0.28, allow: () => true, like: (f) => (processed(f) ? 0.5 : plant(f) ? 1.2 : 1), not: [] },
  mediterranean: {
    fat: 0.35, not: [], allow: (f) => !['bacon', 'salami', 'frankfurter', 'bratwurst'].includes(f.id),
    like: (f) => (f.id === 'olive_oil' ? 8 : has(f, 'fish') ? 2.5 : f.group === 'legume' ? 2.5 : has(f, 'nuts', 'wholegrain') ? 2 : ['vegetable', 'fruit'].includes(f.group) ? 1.3 : f.id === 'butter' || f.id === 'cream' ? 0.1 : has(f, 'meat') && !/chicken|turkey/.test(f.id) ? 0.3 : 1),
  },
  high_protein: { fat: 0.25, protein: 1.15, not: [], allow: () => true, like: (f) => (processed(f) ? 0.4 : (f.per100g.protein * 4) / Math.max(1, f.per100g.kcal) > 0.45 ? 2 : 1) },
  // Under 130 g a day is the usual definition of low carbohydrate, under 50 g of ketogenic.
  low_carb: { fat: 0.35, carbMax: 130, not: [], allow: (f) => f.per100g.carbs <= 60, like: (f) => (f.group === 'vegetable' ? 1.4 : f.per100g.carbs > 25 ? 0.4 : 1) },
  keto: { fat: 0.65, carbMax: 45, noStarch: true, not: ['vegan'], allow: (f) => f.per100g.carbs <= (has(f, 'nuts', 'seeds') ? 20 : 7) && !has(f, 'fried'), like: (f) => (processed(f) ? 0.3 : has(f, 'fish') || f.id === 'avocado' || f.id === 'olive_oil' ? 2 : 1) },
  low_fat: { fat: 0.21, not: [], allow: (f) => f.per100g.fat <= 15 || has(f, 'oil'), like: (f) => (f.per100g.fat <= 3 ? 1.6 : f.per100g.fat > 8 && !has(f, 'oil') ? 0.4 : 1) },
  paleo: { fat: 0.35, not: ['vegan', 'vegetarian'], allow: (f) => (f.group !== 'grain' || POTATO.test(f.id)) && f.group !== 'legume' && f.group !== 'dairy' && f.group !== 'snack' && !has(f, 'dairy', 'gluten', 'soy', 'peanut', 'coldcut', 'supplement'), like: (f) => (processed(f) ? 0.2 : has(f, 'fish', 'nuts') ? 1.8 : 1) },
  dash: { fat: 0.27, not: [], allow: (f) => !processed(f) && !['sauerkraut', 'olives_green', 'olives_black', 'feta'].includes(f.id), like: (f) => (plant(f) ? 1.8 : f.group === 'dairy' && f.per100g.fat <= 2 ? 2 : has(f, 'meat') && !/chicken|turkey/.test(f.id) ? 0.4 : 1) },
  plant_rich: { fat: 0.3, not: [], allow: () => true, like: (f) => (f.group === 'legume' || has(f, 'soy') ? 4 : plant(f) ? 1.6 : has(f, 'meat') ? 0.15 : has(f, 'fish') ? 0.5 : 1) },
}
export const STYLE = Object.fromEntries(STYLES.map((id) => [id, { id, ...all[id] }])) as Record<StyleId, Style>
export const isStyle = (x: unknown): x is StyleId => STYLES.includes(x as StyleId)
