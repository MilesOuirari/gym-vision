/**
 * Meal plans from the food table.
 *
 * How a day is built:
 *  1. The day's calories are split over the meals (breakfast / lunch / dinner / snacks).
 *  2. Each meal gets a template of roles — a protein source, a starch, vegetables or fruit and
 *     a fat, or a mixed dish with a side — and a food is drawn for every role with a seeded
 *     random generator. The draw favours the chosen cuisine, foods not used recently, and
 *     foods whose protein content suits the day's protein target.
 *  3. Amounts are then tuned in practical steps (whole eggs, 10 g of rice, 5 g of oil) by a
 *     small local search until the day is as close as possible to the calorie and protein
 *     targets, with each meal near its share and each food near its usual portion.
 *  4. If the day is still off target, single foods are exchanged for leaner or richer ones and
 *     step 3 is repeated.
 * Nothing here is random beyond the seed: the same profile, foods and seed give the same plan.
 */
import type { Food, Profile } from '../contracts/nutrition'
import { DISCLAIMER, PLAN_TOLERANCE } from './constants'
import { ZERO, addNutrients, filterFoods, fitsRole, nutrientsOf, proteinDensity, roundNutrients, stepOf } from './foods'
import { mulberry32, seedFrom } from './rng'
import { STYLE, type Style } from './styles'
import { targets as computeTargets } from './targets'
import type { DayPlan, MealSlot, Nutrients, PlanItem, PlanMeal, PlanOptions, Region, Result, Role, Targets, WeekPlan } from './types'

// ---- Meal structure -----------------------------------------------------------------------

const SPLITS: Record<3 | 4 | 5, { slot: MealSlot; share: number }[]> = {
  3: [
    { slot: 'breakfast', share: 0.28 },
    { slot: 'lunch', share: 0.37 },
    { slot: 'dinner', share: 0.35 },
  ],
  4: [
    { slot: 'breakfast', share: 0.25 },
    { slot: 'lunch', share: 0.33 },
    { slot: 'snack', share: 0.12 },
    { slot: 'dinner', share: 0.3 },
  ],
  5: [
    { slot: 'breakfast', share: 0.23 },
    { slot: 'snack', share: 0.1 },
    { slot: 'lunch', share: 0.31 },
    { slot: 'snack', share: 0.1 },
    { slot: 'dinner', share: 0.26 },
  ],
}

const REGION_TAG: Record<Region, string | null> = { tunisia: 'tunisian', germany: 'german', any: null }

/** Roles whose food mainly decides how much protein a meal carries. */
const PROTEIN_ROLES: Role[] = ['protein', 'breakfast_protein', 'snack_protein', 'dairy', 'dish']

/** Largest amount of a food in one meal, in usual portions, before scaling for very high targets. */
const MAX_PORTIONS: Record<Role, number> = {
  breakfast_starch: 2.5,
  breakfast_protein: 2.5,
  breakfast_fat: 2.5,
  protein: 2.5,
  starch: 2.5,
  bread: 2.5,
  vegetable: 2,
  fruit: 2,
  oil: 3,
  dish: 2.2,
  dairy: 2,
  fat_side: 2.5,
  snack_protein: 2.5,
  snack_carb: 3,
}

/** One food in one meal while amounts are being tuned. */
interface Slot {
  food: Food
  role: Role
  meal: number
  optional: boolean
  g: number
  g0: number
  min: number
  max: number
  step: number
  /** For optional items: the smallest amount worth serving. Below it the item is left out. */
  least: number
  history?: string[]
}

interface Build {
  pool: Food[]
  byRole: Map<Role, Food[]>
  rng: () => number
  regionTag: string | null
  /** The cuisine tag NOT asked for, if a region was chosen; its foods are drawn rarely. */
  otherRegionTag: string | null
  /** Plant-based stand-ins for meat and dairy are drawn rarely unless the diet is meat-free. */
  plantBased: boolean
  /** Protein's share of the day's calories. */
  density: number
  used: Set<string>
  /** Weight multipliers (< 1) for foods eaten on earlier days. */
  recent: Map<string, number>
  kcalTarget: number
  proteinTarget: number
  fatTarget: number
  mealTargets: number[]
  style: Style | null
}

function roundTo(x: number, step: number): number {
  return Math.round(x / step) * step
}

function densityFit(pd: number, density: number, dish: boolean): number {
  if (density >= 0.26) {
    if (dish) return pd >= 0.3 ? 2 : pd >= 0.2 ? 0.7 : 0.2
    return pd >= 0.55 ? 4 : pd >= 0.4 ? 1.5 : pd >= 0.25 ? 0.4 : 0.1
  }
  if (density <= 0.18) return pd <= 0.3 ? 2.5 : pd <= 0.5 ? 1 : 0.35
  return pd >= 0.2 ? 1 : 0.6
}

