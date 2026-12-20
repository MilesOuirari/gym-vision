import { describe, expect, it } from 'vitest'
import type { Food, Profile } from '../contracts/nutrition'
import { DIET_EXCLUDES, FOODS, allowedByDiet, filterFoods, fitsRole, mealPlan } from './index'
import { BASE } from './testing'
import type { Role } from './types'

const DIETS: Profile['diet'][] = ['none', 'vegetarian', 'vegan', 'halal', 'pescatarian']
const GROUPS = ['protein', 'legume', 'dairy', 'grain', 'vegetable', 'fruit', 'fat', 'condiment', 'dish', 'snack', 'drink']
const TAGS = [
  'meat', 'pork', 'fish', 'shellfish', 'dairy', 'egg', 'gluten', 'nuts', 'peanut', 'soy', 'sesame', 'honey', 'alcohol',
  'tunisian', 'german',
  'breakfast', 'starch', 'main', 'soup', 'snack', 'sweet', 'salty', 'oil', 'spread', 'seeds', 'dried', 'coldcut',
  'supplement', 'substitute', 'fried', 'wholegrain', 'garnish', 'countable',
]

/**
 * Foods whose energy does NOT follow 4·protein + 4·carbs + 9·fat + 2·fibre within 15 %,
 * each for a stated reason. Nothing else may be listed here.
 */
const ENERGY_EXCEPTIONS: Record<string, string> = {
  beer: 'most of its energy is alcohol (7 kcal/g), which the Food type has no field for',
  wine_red: 'most of its energy is alcohol (7 kcal/g), which the Food type has no field for',
}

const byId = new Map(FOODS.map((f) => [f.id, f]))

