/** What the person chose in Settings, remembered on the phone. */
import { useEffect, useState } from 'react'
import type { Lang } from '../contracts/catalogue'
import { persisted, useStore } from './store'

export type MotionPref = 'system' | 'reduced' | 'full'
export type Units = 'kg' | 'lb'

export interface Settings {
  lang: Lang
  motion: MotionPref
  units: Units
}

const LANGS: readonly Lang[] = ['en', 'de', 'fr', 'ar']

function guessLang(): Lang {
  const nav = typeof navigator !== 'undefined' ? navigator.language.slice(0, 2).toLowerCase() : 'en'
  return (LANGS as readonly string[]).includes(nav) ? (nav as Lang) : 'en'
}

export const settings = persisted<Settings>('gym.settings.v1', { lang: guessLang(), motion: 'system', units: 'kg' }, (v) => {
  const o = (v ?? {}) as Partial<Settings>
  return {
    lang: LANGS.includes(o.lang as Lang) ? (o.lang as Lang) : guessLang(),
    motion: o.motion === 'reduced' || o.motion === 'full' ? o.motion : 'system',
    units: o.units === 'lb' ? 'lb' : 'kg',
  }
})

export const useSettings = (): Settings => useStore(settings)
export const setSetting = <K extends keyof Settings>(key: K, value: Settings[K]): void =>
  settings.set((s) => ({ ...s, [key]: value }))

function useSystemReduced(): boolean {
  const q = '(prefers-reduced-motion: reduce)'
  const [r, setR] = useState(() => typeof matchMedia === 'function' && matchMedia(q).matches)
  useEffect(() => {
    if (typeof matchMedia !== 'function') return
    const m = matchMedia(q)
    const on = (): void => setR(m.matches)
    m.addEventListener('change', on)
    return () => m.removeEventListener('change', on)
  }, [])
  return r
}

/** True when motion should be reduced: chosen in Settings, or asked for by the phone. */
export function useReducedMotion(): boolean {
  const { motion } = useSettings()
  const system = useSystemReduced()
  return motion === 'reduced' || (motion === 'system' && system)
}

/** Weight in the chosen unit, rounded the way plates come. */
export function formatLoad(kg: number, units: Units, unitLabel: string): string {
  if (units === 'lb') return `${Math.round((kg * 2.20462) / 5) * 5} ${unitLabel}`
  return `${Number.isInteger(kg) ? kg : kg.toFixed(1)} ${unitLabel}`
}