function weightOf(f: Food, role: Role, b: Build): number {
  let w = b.style ? b.style.like(f) : 1
  if (b.regionTag && f.tags.includes(b.regionTag)) w *= 3.5
  else if (b.otherRegionTag && f.tags.includes(b.otherRegionTag)) w *= 0.15
  if (!b.plantBased && f.tags.includes('substitute')) w *= 0.15
  // At lunch and dinner the starch is usually rice, pasta, potatoes or couscous rather than bread.
  if (role === 'starch' && f.tags.includes('breakfast')) w *= 0.35
  const seen = b.recent.get(f.id)
  if (seen !== undefined && role !== 'oil') w *= seen
  if (f.tags.includes('fried')) w *= 0.5
  if (f.tags.includes('supplement')) w *= b.density >= 0.27 ? 1 : 0.05
  if (PROTEIN_ROLES.includes(role)) w *= densityFit(proteinDensity(f), b.density, role === 'dish')
  return w
}

/** Draws one food for a role, never one already on today's plate (oil may repeat). */
function draw(role: Role, b: Build): Food | null {
  const candidates = (b.byRole.get(role) ?? []).filter((f) => role === 'oil' || !b.used.has(f.id))
  if (candidates.length === 0) return null
  let weights = candidates.map((f) => weightOf(f, role, b))
  // Weight 0 means "eaten yesterday": leave those out whenever anything else is available.
  if (weights.some((w) => w > 0)) {
    const fresh = candidates.map((f, i) => ({ f, w: weights[i] })).filter((x) => x.w > 0)
    candidates.length = 0
    candidates.push(...fresh.map((x) => x.f))
    weights = fresh.map((x) => x.w)
  } else weights = weights.map(() => 1)
  const total = weights.reduce((a, x) => a + x, 0)
  let r = b.rng() * total
  let chosen = candidates[candidates.length - 1]
  for (let i = 0; i < candidates.length; i++) {
    r -= weights[i]
    if (r < 0) {
      chosen = candidates[i]
      break
    }
  }
  b.used.add(chosen.id)
  return chosen
}

/** Amount limits for a food in a role. */
function limits(food: Food, role: Role, optional: boolean, kcalTarget: number): { min: number; max: number; step: number; least: number } {
  const step = stepOf(food)
  const usual = food.portion.grams
  // Very high calorie targets need bigger plates.
  // (Not for fruit, vegetables and dairy: three apples at one meal is not a practical portion.)
  const scales = role !== 'fruit' && role !== 'vegetable' && role !== 'dairy'
  const big = scales ? Math.min(1.7, Math.max(1, kcalTarget / 2600)) : 1
  let max = Math.max(step, roundTo(MAX_PORTIONS[role] * big * usual, step))
  if (food.tags.includes('supplement')) max = Math.max(step, roundTo(2 * usual, step))
  let min = 0
  if (!optional) {
    const share = role === 'protein' || role === 'dish' ? 0.4 : 0.5
    min = Math.max(step, Math.floor((share * usual) / step + 1e-9) * step)
  }
  if (min > max) min = max
  // Half a usual portion is the least worth putting on a plate (a teaspoon for oil).
  const least = role === 'oil' ? step : Math.min(max, Math.max(step, roundTo(0.5 * usual, step)))
  return { min, max, step, least }
}

function makeSlot(food: Food, role: Role, meal: number, optional: boolean, b: Build): Slot {
  const l = limits(food, role, optional, b.kcalTarget)
  return { food, role, meal, optional, g: 0, g0: 0, ...l }
}

