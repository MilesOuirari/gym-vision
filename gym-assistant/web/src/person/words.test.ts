/** Everything the coach says exists in all four languages. */
import { describe, expect, it } from 'vitest'
import type { Lang } from '../contracts/catalogue'
import { ar } from './words/ar'
import { de } from './words/de'
import { en, type PKey } from './words/en'
import { fr } from './words/fr'

const TABLES: Record<Lang, Record<string, string>> = { en, de, fr, ar }
const LANGS = Object.keys(TABLES) as Lang[]
const KEYS = Object.keys(en) as PKey[]
const holes = (s: string): string[] => [...s.matchAll(/\{(\w+)\}/g)].map((m) => m[1]).sort()

describe.each(LANGS)('the coach in %s', (lang) => {
  const t = TABLES[lang]
  it('has exactly the English keys', () => {
    expect(Object.keys(t).sort()).toEqual([...KEYS].sort())
  })
  it('has no empty or untrimmed text', () => {
    expect(KEYS.filter((k) => !t[k] || t[k] !== t[k].trim())).toEqual([])
  })
  it('has the same placeholders in every text', () => {
    expect(KEYS.filter((k) => holes(t[k] ?? '').join() !== holes(en[k]).join())).toEqual([])
  })
  it('keeps button labels short enough to fit', () => {
    const long = KEYS.filter((k) => en[k].length < 16 && (t[k]?.length ?? 0) > Math.max(en[k].length * 1.7, en[k].length + 10))
    expect(long.map((k) => `${k}: ${t[k]}`)).toEqual([])
  })
})
