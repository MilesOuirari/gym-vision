/** Reading a SetRecord the way the report and replay screens need it. */
import type { Grade, SetRecord } from '../contracts/bridge'
import type { Lang } from '../contracts/catalogue'
import { bridge } from '../native/bridge'
import { gradeRank, worst } from '../ui/grade'
import { inLanguage } from './coachWords'
import { history, type StoredSet } from './history'

/** A set by id, in the interface's language; "last" is the newest one kept, or the coach's last set (a sample in a browser). */
export function resolveSet(id: string, list: readonly StoredSet[] = history.get(), lang: Lang = 'en'): StoredSet | null {
  const found = id !== 'last' ? list.find((s) => s.id === id) : list[0]
  if (found) return { ...found, record: inLanguage(found.record, lang) }
  const r = id === 'last' ? bridge.lastSet() : null
  return r ? { id: 'last', record: inLanguage(r, lang) } : null
}

/** The grade of each rep: the worst any check gave it. */
export function repGrades(r: SetRecord): Grade[] {
  return r.reps.map((_, i) => worst(r.checks.map((c) => c.grades[i] ?? null)))
}

export function bestRep(r: SetRecord): { number: number; score: number } | null {
  if (!r.reps.length) return null
  const b = r.reps.reduce((a, x) => (x.score > a.score ? x : a))
  return { number: b.number, score: b.score }
}

/** The first check measured in degrees, with its average, as the third fact. */
export function angleFact(r: SetRecord): { title: string; average: string } | null {
  for (const c of r.checks) {
    const nums = c.values.map((v) => (v.endsWith('°') ? Number.parseFloat(v) : Number.NaN)).filter(Number.isFinite)
    if (nums.length) return { title: c.title, average: `${Math.round(nums.reduce((a, b) => a + b, 0) / nums.length)}°` }
  }
  return null
}

export interface Step { title: string; detail: string; grade: Grade; checkId?: string; rep?: number }

/**
 * Next steps as the coach wrote them ("Advice. Now 78°, 80°; aim for 90°."), split into a
 * headline and a detail line, each paired with the check it is about so it can be replayed.
 */
export function nextSteps(r: SetRecord): Step[] {
  const off = r.checks.filter((c) => c.grade !== 'on_target').sort((a, b) => gradeRank(b.grade) - gradeRank(a.grade))
  return r.nextSteps.map((text, i) => {
    const check = off.find((c) => c.values.some((v) => v.length > 1 && text.includes(v))) ?? off[i]
    const cut = text.search(/\. /)
    const title = cut > 0 ? text.slice(0, cut) : text.replace(/\.$/, '')
    const detail = cut > 0 ? text.slice(cut + 1).trim().replace(/\.$/, '') : ''
    let rep: number | undefined
    if (check) {
      let w = -1
      check.grades.forEach((g, k) => { if (g && gradeRank(g) > w) { w = gradeRank(g); rep = k + 1 } })
    }
    return { title, detail, grade: check?.grade ?? 'borderline', checkId: check?.id, rep }
  })
}

/** "Knee width: knees stay over the feet" → the praise, capitalised. */
export function praise(line: string): string {
  const i = line.indexOf(': ')
  const s = i > 0 ? line.slice(i + 2) : line
  return s.charAt(0).toUpperCase() + s.slice(1)
}

const WORDS: Record<string, Partial<Record<Lang, string>>> = {
  down: { de: 'ab', fr: 'descente', ar: 'نزول' },
  up: { de: 'auf', fr: 'montée', ar: 'صعود' },
  strike: { de: 'Schlag', fr: 'frappe', ar: 'ضربة' },
  back: { de: 'zurück', fr: 'retour', ar: 'رجوع' },
  jump: { de: 'Sprung', fr: 'saut', ar: 'قفزة' },
  rep: { de: 'Wdh.', fr: 'rép.', ar: 'تكرار' },
  punch: { de: 'Schlag', fr: 'coup', ar: 'لكمة' },
}
/** The coach's short words (down, up, strike…) in the interface language. NEEDS NATIVE REVIEW. */
export const word = (w: string, lang: Lang): string => (lang === 'en' ? w : WORDS[w]?.[lang] ?? w)
