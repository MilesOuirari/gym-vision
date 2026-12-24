import type { Lang } from '../../contracts/catalogue'
import { arabicCount } from '../../i18n/arabicCount'
import { ar } from './ar'
import { de } from './de'
import { en, type DKey, type DWords } from './en'
import { fr } from './fr'

export type { DKey } from './en'
export const TABLES: Record<Lang, DWords> = { en, de, fr, ar }
export type D = (key: DKey, vars?: Record<string, string | number>) => string
export const dietWords = (lang: Lang): D => (key, vars = {}) => {
  const text = (TABLES[lang][key] ?? en[key]).replace(/\{(\w+)\}/g, (m, name: string) => (name in vars ? String(vars[name]) : m))
  return lang === 'ar' ? arabicCount(text) : text
}