/** Chooses the foods for every meal of the day. */
function chooseFoods(b: Build, split: { slot: MealSlot; share: number }[]): Slot[] {
  const slots: Slot[] = []
  const add = (role: Role, meal: number, optional = false): boolean => {
    const f = draw(role, b)
    if (!f) return false
    slots.push(makeSlot(f, role, meal, optional, b))
    return true
  }

  const st = b.style
  if (st) {
    const starch = (meal: number): void => { if (st.noStarch || !add('starch', meal)) add('vegetable', meal) }
    const one = (meal: number, ...roles: Role[]): void => { roles.some((x) => add(x, meal)) }
    split.forEach((m, meal) => {
      const kcal = b.mealTargets[meal]
      if (m.slot === 'breakfast') {
        one(meal, 'breakfast_protein', 'protein')
        if (st.noStarch) one(meal, 'vegetable'); else one(meal, 'breakfast_starch', 'fruit')
        if (st.noStarch || kcal >= 450) add(st.noStarch ? 'fat_side' : 'breakfast_fat', meal, !st.noStarch)
        if (!st.noStarch) add('fruit', meal, kcal < 300)
        if (kcal >= 750 || b.density >= 0.28) add('dairy', meal, true)
      } else if (m.slot === 'snack') {
        if (st.noStarch) { one(meal, 'dairy', 'snack_protein', 'fat_side'); if (kcal >= 200) add('fat_side', meal, true) }
        else { add('fruit', meal, b.density >= 0.3); if (kcal >= 140) one(meal, 'snack_protein', 'fat_side') }
        if (kcal >= 380 && !st.carbMax) add('snack_carb', meal, true)
      } else {
        // a big plate, as when the day has only two or three meals, gets more on it
        add('protein', meal); starch(meal); add('vegetable', meal); add('oil', meal, true)
        if (st.noStarch) add('fat_side', meal, true)
        if (kcal >= 650) add(st.noStarch ? 'dairy' : 'fruit', meal, true)
        if (kcal >= 900) add('fat_side', meal, true)
        if (kcal >= 1000 && !st.carbMax) add('bread', meal, true)
        if (kcal >= 1000) add('dairy', meal, true)
      }
    })
    return slots
  }

  // At most one mixed dish a day, so the other meals can still be tuned freely.
  const mains = split.map((m, i) => ({ ...m, i })).filter((m) => m.slot === 'lunch' || m.slot === 'dinner')
  const hasDishes = (b.byRole.get('dish') ?? []).length > 0
  const roll = b.rng()
  const dishChance = b.density >= 0.28 ? 0.3 : 0.65
  let dishMeal = -1
  if (hasDishes && roll < dishChance) dishMeal = mains[roll < dishChance / 2 ? 0 : mains.length - 1].i

  split.forEach((m, meal) => {
    const kcal = b.mealTargets[meal]
    if (m.slot === 'breakfast') {
      add('breakfast_starch', meal)
      add('breakfast_protein', meal)
      add('fruit', meal, kcal < 300)
      if (kcal >= 450) add('breakfast_fat', meal, true)
      if (kcal >= 800 || b.density >= 0.3) add('dairy', meal, true)
    } else if (m.slot === 'snack') {
      if (kcal < 140) {
        add(b.density >= 0.22 ? 'snack_protein' : 'fruit', meal) || add('fruit', meal) || add('snack_carb', meal)
      } else {
        add('fruit', meal, b.density >= 0.3)
        add('snack_protein', meal)
        if (kcal >= 380) add('snack_carb', meal, true)
      }
    } else if (meal === dishMeal) {
      add('dish', meal)
      add('vegetable', meal)
      if (kcal >= 550) add('fruit', meal, true)
      if (kcal >= 800) add('bread', meal, true)
      if (b.density >= 0.24 || kcal >= 1100) add('dairy', meal, true)
    } else {
      add('protein', meal)
      add('starch', meal)
      const starchIsBread = slots[slots.length - 1]?.food.tags.includes('breakfast') ?? false
      add('vegetable', meal)
      add('oil', meal, true)
      if (kcal >= 650) add('fruit', meal, true)
      if (kcal >= 1000 && !starchIsBread) add('bread', meal, true)
      if (kcal >= 1250 || (kcal >= 1000 && starchIsBread)) add('dairy', meal, true)
    }
  })
  return slots
}

/** Starting amounts: each meal's usual portions scaled to that meal's calorie share. */
function seedAmounts(slots: Slot[], mealTargets: number[]): void {
  mealTargets.forEach((target, meal) => {
    const mine = slots.filter((s) => s.meal === meal)
    const usualKcal = mine.reduce((a, s) => a + (s.food.portion.grams * s.food.per100g.kcal) / 100, 0)
    const scale = usualKcal > 0 ? target / usualKcal : 1
    for (const s of mine) {
      const k = s.role === 'vegetable' ? Math.min(scale, 1.5) : scale
      const g = roundTo(s.food.portion.grams * k, s.step)
      s.g0 = Math.min(s.max, Math.max(s.optional ? 0 : s.min, g))
      if (s.optional && s.g0 > 0 && s.g0 < s.least) s.g0 = s.least
      s.g = s.g0
    }
  })
}

// ---- Tuning amounts -----------------------------------------------------------------------

const W_KCAL = 1 / (0.02 * 0.02)
const W_PROTEIN = 1 / (0.04 * 0.04)
const W_MEAL = 0.3 / (0.15 * 0.15)
const W_FAT = 1 / (0.04 * 0.04)
const W_FAT_TARGET = 1 / (0.2 * 0.2)

/** What the amounts are tuned towards. `floor` is the calorie level the day must not fall below. */
interface Goal {
  kcal: number
  protein: number
  fat: number
  floor: number
  /** Most grams of carbohydrate, where the style has a limit. */
  carbMax?: number
}

/**
 * Tunes the amounts in place. A steepest-descent search over single steps (one food a step up
 * or down) and, when none helps, paired steps (one food up, another down), on a cost that puts
 * the day's calories and protein first, then the fat target and each meal's calorie share, then
 * staying close to the usual portions. `anchor` (>= 1) makes amounts stick harder to where they started.
 */
