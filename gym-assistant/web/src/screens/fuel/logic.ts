import type { Food } from '../../contracts/nutrition'
import type { Lang } from './strings'

/** Lower-case, strip accents and Arabic diacritics, so "Hähnchen" matches "hahnchen". */
export function normalize(s: string): string {
  return s
    .replace(/œ/g, 'oe')
    .normalize('NFD')
    .replace(/[\u0300-\u036f\u064b-\u065f\u0670]/g, '')
    .replace(/ß/g, 'ss')
    .toLowerCase()
    .trim()
}

/** The food's name in the language, English when that language has none. */
export function foodName(food: Pick<Food, 'name'>, lang: Lang): string {
  return (lang === 'en' ? food.name.en : food.name[lang]) || food.name.en
}

/** Name for a plan item or anything with the same `name` shape. */
export function searchFoods(foods: Food[], query: string, lang: Lang, group?: string | null, limit = 60): Food[] {
  const q = normalize(query)
  const words = q.split(/\s+/).filter(Boolean)
  const scored: { f: Food; s: number }[] = []
  for (const f of foods) {
    if (group && f.group !== group) continue
    const own = normalize(foodName(f, lang))
    const en = normalize(f.name.en)
    let s = 0
    if (words.length > 0) {
      const hit = (hay: string) => words.every((w) => hay.includes(w))
      if (!hit(own) && !hit(en)) continue
      const first = words[0]
      s = own.startsWith(first) ? 0 : own.split(/[\s,]+/).some((p) => p.startsWith(first)) ? 1 : hit(own) ? 2 : en.startsWith(first) ? 3 : 4
    }
    scored.push({ f, s })
  }
  scored.sort((a, b) => a.s - b.s || foodName(a.f, lang).localeCompare(foodName(b.f, lang), lang))
  return scored.slice(0, limit).map((x) => x.f)
}

/** Position 0..1 of a BMI value on the 15 to 40 scale. */
export const BMI_SCALE = { min: 15, max: 40 }
export function bmiPosition(bmi: number): number {
  return Math.min(1, Math.max(0, (bmi - BMI_SCALE.min) / (BMI_SCALE.max - BMI_SCALE.min)))
}
export function bmiMark(v: number): number {
  return bmiPosition(v) * 100
}

/** Share of a target already reached, held to 0..1; a missing target counts as 0. */
export function ratio(value: number, target: number): number {
  if (!Number.isFinite(value) || !Number.isFinite(target) || target <= 0) return 0
  return Math.min(1, Math.max(0, value / target))
}

/** 1,280 with Western digits and a comma, whatever the phone locale. */
export function int(n: number): string {
  return Math.round(Number.isFinite(n) ? n : 0).toLocaleString('en-US')
}

/** One decimal only when needed: 1.5, 2. */
export function dec(n: number): string {
  return (Math.round(n * 10) / 10).toString()
}

export function dateKey(d: Date): string {
  const p = (n: number) => String(n).padStart(2, '0')
  return `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())}`
}

export type Slot = 'breakfast' | 'lunch' | 'dinner' | 'snack'
/** The meal a food is most likely being added to at this hour. */
export function slotForHour(h: number): Slot {
  if (h < 10) return 'breakfast'
  if (h < 15) return 'lunch'
  if (h < 17) return 'snack'
  if (h < 22) return 'dinner'
  return 'snack'
}

/** Grams change per step on the amount slider. */
export function gramStep(food: Pick<Food, 'portion'>): number {
  return food.portion.grams >= 200 ? 10 : 5
}

/** Largest amount offered for a food: 4 usual portions, at least 300 g, in whole steps. */
export function gramMax(food: Pick<Food, 'portion'>): number {
  const step = gramStep(food)
  return Math.ceil(Math.max(300, food.portion.grams * 4) / step) * step
}

export function weekdayName(offsetDays: number, lang: Lang, base = new Date()): string {
  const d = new Date(base.getFullYear(), base.getMonth(), base.getDate() + offsetDays)
  try {
    return new Intl.DateTimeFormat(lang === 'ar' ? 'ar-u-nu-latn' : lang, { weekday: 'long' }).format(d)
  } catch {
    return d.toDateString().slice(0, 3)
  }
}
