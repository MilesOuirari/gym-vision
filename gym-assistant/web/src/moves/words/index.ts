/** Names and instructions of the movements, in the person's language, otherwise in English. */
import type { Lang } from '../../contracts/catalogue'
import { ar } from './ar'
import { de } from './de'
import { en, type MoveId, type MoveText, type MoveWords } from './en'
import { fr } from './fr'

export type { MoveId, MoveText, MoveWords }

const TABLES: Record<Lang, MoveWords> = { en, de, fr, ar }

export function moveText(id: string, lang: Lang): MoveText {
  const table = Object.hasOwn(TABLES, lang) ? TABLES[lang] : en
  if (!Object.hasOwn(en, id)) throw new Error(`no words for movement ${id}`)
  return table[id as MoveId] ?? en[id as MoveId]
}
export const moveName = (id: string, lang: Lang): string => moveText(id, lang).name