function tune(slots: Slot[], mealTargets: number[], goal: Goal, anchor = 1): void {
  const { kcal: kcalTarget, protein: proteinTarget, fat: fatTarget, floor } = goal
  const n = slots.length
  const wReg = (0.15 / (0.75 * 0.75)) * anchor
  const kc = slots.map((s) => s.food.per100g.kcal / 100)
  const pr = slots.map((s) => s.food.per100g.protein / 100)
  const ft = slots.map((s) => s.food.per100g.fat / 100)
  const cb = slots.map((s) => s.food.per100g.carbs / 100)
  const usual = slots.map((s) => s.food.portion.grams)
  const fatHigh = Math.max(0.4, (fatTarget * 9) / kcalTarget + 0.05)
  const mealK = mealTargets.map(() => 0)
  let K = 0
  let P = 0
  let F = 0
  let C = 0
  for (let i = 0; i < n; i++) {
    const s = slots[i]
    K += s.g * kc[i]
    P += s.g * pr[i]
    F += s.g * ft[i]
    C += s.g * cb[i]
    mealK[s.meal] += s.g * kc[i]
  }
  const regOf = (i: number, g: number) => {
    const d = (g - slots[i].g0) / usual[i]
    return wReg * d * d
  }
  const mealCost = (m: number, k: number) => {
    const d = (k - mealTargets[m]) / mealTargets[m]
    return W_MEAL * d * d
  }
  const globalCost = (k: number, p: number, f: number, ch: number) => {
    const dk = (k - kcalTarget) / kcalTarget
    const dp = (p - proteinTarget) / proteinTarget
    const df = (f - fatTarget) / fatTarget
    let c = W_KCAL * dk * dk + W_PROTEIN * dp * dp + W_FAT_TARGET * df * df
    // Falling under the safety floor costs far more than overshooting the target.
    // The fixed part makes even one kcal under the floor worse than any amount over it that is still on target.
    if (k < floor) c += 8 + 40 * W_KCAL * ((floor - k) / floor) * ((floor - k) / floor)
    const share = k > 0 ? (f * 9) / k : 0
    if (share > fatHigh) c += W_FAT * (share - fatHigh) * (share - fatHigh)
    if (goal.carbMax && ch > goal.carbMax) c += 2 + W_PROTEIN * ((ch - goal.carbMax) / goal.carbMax) ** 2
    else if (share < 0.18) c += W_FAT * (0.18 - share) * (0.18 - share)
    return c
  }
  /** Change in total cost if slot i moves by di (and slot j by dj; j < 0 for none). */
  const delta = (i: number, di: number, j: number, dj: number): number => {
    let k = K + di * kc[i]
    let p = P + di * pr[i]
    let f = F + di * ft[i]
    let ch = C + di * cb[i]
    let d = regOf(i, slots[i].g + di) - regOf(i, slots[i].g)
    const mi = slots[i].meal
    if (j < 0) {
      d += mealCost(mi, mealK[mi] + di * kc[i]) - mealCost(mi, mealK[mi])
    } else {
      k += dj * kc[j]
      p += dj * pr[j]
      f += dj * ft[j]
      ch += dj * cb[j]
      d += regOf(j, slots[j].g + dj) - regOf(j, slots[j].g)
      const mj = slots[j].meal
      if (mi === mj) {
        d += mealCost(mi, mealK[mi] + di * kc[i] + dj * kc[j]) - mealCost(mi, mealK[mi])
      } else {
        d += mealCost(mi, mealK[mi] + di * kc[i]) - mealCost(mi, mealK[mi])
        d += mealCost(mj, mealK[mj] + dj * kc[j]) - mealCost(mj, mealK[mj])
      }
    }
    return d + globalCost(k, p, f, ch) - globalCost(K, P, F, C)
  }
  const canMove = (i: number, d: number) => {
    const g = slots[i].g + d
    return g >= slots[i].min - 1e-9 && g <= slots[i].max + 1e-9
  }
  // An optional item is either left out or served in a worthwhile amount, never 5 g of walnuts.
  const up = (i: number) => (slots[i].optional && slots[i].g < slots[i].least ? slots[i].least - slots[i].g : slots[i].step)
  const down = (i: number) => (slots[i].optional && slots[i].g <= slots[i].least ? -slots[i].g : -slots[i].step)
  const moves = (i: number) => [up(i), down(i)].filter((d) => d !== 0)
  const apply = (i: number, d: number) => {
    slots[i].g += d
    K += d * kc[i]
    P += d * pr[i]
    F += d * ft[i]
    C += d * cb[i]
    mealK[slots[i].meal] += d * kc[i]
  }

  for (let iter = 0; iter < 800; iter++) {
    let best = -1e-9
    let bi = -1
    let bdi = 0
    let bj = -1
    let bdj = 0
    for (let i = 0; i < n; i++) {
      for (const di of moves(i)) {
        if (!canMove(i, di)) continue
        const d = delta(i, di, -1, 0)
        if (d < best) {
          best = d
          bi = i
          bdi = di
          bj = -1
        }
      }
    }
    if (bi < 0) {
      for (let i = 0; i < n; i++) {
        for (const di of moves(i)) {
          if (!canMove(i, di)) continue
          for (let j = i + 1; j < n; j++) {
            for (const dj of moves(j)) {
              if (!canMove(j, dj)) continue
              const d = delta(i, di, j, dj)
              if (d < best) {
                best = d
                bi = i
                bdi = di
                bj = j
                bdj = dj
              }
            }
          }
        }
      }
    }
    if (bi < 0) break
    apply(bi, bdi)
    if (bj >= 0) apply(bj, bdj)
  }
}

function totalsOf(slots: Slot[]): Nutrients {
  return slots.reduce((a, s) => addNutrients(a, nutrientsOf(s.food, s.g)), ZERO)
}

function deviationOf(t: Nutrients, kcalTarget: number, proteinTarget: number): { kcal: number; protein: number } {
  return { kcal: (t.kcal - kcalTarget) / kcalTarget, protein: (t.protein - proteinTarget) / proteinTarget }
}

function inTolerance(dev: { kcal: number; protein: number }): boolean {
  return Math.abs(dev.kcal) <= PLAN_TOLERANCE.kcal && Math.abs(dev.protein) <= PLAN_TOLERANCE.protein
}

