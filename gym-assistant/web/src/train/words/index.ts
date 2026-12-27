/** The coach's sentences, ready to show or to say. */
import { arabicCount } from '../../i18n/arabicCount'
import { equipmentById } from '../../app/catalogue'
import type { Units } from '../../app/settings'
import type { Lang } from '../../contracts/catalogue'
import { loc, muscleList } from '../../i18n'
import type { Action } from '../actions'
import type { Line } from '../engine'
import { hasMove } from '../../moves/list'
import { moveName, moveText } from '../../moves/words'
import { PIN_KG } from '../finding'
import { isLift } from '../machines'
import { thing } from '../things'
import { ar } from './ar'
import { de } from './de'
import { en, type WordKey, type Words } from './en'
import { fr } from './fr'
import { liftText } from './lifts'

const inArabic = (lang: Lang, text: string): string => (lang === 'ar' ? arabicCount(text) : text)
const TABLES: Record<Lang, Words> = { en, de, fr, ar }
export const KG_PER_LB = 0.45359237

export type W = (key: WordKey, vars?: Record<string, string | number>) => string

export const wordsIn = (lang: Lang): W => (key, vars = {}) =>
  inArabic(lang, TABLES[lang][key].replace(/\{(\w+)\}/g, (m, name: string) => (name in vars ? String(vars[name]) : m)))

/** How a weight is counted: some stacks only have numbers. */
export type LoadUnit = Units | 'pins'

/** A weight in the person's unit as the number on the machine: kilograms with halves, pounds in fives. */
export const loadNumber = (kg: number, units: LoadUnit): string =>
  units === 'pins' ? String(Math.round(kg / PIN_KG)) : units === 'lb' ? String(Math.round(kg / KG_PER_LB / 5) * 5) : String(Math.round(kg * 10) / 10)

/** The same as it is written in the language: 17,5 in German and French. */
export const loadText = (kg: number, units: LoadUnit, lang: Lang): string => {
  const n = loadNumber(kg, units)
  return lang === 'de' || lang === 'fr' ? n.replace('.', ',') : n
}

/** "35 kilos": a voice reads the word better than the sign. */
const spokenLoad = (kg: number, lang: Lang, units: LoadUnit): string =>
  wordsIn(lang)(units === 'pins' ? 'pins_n' : units === 'lb' ? 'pounds' : 'kilos', { n: loadText(kg, units, lang) })

/** The name of a machine or a movement. */
export const machineName = (id: string, lang: Lang): string => (hasMove(id) ? moveName(id, lang) : isLift(id) ? liftText(id, lang).name : loc(equipmentById(id)?.name, lang))
/** How to get ready for something with a weight, and how to move. */
export const howTo = (id: string, what: 'setup' | 'form', lang: Lang): string => (isLift(id) ? liftText(id, lang)[what] : wordsIn(lang)(`${what}_${id}` as WordKey))
/** Without what stands in brackets, which nobody says. */
const spokenName = (id: string, lang: Lang): string => machineName(id, lang).replace(/\s*\([^)]*\)/g, '').trim()

/**
 * The sentence for a line of the engine. Values that begin with a sign stand for something that
 * has a name in each language: @machine, *muscles of a machine, #part of the body.
 */
export function sentence(line: Line, lang: Lang, units: Units): string {
  const w = wordsIn(lang)
  const how = /^(setup|form)_(.+)$/.exec(line.key)
  if (how && hasMove(how[2])) return moveText(how[2], lang)[how[1] as 'setup' | 'form']
  if (how && isLift(how[2])) return howTo(how[2], how[1] as 'setup' | 'form', lang)
  const own = `${line.key}_move`
  const key = (line.move && own in en ? own : line.key) as WordKey
  const vars: Record<string, string | number> = {}
  for (const [name, value] of Object.entries(line.vars ?? {})) {
    if (name === 'load' && typeof value === 'number') vars[name] = spokenLoad(value, lang, line.pins ? 'pins' : units)
    else if (typeof value === 'string' && value[0] === '@') vars[name] = spokenName(value.slice(1), lang)
    else if (typeof value === 'string' && value[0] === '*') vars[name] = muscleList([...thing(value.slice(1)).main], lang)
    else if (typeof value === 'string' && value[0] === '#') vars[name] = w(`part_${value.slice(1)}` as WordKey)
    else vars[name] = value
  }
  return w(key, vars)
}

/** An action in words, for "Did you mean: …?". */
export function meaning(a: Action, lang: Lang, units: LoadUnit): string {
  const w = wordsIn(lang)
  switch (a.do) {
    case 'weight': return w('means_weight', { n: spokenLoad(a.n, lang, units) })
    case 'weightBy': return w('means_weightBy', { n: `${a.n < 0 ? '−' : '+'}${spokenLoad(Math.abs(a.n), lang, units)}` })
    case 'pain': return w('means_pain', { part: w(`part_${a.part}`) })
    case 'swap': return w(a.why === 'taken' ? 'means_taken' : 'means_swap')
    case 'none': return ''
    default: return w(`means_${a.do}`, 'n' in a ? { n: a.n } : {})
  }
}
