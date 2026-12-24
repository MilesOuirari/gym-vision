import type { Food, Profile } from '../contracts/nutrition'
import foodsJson from '../data/foods.json'
import type { Nutrients, Role } from './types'

/**
 * The bundled food table (src/data/foods.json), about 240 everyday foods as eaten.
 *
 * Conventions of the table:
 *  - `per100g.carbs` is AVAILABLE carbohydrate (without fibre), as on European labels;
 *    fibre is listed separately. Energy therefore checks as 4·protein + 4·carbs + 9·fat + 2·fibre.
 *  - Sources: USDA FoodData Central SR Legacy (public domain), ANSES-Ciqual 2020 (open licence),
 *    Open Food Facts (ODbL; © Open Food Facts contributors). Each row names its record.
 *    Dishes without an open entry are computed from a stated recipe and carry `estimate: true`.
 *  - The table is rebuilt with src/nutrition/tools/build_foods.py.
 *
 * Tags used by the engine:
 *  - what it is made of: meat, pork, fish, shellfish, dairy, egg, gluten, nuts, peanut, soy,
 *    sesame, honey, alcohol (every pork food is also tagged meat; shellfish is also tagged fish);
 *  - cuisine: tunisian, german;
 *  - how it is used in a meal: breakfast, starch, main, soup, snack, sweet, salty, oil, spread,
 *    seeds, dried, coldcut, supplement, substitute (plant-based stand-in for meat or dairy),
 *    fried, wholegrain, garnish;
 *  - countable: the usual portion is one piece (an egg, a roll), so plans use whole pieces.
 */
export const FOODS: Food[] = foodsJson

/** Tags a diet rules out. Halal here means no pork and no alcohol; the meat itself must be bought halal. */
export const DIET_EXCLUDES: Record<Profile['diet'], string[]> = {
  none: [],
  halal: ['pork', 'alcohol'],
  pescatarian: ['meat', 'pork'],
  vegetarian: ['meat', 'pork', 'fish', 'shellfish'],
  vegan: ['meat', 'pork', 'fish', 'shellfish', 'dairy', 'egg', 'honey'],
}

/** True when the food fits the diet. */
export function allowedByDiet(food: Food, diet: Profile['diet']): boolean {
  const banned = DIET_EXCLUDES[diet] ?? []
  return !food.tags.some((t) => banned.includes(t))
}

/** True when the food's id, one of its tags or its group is on the avoid list (case-insensitive). */
export function isAvoided(food: Food, avoid: string[]): boolean {
  if (avoid.length === 0) return false
  const keys = avoid.map((a) => a.trim().toLowerCase())
  return keys.includes(food.id.toLowerCase()) || keys.includes(food.group.toLowerCase()) || food.tags.some((t) => keys.includes(t.toLowerCase()))
}

/** The foods a person with this diet and avoid list can eat. */
export function filterFoods(foods: Food[], diet: Profile['diet'], avoid: string[] = []): Food[] {
  return foods.filter((f) => allowedByDiet(f, diet) && !isAvoided(f, avoid))
}

/** Nutrients in `grams` of a food, unrounded. */
export function nutrientsOf(food: Food, grams: number): Nutrients {
  const k = grams / 100
  return {
    kcal: food.per100g.kcal * k,
    protein: food.per100g.protein * k,
    carbs: food.per100g.carbs * k,
    fat: food.per100g.fat * k,
    fibre: (food.per100g.fibre ?? 0) * k,
  }
}

export function addNutrients(a: Nutrients, b: Nutrients): Nutrients {
  return { kcal: a.kcal + b.kcal, protein: a.protein + b.protein, carbs: a.carbs + b.carbs, fat: a.fat + b.fat, fibre: a.fibre + b.fibre }
}

export const ZERO: Nutrients = { kcal: 0, protein: 0, carbs: 0, fat: 0, fibre: 0 }

/** kcal to whole numbers, grams to one decimal. */
export function roundNutrients(n: Nutrients): Nutrients {
  const r1 = (x: number) => Math.round(x * 10) / 10 + 0
  return { kcal: Math.round(n.kcal) + 0, protein: r1(n.protein), carbs: r1(n.carbs), fat: r1(n.fat), fibre: r1(n.fibre) }
}

/** Share of a food's calories that comes from protein (0-1). */
export function proteinDensity(food: Food): number {
  return food.per100g.kcal > 0 ? Math.min(1, (food.per100g.protein * 4) / food.per100g.kcal) : 0
}

const has = (f: Food, tag: string) => f.tags.includes(tag)

/**
 * Whether a food can play a role in a planned meal. Plans never use alcohol, sweets, salty
 * snacks, sugary drinks or condiments on their own initiative; those are for the food log.
 */
export function fitsRole(f: Food, role: Role): boolean {
  if (has(f, 'alcohol') || has(f, 'sweet') || has(f, 'salty') || f.group === 'drink' || f.group === 'condiment') return false
  switch (role) {
    case 'breakfast_starch':
      return f.group === 'grain' && has(f, 'breakfast')
    case 'breakfast_protein':
      return (f.group === 'protein' || f.group === 'dairy' || f.group === 'legume') && has(f, 'breakfast')
    case 'breakfast_fat':
      return f.group === 'fat' && has(f, 'breakfast')
    case 'protein':
      return (f.group === 'protein' && !has(f, 'coldcut') && !has(f, 'supplement')) || (f.group === 'legume' && !has(f, 'spread'))
    case 'starch':
      return has(f, 'starch')
    case 'bread':
      return has(f, 'starch') && has(f, 'breakfast')
    case 'vegetable':
      return f.group === 'vegetable' && !has(f, 'garnish')
    case 'fruit':
      return f.group === 'fruit' && !has(f, 'dried')
    case 'oil':
      return f.group === 'fat' && has(f, 'oil')
    case 'dish':
      return f.group === 'dish' && has(f, 'main')
    case 'dairy':
      return f.group === 'dairy' && has(f, 'snack')
    case 'fat_side':
      return f.group === 'fat' && !has(f, 'oil') && !['butter', 'mayonnaise', 'cream'].includes(f.id)
    case 'snack_protein':
      return has(f, 'snack') && (f.group === 'dairy' || f.group === 'protein' || f.group === 'legume' || (f.group === 'fat' && (has(f, 'nuts') || has(f, 'seeds') || has(f, 'peanut'))))
    case 'snack_carb':
      return (f.group === 'grain' && (has(f, 'snack') || has(f, 'breakfast'))) || (f.group === 'snack') || (f.group === 'fruit' && has(f, 'dried'))
  }
}

/**
 * The smallest sensible change in amount for a food, in grams: whole pieces for countable
 * foods (half pieces when a piece is large), 5 g for oils, nuts and other dense foods, 25 g for
 * light foods such as vegetables, fruit, yogurt and soups, 10 g otherwise.
 */
export function stepOf(f: Food): number {
  if (has(f, 'countable')) return f.portion.grams > 100 ? f.portion.grams / 2 : f.portion.grams
  if (f.per100g.kcal >= 400 || f.group === 'fat') return 5
  if (f.per100g.kcal < 100) return 25
  return 10
}
