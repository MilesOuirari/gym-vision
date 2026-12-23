/** Every movement can be shown and read aloud in all four languages. */
import { describe, expect, it } from 'vitest'
import type { Lang } from '../contracts/catalogue'
import { MOVES } from './list'
import { moveName, moveText, type MoveText } from './words'
import { ar } from './words/ar'
import { de } from './words/de'
import { en } from './words/en'
import { fr } from './words/fr'

const TABLES: Record<Lang, Record<string, MoveText>> = { en, de, fr, ar }
const LANGS = Object.keys(TABLES) as Lang[]
const TEXTS = ['setup', 'form', 'avoid'] as const
const FIELDS = ['name', ...TEXTS] as const
const each = (lang: Lang, wrong: (t: MoveText, id: string) => unknown): string[] =>
  Object.entries(TABLES[lang]).filter(([id, t]) => wrong(t, id)).map(([id]) => id)

describe.each(LANGS)('the movements in %s', (lang) => {
  it('are exactly those of the list, with every field', () => {
    expect(Object.keys(TABLES[lang]).sort()).toEqual(MOVES.map((m) => m.id).sort())
    expect(each(lang, (t) => FIELDS.some((f) => !t[f] || t[f] !== t[f].trim()))).toEqual([])
  })
  it('are short enough to listen to', () => {
    expect(each(lang, (t) => TEXTS.some((f) => t[f].length > 190))).toEqual([])
    expect(each(lang, (t) => t.name.length > 34)).toEqual([])
  })
  it('have names of their own', () => {
    const names = Object.values(TABLES[lang]).map((t) => t.name.toLowerCase())
    expect(names.filter((n, i) => names.indexOf(n) !== i)).toEqual([])
  })
  it('can be read aloud: sentences without symbols, brackets, digits or shouting', () => {
    expect(each(lang, (t) => FIELDS.some((f) => /[^\p{L}\p{M}\s.,،’-]/u.test(t[f])))).toEqual([])
    expect(each(lang, (t) => TEXTS.some((f) => !t[f].endsWith('.')))).toEqual([])
  })
})

describe('translations', () => {
  it.each(['de', 'fr', 'ar'] as const)('%s has no English left in it', (lang) => {
    expect(each(lang, (t, id) => TEXTS.some((f) => t[f] === TABLES.en[id][f]))).toEqual([])
    expect(each(lang, (t) => TEXTS.some((f) => /\b(the|your|and|with|don’t|keep|hands?|feet|knees?)\b/i.test(t[f].replace(/Hand/g, ''))))).toEqual([])
  })
  it('Arabic is in Arabic letters, apart from the letter L', () => {
    expect(each('ar', (t) => FIELDS.some((f) => /[a-z]/i.test(t[f].replace(/\bL\b/g, ''))))).toEqual([])
  })
})

describe('looking a movement up', () => {
  it('gives the language asked for, and English for one it does not know', () => {
    expect(moveName('push_up', 'de')).toBe('Liegestütz')
    expect(moveText('push_up', 'fr')).toEqual(fr.push_up)
    expect(moveName('push_up', 'es' as Lang)).toBe('Push-up')
  })
  it('does not invent a movement', () => { expect(() => moveText('nothing', 'en')).toThrow() })
})
