/** How to set up and use a machine, as the coach says it: three steps, two cues, one mistake. */
import type { Lang } from '../contracts/catalogue'
import { equipmentById } from '../app/catalogue'
import ar from './machines/ar.json'
import de from './machines/de.json'
import fr from './machines/fr.json'

const SAID: Record<Exclude<Lang, 'en'>, Record<string, string[]>> = { de, fr, ar }
const AVOID: Record<Lang, string> = { en: 'Avoid', de: 'Vermeide', fr: 'À éviter\u00a0', ar: 'تجنّب' }

/** The English sentences the others were translated from, in the same order. */
export function machineLines(id: string): string[] {
  const e = equipmentById(id)
  return e ? [...e.setup.slice(0, 3), ...e.formCues.slice(0, 2), ...e.commonMistakes.slice(0, 1)] : []
}

export function machineHow(id: string, name: string, lang: Lang): string {
  const lines = (lang === 'en' ? machineLines(id) : SAID[lang][id] ?? []).map((x) => x.replace(/\.$/, ''))
  const mistake = lines.pop()
  return mistake ? `${name}. ${lines.join('. ')}. ${AVOID[lang]}: ${mistake.replace(/^./, (c) => (lang === 'de' ? c : c.toLowerCase()))}.` : `${name}.`
}
