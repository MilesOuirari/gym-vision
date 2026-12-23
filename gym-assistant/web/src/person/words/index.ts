import { useMemo } from 'react'
import type { Lang } from '../../contracts/catalogue'
import { useI18n } from '../../i18n'
import { arabicCount } from '../../i18n/arabicCount'
import { machineName } from '../../train/words'
import type { Line } from '../../train/engine'
import { ar } from './ar'
import { de } from './de'
import { en, type PKey, type PWords } from './en'
import { fr } from './fr'

export type { PKey } from './en'
const TABLES: Record<Lang, Partial<PWords>> = { en, de, fr, ar }
export type P = (key: PKey, vars?: Record<string, string | number>) => string

export const personWords = (lang: Lang): P => (key, vars = {}) => {
  const text = (TABLES[lang][key] ?? en[key]).replace(/\{(\w+)\}/g, (m, name: string) => (name in vars ? String(vars[name]) : m))
  return lang === 'ar' ? arabicCount(text) : text
}

export function usePersonWords(): P {
  const { lang } = useI18n()
  return useMemo(() => personWords(lang), [lang])
}

/** "4 minutes", "one minute", "30 seconds", as it is said. */
export function spokenTime(secs: number, lang: Lang): string {
  const p = personWords(lang)
  if (secs < 60) return p('t_sec', { n: secs })
  if (secs % 60 >= 30 && secs < 150) return p('t_sec', { n: secs })
  const min = Math.round(secs / 60)
  return min === 1 ? p('t_min1') : p('t_min', { n: min })
}

/** A line of the cardio coach; null if it is one of the training coach's own (numbers, "well done"). */
export function cardioSentence(line: Line, lang: Lang): string | null {
  if (!line.key.startsWith('c_')) return null
  const vars: Record<string, string | number> = {}
  for (const [k, v] of Object.entries(line.vars ?? {})) vars[k] = typeof v === 'string' && v[0] === '~' ? spokenTime(Number(v.slice(1)), lang) : typeof v === 'string' && v[0] === '@' ? machineName(v.slice(1), lang) : v
  const own = `${line.key}_move`
  return personWords(lang)((line.vars?.machine && own in en ? own : line.key) as PKey, vars)
}