/**
 * When tuning alone cannot reach the targets, exchange the one food whose replacement moves
 * protein furthest in the needed direction, or — if calories are the problem — loosen the limits.
 * Returns false when nothing more can be done.
 */
function repair(slots: Slot[], b: Build, dev: { kcal: number; protein: number }, round: number): boolean {
  if (Math.abs(dev.protein) > PLAN_TOLERANCE.protein * 0.9) {
    const dir = dev.protein < 0 ? 1 : -1
    let bestGain = 1e-6
    let bestSlot = -1
    let bestFood: Food | null = null
    // First try foods not yet on today's plan. Only when none helps (a short food list, e.g.
    // vegan with a soy allergy) may a food from another meal of the day be served a second time.
    for (const allowRepeat of [false, true]) {
      slots.forEach((s, i) => {
        if (s.role === 'oil') return
        const kcalHere = Math.max((s.g * s.food.per100g.kcal) / 100, 40)
        const pd = proteinDensity(s.food)
        for (const alt of b.byRole.get(s.role) ?? []) {
          if (b.used.has(alt.id) && (!allowRepeat || slots.some((o) => o.meal === s.meal && o.food.id === alt.id))) continue
          if (alt.tags.includes('supplement') && (dir < 0 || allowRepeat)) continue
          if (!allowRepeat && b.recent.get(alt.id) === 0) continue // eaten yesterday
          const gain = dir * (proteinDensity(alt) - pd) * kcalHere * Math.min(1, weightOf(alt, s.role, b) + 0.25)
          if (gain > bestGain) {
            bestGain = gain
            bestSlot = i
            bestFood = alt
          }
        }
      })
      if (bestSlot >= 0) break
    }
    if (bestSlot >= 0 && bestFood) {
      const old = slots[bestSlot]
      const food: Food = bestFood
      b.used.add(food.id)
      const l = limits(food, old.role, old.optional, b.kcalTarget)
      const sameKcal = (old.g * old.food.per100g.kcal) / Math.max(food.per100g.kcal, 1)
      let g = Math.min(l.max, Math.max(old.optional ? 0 : l.min, roundTo(sameKcal, l.step)))
      if (old.optional && g > 0 && g < l.least) g = l.least
      slots[bestSlot] = { ...old, food, ...l, g, g0: g }
      return true
    }
    if (dir > 0) {
      // Nothing leaner to swap in: add a protein-rich extra to the meal that has the least protein.
      const perMeal = b.mealTargets.map((_, m) => slots.filter((s) => s.meal === m).reduce((a, s) => a + (s.g * s.food.per100g.protein) / 100, 0))
      const meal = perMeal.indexOf(Math.min(...perMeal))
      const extras = (b.byRole.get('snack_protein') ?? []).filter((f) => !b.used.has(f.id)).sort((x, y) => proteinDensity(y) - proteinDensity(x) || (x.id < y.id ? -1 : 1))
      if (extras.length > 0) {
        b.used.add(extras[0].id)
        const s = makeSlot(extras[0], 'snack_protein', meal, true, b)
        s.g = s.g0 = Math.min(s.max, roundTo(extras[0].portion.grams, s.step))
        slots.push(s)
        return true
      }
    }
  }
  // Calories (or protein with no exchange left): give the search more room.
  if (round > 6) return false
  for (const s of slots) {
    s.max = roundTo(s.max * 1.3, s.step)
    if (dev.kcal > 0 || dev.protein > 0) s.min = s.optional ? 0 : Math.min(s.min, s.step)
  }
  return true
}

// ---- Assembling the result ----------------------------------------------------------------

function toItem(s: Slot): PlanItem {
  const item: PlanItem = {
    foodId: s.food.id,
    name: s.food.name,
    group: s.food.group,
    role: s.role,
    grams: Math.round(s.g * 10) / 10,
    portions: Math.round((s.g / s.food.portion.grams) * 10) / 10,
    portionLabel: s.food.portion.label,
    ...roundNutrients(nutrientsOf(s.food, s.g)),
  }
  if (s.history && s.history.length > 0) item.swappedFrom = s.history
  return item
}

interface PlanFrame {
  split: { slot: MealSlot }[]
  mealTargets: number[]
  kcalTarget: number
  proteinTarget: number
  target: DayPlan['target']
  diet: Profile['diet']
  avoid: string[]
  region: Region
  seed: number
  floorKcal: number
  style: Style | null
}