describe('food table', () => {
  it('has about 180-250 foods', () => {
    expect(FOODS.length).toBeGreaterThanOrEqual(180)
    expect(FOODS.length).toBeLessThanOrEqual(250)
  })

  it('has unique, tidy ids', () => {
    expect(new Set(FOODS.map((f) => f.id)).size).toBe(FOODS.length)
    for (const f of FOODS) expect(f.id).toMatch(/^[a-z][a-z0-9_]*$/)
  })

  it('matches the Food schema on every row', () => {
    for (const f of FOODS) {
      const tag = f.id
      expect(Object.keys(f).filter((k) => !['id', 'name', 'group', 'tags', 'per100g', 'portion', 'source', 'estimate'].includes(k)), tag).toEqual([])
      expect(typeof f.name.en, tag).toBe('string')
      expect(f.name.en.trim().length, tag).toBeGreaterThan(2)
      for (const [lang, text] of Object.entries(f.name)) {
        expect(['en', 'de', 'fr', 'ar'], tag).toContain(lang)
        expect(typeof text === 'string' && text.trim().length > 1, tag).toBe(true)
      }
      if (f.name.ar) expect(f.name.ar, tag).toMatch(/[\u0600-\u06FF]/)
      expect(GROUPS, tag).toContain(f.group)
      expect(Array.isArray(f.tags), tag).toBe(true)
      for (const t of f.tags) expect(TAGS, `${tag}: tag ${t}`).toContain(t)
      expect(new Set(f.tags).size, tag).toBe(f.tags.length)
      for (const key of ['kcal', 'protein', 'carbs', 'fat', 'fibre'] as const) {
        const v = f.per100g[key]
        expect(typeof v === 'number' && Number.isFinite(v) && v >= 0, `${tag}.${key}`).toBe(true)
      }
      expect(typeof f.portion.label === 'string' && f.portion.label.length > 2, tag).toBe(true)
      expect(Number.isFinite(f.portion.grams), tag).toBe(true)
      expect(typeof f.source === 'string' && f.source.length > 15, tag).toBe(true)
      if (f.estimate !== undefined) expect(f.estimate, tag).toBe(true)
    }
  })

  it('names where every number comes from, and only open sources', () => {
    for (const f of FOODS) {
      expect(f.source, f.id).toMatch(/^(USDA FoodData Central, SR Legacy, FDC ID \d+: |ANSES-Ciqual 2020 \(open licence\), code \d+: |Open Food Facts \(ODbL\), product \d+: |estimate from recipe: )/)
      expect(f.source, f.id).not.toMatch(/myfitnesspal|yazio|lifesum|cronometer|fddb|fatsecret/i)
      // Recipe estimates are flagged, and nothing else is.
      expect(f.estimate === true, f.id).toBe(f.source.startsWith('estimate from recipe: '))
    }
  })

  it('has energy within 15 % of 4·protein + 4·carbs + 9·fat (+ 2·fibre), apart from the listed exceptions', () => {
    for (const id of Object.keys(ENERGY_EXCEPTIONS)) expect(byId.has(id), id).toBe(true)
    for (const f of FOODS) {
      const n = f.per100g
      const expected = 4 * n.protein + 4 * n.carbs + 9 * n.fat + 2 * (n.fibre ?? 0)
      // Very light foods (cucumber, tea) are allowed 8 kcal of slack: their values are rounded.
      const within = Math.abs(expected - n.kcal) <= Math.max(0.15 * n.kcal, 8)
      if (f.id in ENERGY_EXCEPTIONS) {
        expect(within, `${f.id} is listed as an exception but fits the rule`).toBe(false)
        expect(f.tags, f.id).toContain('alcohol')
      } else expect(within, `${f.id}: ${n.kcal} kcal listed, ${Math.round(expected)} from macronutrients`).toBe(true)
    }
  })

  it('has plausible values', () => {
    for (const f of FOODS) {
      const n = f.per100g
      expect(n.kcal, f.id).toBeLessThanOrEqual(902) // pure fat
      expect(n.protein + n.carbs + n.fat + (n.fibre ?? 0), f.id).toBeLessThanOrEqual(101)
      expect(f.portion.grams, f.id).toBeGreaterThanOrEqual(5)
      expect(f.portion.grams, f.id).toBeLessThanOrEqual(400)
      // A usual portion is a sensible amount of energy.
      expect((f.portion.grams * n.kcal) / 100, f.id).toBeLessThanOrEqual(800)
      if (f.group === 'fat' && f.tags.includes('oil')) expect(n.fat, f.id).toBeGreaterThan(99)
      if (f.group === 'vegetable') expect(n.kcal, f.id).toBeLessThan(110)
      if (f.group === 'fruit' && !f.tags.includes('dried')) expect(n.kcal, f.id).toBeLessThan(100)
      if (f.group === 'protein') expect(n.protein, f.id).toBeGreaterThanOrEqual(10)
    }
  })

  it('pins a few well-known values', () => {
    expect(byId.get('chicken_breast')?.per100g).toEqual({ kcal: 165, protein: 31, carbs: 0, fat: 3.6, fibre: 0 })
    expect(byId.get('olive_oil')?.per100g.kcal).toBe(884)
    expect(byId.get('rice_white')?.per100g.kcal).toBe(130)
    expect(byId.get('quark_lowfat')?.per100g.protein).toBe(12)
    expect(byId.get('dates')?.tags).toContain('tunisian')
  })

  it('tags what the diet filters rely on', () => {
    for (const f of FOODS) {
      if (f.tags.includes('pork')) expect(f.tags, f.id).toContain('meat')
      if (f.tags.includes('shellfish')) expect(f.tags, f.id).toContain('fish')
      expect(f.tags.includes('meat') && f.tags.includes('fish'), f.id).toBe(false)
    }
    for (const id of ['pork_tenderloin', 'pork_schnitzel', 'bratwurst', 'frankfurter', 'ham_cooked', 'salami', 'bacon', 'erbseneintopf']) expect(byId.get(id)?.tags, id).toContain('pork')
    for (const id of ['beer', 'wine_red']) expect(byId.get(id)?.tags, id).toContain('alcohol')
    for (const id of ['chicken_breast', 'merguez', 'couscous_lamb', 'ojja_merguez', 'mloukhia', 'doner_kebab', 'lasagne']) expect(byId.get(id)?.tags, id).toContain('meat')
    for (const id of ['salmon', 'sardines_grilled', 'dorade', 'shrimp', 'couscous_fish', 'fish_sticks']) expect(byId.get(id)?.tags, id).toContain('fish')
    for (const id of ['milk_whole', 'quark_lowfat', 'butter', 'kaesespaetzle', 'pizza_cheese', 'protein_powder_whey']) expect(byId.get(id)?.tags, id).toContain('dairy')
    for (const id of ['egg_boiled', 'brik_egg', 'chakchouka', 'spaetzle', 'mayonnaise']) expect(byId.get(id)?.tags, id).toContain('egg')
    for (const id of ['baguette', 'vollkornbrot', 'pasta', 'couscous_grain', 'seitan', 'beer', 'makroudh']) expect(byId.get(id)?.tags, id).toContain('gluten')
    for (const id of ['almonds', 'walnuts', 'hazelnuts', 'baklava']) expect(byId.get(id)?.tags, id).toContain('nuts')
  })

  it('names give no hint of a mis-tagged food', () => {
    // A second, independent check of the tags: look for telling words in the English names.
    const flesh = /\b(chicken|beef|lamb|pork|ham|bacon|salami|bratwurst|frankfurter|turkey|merguez|veal|kebab|hamburger|bolognese|carne)\b/i
    const sea = /\b(tuna|salmon|cod|sardines?|mackerel|trout|herring|shrimp|prawns|squid|octopus|fish|bream|bass)\b/i
    const milky = /\b(milk|cheese|yogurt|butter|cream|quark|skyr|kefir|whey|mozzarella|feta|gouda|camembert|ricotta)\b/i
    for (const f of FOODS) {
      const name = f.name.en
      const standIn = f.tags.includes('substitute') || /peanut butter|almond drink|plant-based/i.test(name)
      if (flesh.test(name) && !standIn) expect(f.tags.includes('meat'), `${f.id} should be tagged meat`).toBe(true)
      if (sea.test(name) && !standIn) expect(f.tags.includes('fish'), `${f.id} should be tagged fish`).toBe(true)
      if (milky.test(name) && !standIn) expect(f.tags.includes('dairy'), `${f.id} should be tagged dairy`).toBe(true)
      if (/\beggs?\b|omelette|mayonnaise/i.test(name) && !/eggplant/i.test(name)) expect(f.tags.includes('egg'), `${f.id} should be tagged egg`).toBe(true)
      if (/\b(beer|wine)\b/i.test(name)) expect(f.tags.includes('alcohol'), `${f.id} should be tagged alcohol`).toBe(true)
      if (/honey/i.test(name)) expect(f.tags.includes('honey'), `${f.id} should be tagged honey`).toBe(true)
    }
  })

  it('covers both cuisines and all four languages', () => {
    expect(FOODS.filter((f) => f.tags.includes('tunisian')).length).toBeGreaterThanOrEqual(40)
    expect(FOODS.filter((f) => f.tags.includes('german')).length).toBeGreaterThanOrEqual(40)
    for (const id of ['couscous_lamb', 'couscous_vegetables', 'brik_egg', 'lablabi', 'ojja_merguez', 'chakchouka', 'mloukhia', 'harissa', 'tabouna', 'baguette', 'makroudh', 'dates', 'olive_oil', 'merguez', 'sardines_grilled', 'dorade', 'salade_mechouia', 'kafteji'])
      expect(byId.get(id)?.tags, id).toContain('tunisian')
    for (const id of ['vollkornbrot', 'broetchen', 'quark_lowfat', 'muesli', 'potatoes_boiled', 'sauerkraut', 'linseneintopf', 'pork_schnitzel', 'bratwurst', 'spaetzle'])
      expect(byId.get(id)?.tags, id).toContain('german')
    expect(byId.has('chicken_breast')).toBe(true) // Hähnchenbrust
    expect(byId.get('chicken_breast')?.name.de).toMatch(/Hähnchenbrust/)
    expect(FOODS.filter((f) => f.name.de).length).toBeGreaterThan(200)
    expect(FOODS.filter((f) => f.name.fr).length).toBeGreaterThan(200)
    expect(FOODS.filter((f) => f.name.ar).length).toBeGreaterThan(150)
  })
})

