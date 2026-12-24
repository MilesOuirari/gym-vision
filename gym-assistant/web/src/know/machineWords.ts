/** Everything written about a machine, in the person's language, and how the coach says it: three steps, two cues, one mistake. */
import type { Lang } from '../contracts/catalogue'
import { equipmentById } from '../app/catalogue'
import ar from './machines/ar.json'
import de from './machines/de.json'
import fr from './machines/fr.json'

export interface MachineText { setup: string[]; cues: string[]; mistakes: string[]; /** How well the camera can watch it. */ camera: string; looks: string; exercises: string[] }
const SAID: Record<Exclude<Lang, 'en'>, Record<string, MachineText>> = { de, fr, ar }
const AVOID: Record<Lang, string> = { en: 'Avoid', de: 'Vermeide', fr: 'À éviter\u00a0', ar: 'تجنّب' }

export function machineText(id: string, lang: Lang): MachineText | null {
  const e = equipmentById(id)
  if (!e) return null
  const own = lang === 'en' ? undefined : SAID[lang][id]
  if (!own) return { setup: e.setup, cues: e.formCues, mistakes: e.commonMistakes, camera: e.cameraNote, looks: e.looksLike, exercises: e.mainExercises }
  return { ...own, mistakes: own.mistakes.map((x) => x.charAt(0).toUpperCase() + x.slice(1)) }
}

export function machineHow(id: string, name: string, lang: Lang): string {
  const e = equipmentById(id)
  const x = lang === 'en' ? e && { setup: e.setup, cues: e.formCues, mistakes: e.commonMistakes } : SAID[lang][id]
  if (!x) return `${name}.`
  const lines = [...x.setup.slice(0, 3), ...x.cues.slice(0, 2)].map((y) => y.replace(/\.$/, ''))
  return `${name}. ${lines.join('. ')}. ${AVOID[lang]}: ${x.mistakes[0].replace(/\.$/, '').replace(/^./, (c) => (lang === 'de' ? c : c.toLowerCase()))}.`
}