function assemble(slots: Slot[], frame: PlanFrame, extraWarnings: string[]): DayPlan {
  const kept = slots.filter((s) => s.g > 0)
  const meals: PlanMeal[] = frame.split.map((m, i) => {
    const mine = kept.filter((s) => s.meal === i)
    return {
      slot: m.slot,
      items: mine.map(toItem),
      totals: roundNutrients(totalsOf(mine)),
      targetKcal: Math.round(frame.mealTargets[i]),
    }
  })
  const raw = totalsOf(kept)
  const dev = deviationOf(raw, frame.kcalTarget, frame.proteinTarget)
  const ok = inTolerance(dev)
  const warnings = [...extraWarnings]
  if (!ok)
    warnings.push(
      'This plan could not be brought fully onto your targets with the foods allowed. Treat it as a starting point, or relax the avoid list.',
    )
  if (raw.kcal < frame.floorKcal)
    warnings.push('This plan is below the lowest calorie level the app recommends for you. Add a portion of a starch or fruit.')
  if (frame.diet === 'halal') warnings.push('Halal: the plan leaves out pork and alcohol. Buy meat and poultry from a halal butcher or with a halal label, and check the label of ready-made dishes.')
  if (Math.max(...frame.mealTargets) > 1200) warnings.push('These are large meals. If they are hard to finish, spread the day over five meals.')
  return {
    meals,
    totals: roundNutrients(raw),
    target: frame.target,
    deviation: { kcal: Math.round(dev.kcal * 1000) / 1000 + 0, protein: Math.round(dev.protein * 1000) / 1000 + 0 },
    withinTolerance: ok,
    diet: frame.diet,
    avoid: frame.avoid,
    region: frame.region,
    seed: frame.seed,
    floorKcal: frame.floorKcal,
    ...(frame.style ? { style: frame.style.id } : {}),
    warnings,
    disclaimer: DISCLAIMER,
  }
}

function indexByRole(pool: Food[]): Map<Role, Food[]> {
  const roles: Role[] = ['breakfast_starch', 'breakfast_protein', 'breakfast_fat', 'protein', 'starch', 'bread', 'vegetable', 'fruit', 'oil', 'dish', 'dairy', 'fat_side', 'snack_protein', 'snack_carb']
  const map = new Map<Role, Food[]>()
  for (const r of roles) map.set(r, pool.filter((f) => fitsRole(f, r)))
  return map
}

/** The roles a plan cannot be built without. */
const REQUIRED: Role[] = ['breakfast_starch', 'breakfast_protein', 'protein', 'starch', 'vegetable', 'fruit']
const REQUIRED_STYLE: Role[] = ['protein', 'vegetable', 'fat_side']

/** What the day is to be, beyond the profile: the way of eating, and when there are meals. */
interface Form { style: Style | null; split: { slot: MealSlot; share: number }[] }

function buildDay(profile: Profile, t: Pick<Targets, 'calories' | 'protein' | 'fat' | 'carbs' | 'floorKcal'>, foods: Food[], seed: number, region: Region, recent: Map<string, number>, form: Form = { style: null, split: SPLITS[profile.mealsPerDay] }): Result<DayPlan> {
  const { style, split } = form
  const pool = filterFoods(foods, profile.diet, profile.avoid)
    .filter((f) => !style || style.allow(f))
    .filter((f) => f.per100g.kcal > 0 && f.portion.grams > 0)
    .sort((a, b) => (a.id < b.id ? -1 : a.id > b.id ? 1 : 0))
  const byRole = indexByRole(pool)
  const missing = (style ? REQUIRED_STYLE : REQUIRED).filter((r) => (byRole.get(r) ?? []).length < 1)
  if (missing.length > 0)
    return {
      ok: false,
      errors: [
        {
          field: 'foods',
          message: `Not enough foods are left to build a plan (too few choices for: ${missing.join(', ').replace(/_/g, ' ')}). Shorten the avoid list or add foods.`,
        },
      ],
    }

  const mealTargets = split.map((m) => m.share * t.calories)
  const b: Build = {
    pool,
    byRole,
    rng: mulberry32(seedFrom(seed)),
    regionTag: REGION_TAG[region],
    otherRegionTag: region === 'tunisia' ? 'german' : region === 'germany' ? 'tunisian' : null,
    plantBased: profile.diet === 'vegan' || profile.diet === 'vegetarian',
    density: (t.protein * 4) / t.calories,
    used: new Set(),
    recent,
    kcalTarget: t.calories,
    proteinTarget: t.protein,
    fatTarget: t.fat,
    mealTargets,
    style,
  }
  const slots = chooseFoods(b, split)
  seedAmounts(slots, mealTargets)

  const goal: Goal = { kcal: t.calories, protein: t.protein, fat: t.fat, floor: t.floorKcal, ...(style?.carbMax ? { carbMax: style.carbMax } : {}) }
  for (let round = 0; round < 14; round++) {
    tune(slots, mealTargets, goal)
    const totals = totalsOf(slots)
    const dev = deviationOf(totals, t.calories, t.protein)
    if (inTolerance(dev) && totals.kcal >= t.floorKcal) break
    if (!repair(slots, b, dev, round)) break
  }

  const frame: PlanFrame = {
    split,
    mealTargets,
    kcalTarget: t.calories,
    proteinTarget: t.protein,
    target: { kcal: t.calories, protein: t.protein, carbs: t.carbs, fat: t.fat },
    diet: profile.diet,
    avoid: profile.avoid,
    region,
    seed,
    floorKcal: t.floorKcal,
    style,
  }
  return { ok: true, value: assemble(slots, frame, []) }
}

function cleanOptions(options?: PlanOptions): { seed: number; region: Region } {
  const seed = options && typeof options.seed === 'number' && Number.isFinite(options.seed) ? Math.floor(options.seed) : 1
  const region: Region = options?.region === 'tunisia' || options?.region === 'germany' ? options.region : 'any'
  return { seed, region }
}

