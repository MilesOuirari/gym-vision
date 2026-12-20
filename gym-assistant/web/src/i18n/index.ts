/**
 * Interface language. English is the source; German, French and Arabic fall back to it key by
 * key. Arabic switches the whole layout to right-to-left (see useDocumentLanguage).
 */
import { useCallback, useEffect } from 'react'
import { useSettings } from '../app/settings'
import type { Lang, Localized } from '../contracts/catalogue'
import { ar } from './ar'
import { de } from './de'
import { en, type MessageKey, type Messages } from './en'
import { fr } from './fr'

export type { MessageKey } from './en'
export { muscleList, muscleName } from './muscles'

const TABLES: Record<Lang, Partial<Messages>> = { en, de, fr, ar }

export const LANGUAGES: ReadonlyArray<{ id: Lang; name: string }> = [
  { id: 'en', name: 'English' },
  { id: 'de', name: 'Deutsch' },
  { id: 'fr', name: 'Français' },
  { id: 'ar', name: 'العربية' },
]

export type Vars = Record<string, string | number>
export type T = (key: MessageKey, vars?: Vars) => string

export function translate(lang: Lang, key: MessageKey, vars?: Vars): string {
  const raw = TABLES[lang][key] ?? en[key]
  if (!vars) return raw
  return raw.replace(/\{(\w+)\}/g, (m, name: string) => (name in vars ? String(vars[name]) : m))
}

export const isRtl = (lang: Lang): boolean => lang === 'ar'

/** Text of a Localized value in the language, English when that language is missing. */
export function loc(value: Localized | undefined, lang: Lang): string {
  if (!value) return ''
  return (lang !== 'en' ? value[lang] : undefined) ?? value.en
}

export interface I18n {
  lang: Lang
  rtl: boolean
  t: T
  loc: (value: Localized | undefined) => string
}

export function useI18n(): I18n {
  const { lang } = useSettings()
  const t = useCallback<T>((key, vars) => translate(lang, key, vars), [lang])
  const l = useCallback((v: Localized | undefined) => loc(v, lang), [lang])
  return { lang, rtl: isRtl(lang), t, loc: l }
}

/** Keeps <html lang dir> in step with the chosen language. */
export function useDocumentLanguage(): void {
  const { lang } = useSettings()
  useEffect(() => {
    document.documentElement.lang = lang
    document.documentElement.dir = isRtl(lang) ? 'rtl' : 'ltr'
  }, [lang])
}