describe('diet filters', () => {
  it('remove exactly the foods with a banned tag', () => {
    for (const diet of DIETS)
      for (const f of FOODS) expect(allowedByDiet(f, diet), `${diet}: ${f.id}`).toBe(!f.tags.some((t) => DIET_EXCLUDES[diet].includes(t)))
  })

  it('halal leaves out pork and alcohol and keeps other meat', () => {
    const ids = new Set(filterFoods(FOODS, 'halal').map((f) => f.id))
    for (const id of ['bratwurst', 'ham_cooked', 'pork_schnitzel', 'salami', 'erbseneintopf', 'beer', 'wine_red']) expect(ids.has(id), id).toBe(false)
    for (const id of ['chicken_breast', 'lamb_leg', 'merguez', 'couscous_lamb']) expect(ids.has(id), id).toBe(true)
  })

  it('vegetarian, vegan and pescatarian draw the right lines', () => {
    const veg = new Set(filterFoods(FOODS, 'vegetarian').map((f) => f.id))
    const vegan = new Set(filterFoods(FOODS, 'vegan').map((f) => f.id))
    const pesc = new Set(filterFoods(FOODS, 'pescatarian').map((f) => f.id))
    expect(veg.has('egg_boiled') && veg.has('quark_lowfat') && veg.has('chakchouka')).toBe(true)
    expect(veg.has('salmon') || veg.has('chicken_breast') || veg.has('couscous_fish')).toBe(false)
    expect(vegan.has('tofu_firm') && vegan.has('lentils') && vegan.has('lablabi') && vegan.has('linseneintopf')).toBe(true)
    expect(vegan.has('egg_boiled') || vegan.has('milk_whole') || vegan.has('honey') || vegan.has('makroudh') || vegan.has('spaetzle')).toBe(false)
    expect(pesc.has('salmon') && pesc.has('shrimp') && pesc.has('egg_boiled')).toBe(true)
    expect(pesc.has('chicken_breast') || pesc.has('bratwurst')).toBe(false)
  })

  it('leave enough foods for every part of a plan, under every diet', () => {
    const need: [Role, number][] = [
      ['breakfast_starch', 8],
      ['breakfast_protein', 4],
      ['breakfast_fat', 5],
      ['protein', 8],
      ['starch', 15],
      ['vegetable', 20],
      ['fruit', 15],
      ['oil', 3],
      ['dish', 3],
      ['dairy', 2],
      ['snack_protein', 8],
    ]
    for (const diet of DIETS) {
      const pool = filterFoods(FOODS, diet)
      for (const [role, min] of need) {
        const n = pool.filter((f: Food) => fitsRole(f, role)).length
        expect(n, `${diet}: ${role}`).toBeGreaterThanOrEqual(min)
      }
      // … and for each cuisine there is something regional in the main roles.
      for (const cuisine of ['tunisian', 'german'])
        for (const role of ['protein', 'starch', 'vegetable', 'dish'] as Role[])
          expect(pool.filter((f) => f.tags.includes(cuisine) && fitsRole(f, role)).length, `${diet}: ${cuisine} ${role}`).toBeGreaterThanOrEqual(1)
    }
  })

  it('every diet can actually be planned', () => {
    for (const diet of DIETS) {
      const r = mealPlan({ ...BASE, diet }, FOODS)
      expect(r.ok && r.value.withinTolerance, diet).toBe(true)
    }
  })
})