/**
 * A one-day meal plan built from `foods` that lands within ±5 % of the calorie target and
 * ±10 % of the protein target from `targets(profile)`, spread over `profile.mealsPerDay`
 * meals, honouring `profile.diet` and `profile.avoid`. Portions are in grams, rounded to
 * practical amounts, with totals per meal and per day.
 *
 * Deterministic: the same profile, foods and `options.seed` always give the same plan.
 * `options.region` ('tunisia' | 'germany') favours foods tagged for that cuisine.
 * Returns an error result for an impossible profile or when too few foods remain.
 * `withinTolerance` is false (with a warning) in the rare case the targets cannot be met.
 */
export function mealPlan(profile: Profile, foods: Food[], options?: PlanOptions): Result<DayPlan> {
  const t = computeTargets(profile)
  if (!t.ok) return t
  const { seed, region } = cleanOptions(options)
  const recent = new Map<string, number>()
  for (const id of options?.recentlyUsed ?? []) recent.set(id, 0.3)
  return buildDay(checkedProfile(profile), t.value, foods, seed, region, recent)
}

/**
 * A day for given numbers, way of eating and meals: what the programme uses, where the numbers
 * change with the training of the day. Of `tries` plans the one with the highest `score` is taken
 * (the programme scores vitamins and minerals); plans on target come before plans that are not.
 */
export function planDay(profile: Profile, t: Pick<Targets, 'calories' | 'protein' | 'fat' | 'carbs' | 'floorKcal'>, foods: Food[], o: { style: Style; split: { slot: MealSlot; share: number }[]; seed: number; region: Region; recentlyUsed?: readonly string[]; tries?: number; score?: (p: DayPlan) => number }): Result<DayPlan> {
  const recent = new Map<string, number>((o.recentlyUsed ?? []).map((id) => [id, 0.3]))
  let best: DayPlan | null = null
  let top = -Infinity
  let failed: Result<DayPlan> | null = null
  for (let i = 0; i < (o.tries ?? 1); i++) {
    const r = buildDay(checkedProfile(profile), t, foods, o.seed * 31 + i, o.region, recent, { style: o.style, split: o.split })
    if (!r.ok) { failed = r; break }
    const carbs = o.style.carbMax && r.value.totals.carbs > o.style.carbMax * 1.1 ? 500 : 0
    const s = (r.value.withinTolerance ? 1000 : 0) - carbs + (o.score?.(r.value) ?? 0)
    if (s > top) { top = s; best = r.value }
  }
  return best ? { ok: true, value: best } : (failed ?? { ok: false, errors: [] })
}

/** The profile as the targets saw it (meals per day clamped, avoid list cleaned). */
function checkedProfile(profile: Profile): Profile {
  const meals = Math.min(5, Math.max(3, Math.round(Number(profile.mealsPerDay) || 3))) as 3 | 4 | 5
  const avoid = Array.isArray(profile.avoid) ? profile.avoid.filter((x): x is string => typeof x === 'string' && x.trim() !== '') : []
  return { ...profile, mealsPerDay: meals, avoid }
}

/**
 * Seven day plans with variety: a food eaten yesterday is very unlikely to come back today, and
 * foods already used this week are less likely than new ones. Each day meets the same targets
 * and rules as `mealPlan`. Deterministic for a given profile, foods and seed.
 */
export function weekPlan(profile: Profile, foods: Food[], options?: PlanOptions): Result<WeekPlan> {
  const t = computeTargets(profile)
  if (!t.ok) return t
  const { seed, region } = cleanOptions(options)
  const p = checkedProfile(profile)
  const days: DayPlan[] = []
  const timesUsed = new Map<string, number>()
  let yesterday = new Set<string>()
  for (let d = 0; d < 7; d++) {
    const recent = new Map<string, number>()
    for (const [id, n] of timesUsed) recent.set(id, yesterday.has(id) ? 0 : Math.pow(0.4, n))
    const day = buildDay(p, t.value, foods, seed * 7 + d, region, recent)
    if (!day.ok) return day
    days.push(day.value)
    yesterday = new Set()
    for (const meal of day.value.meals)
      for (const item of meal.items) {
        if (item.role === 'oil') continue
        yesterday.add(item.foodId)
        timesUsed.set(item.foodId, (timesUsed.get(item.foodId) ?? 0) + 1)
      }
  }
  const sum = days.reduce((a, d) => addNutrients(a, d.totals), ZERO)
  const averages = roundNutrients({ kcal: sum.kcal / 7, protein: sum.protein / 7, carbs: sum.carbs / 7, fat: sum.fat / 7, fibre: sum.fibre / 7 })
  const distinct = new Set(days.flatMap((d) => d.meals.flatMap((m) => m.items.map((i) => i.foodId))))
  const warnings = [...new Set(days.flatMap((d) => d.warnings))]
  return { ok: true, value: { days, averages, distinctFoods: distinct.size, warnings, disclaimer: DISCLAIMER } }
}

// ---- Swapping one item ----------------------------------------------------------------------

/**
 * Exchanges one item of a plan for a comparable food: same food group and the same job in the
 * meal, allowed by the plan's diet and avoid list, not already on the day's plan, in an amount
 * that keeps the item's calories about the same. The other amounts are then nudged so the day
 * stays within the plan's tolerances. Calling it again on the same place offers the next
 * alternative rather than swapping back.
 *
 * Returns a new plan. If the indexes are out of range, a food of the plan is missing from
 * `foods`, or nothing comparable exists, the original plan object is returned unchanged.
 */
export function swap(plan: DayPlan, mealIndex: number, itemIndex: number, foods: Food[]): DayPlan {
  const target = plan.meals[mealIndex]?.items[itemIndex]
  if (!target) return plan
  const byId = new Map(foods.map((f) => [f.id, f]))
  const slots: Slot[] = []
  let at = -1
  for (let m = 0; m < plan.meals.length; m++) {
    for (let i = 0; i < plan.meals[m].items.length; i++) {
      const item = plan.meals[m].items[i]
      const food = byId.get(item.foodId)
      if (!food) return plan
      const l = limits(food, item.role, false, plan.target.kcal)
      if (m === mealIndex && i === itemIndex) at = slots.length
      const slot: Slot = { food, role: item.role, meal: m, optional: false, g: item.grams, g0: item.grams, step: l.step, least: l.least, min: Math.min(l.min, item.grams), max: Math.max(l.max, item.grams) }
      if (item.swappedFrom) slot.history = item.swappedFrom
      slots.push(slot)
    }
  }
  const current = slots[at]
  const onPlan = new Set(slots.map((s) => s.food.id))
  const style = plan.style ? STYLE[plan.style] : null
  const allowed = filterFoods(foods, plan.diet, plan.avoid).filter((f) => (!style || style.allow(f)) && f.per100g.kcal > 0 && f.group === current.food.group && !onPlan.has(f.id))
  const sameJob = allowed.filter((f) => fitsRole(f, current.role))
  let candidates = sameJob.length > 0 ? sameJob : allowed.filter((f) => !f.tags.includes('alcohol'))
  const history = current.history ?? []
  const fresh = candidates.filter((f) => !history.includes(f.id))
  // Once every alternative has been shown, start over instead of getting stuck.
  const restarted = fresh.length === 0
  if (!restarted) candidates = fresh
  if (candidates.length === 0) return plan

  const itemKcal = (current.g * current.food.per100g.kcal) / 100
  const pd = proteinDensity(current.food)
  const scored = candidates
    .map((f) => {
      const grams = (itemKcal / f.per100g.kcal) * 100
      const size = grams / f.portion.grams
      // Comparable = similar energy density, similar protein share, and a sensible amount.
      const score = Math.abs(Math.log(f.per100g.kcal / current.food.per100g.kcal)) + 3 * Math.abs(proteinDensity(f) - pd) + (size < 0.4 || size > 3 ? 2 : 0)
      return { f, score }
    })
    .sort((a, b) => a.score - b.score || (a.f.id < b.f.id ? -1 : 1))

  const mealTargets = plan.meals.map((m) => m.targetKcal)
  const before = { kcal: Math.abs(plan.deviation.kcal), protein: Math.abs(plan.deviation.protein) }
  const split = plan.meals.map((m) => ({ slot: m.slot }))
  for (const { f } of scored) {
    const trial = slots.map((s) => ({ ...s }))
    const l = limits(f, current.role, false, plan.target.kcal)
    const g = Math.min(l.max, Math.max(l.step, roundTo((itemKcal / f.per100g.kcal) * 100, l.step)))
    // "Close in calories": within 30 % (or 50 kcal) of the item it replaces. The new item may
    // move one step while the day is re-tuned, but only if it stays that close.
    const close = (grams: number) => grams >= l.step && grams <= l.max && Math.abs((grams * f.per100g.kcal) / 100 - itemKcal) <= Math.max(50, 0.3 * itemKcal)
    if (!close(g)) continue
    const pinned = { step: l.step, least: l.least, min: close(g - l.step) ? g - l.step : g, max: close(g + l.step) ? g + l.step : g }
    trial[at] = { ...current, food: f, ...pinned, g, g0: g, history: restarted ? [current.food.id] : [...history, current.food.id] }
    const goal: Goal = { kcal: plan.target.kcal, protein: plan.target.protein, fat: plan.target.fat, floor: plan.floorKcal, ...(style?.carbMax ? { carbMax: style.carbMax } : {}) }
    let totals = totalsOf(trial)
    let dev = deviationOf(totals, plan.target.kcal, plan.target.protein)
    if (!inTolerance(dev) || totals.kcal < plan.floorKcal) {
      tune(trial, mealTargets, goal, 4)
      totals = totalsOf(trial)
      dev = deviationOf(totals, plan.target.kcal, plan.target.protein)
    }
    if (totals.kcal < plan.floorKcal && plan.totals.kcal >= plan.floorKcal) continue
    const acceptable = inTolerance(dev) || (!plan.withinTolerance && Math.abs(dev.kcal) <= before.kcal + 1e-9 && Math.abs(dev.protein) <= before.protein + 1e-9)
    if (!acceptable) continue
    const frame: PlanFrame = {
      split,
      mealTargets,
      kcalTarget: plan.target.kcal,
      proteinTarget: plan.target.protein,
      target: plan.target,
      diet: plan.diet,
      avoid: plan.avoid,
      region: plan.region,
      seed: plan.seed,
      floorKcal: plan.floorKcal,
      style,
    }
    return assemble(trial, frame, [])
  }
  return plan
}
