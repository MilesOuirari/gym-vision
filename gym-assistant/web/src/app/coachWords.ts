/**
 * The camera coach's sentences in the interface's language. The coach writes a set down in English;
 * the words are the ones it speaks itself (app/src/main/resources/coach_words.txt), so a set reads
 * the same live and in the report, and an old set follows a change of language.
 */
import table from '../../../app/src/main/resources/coach_words.txt?raw'
import type { SetRecord } from '../contracts/bridge'
import type { Lang } from '../contracts/catalogue'

const COLUMN: Record<Lang, number> = { en: 0, de: 1, fr: 2, ar: 3 }

const words = new Map(table.split('\n').filter((l) => l.trim() && !l.startsWith('#')).map((l) => {
  const cells = l.split('|').map((c) => c.trim())
  return [cells[0], cells] as const
}))

export const coachSays = (text: string, lang: Lang): string => words.get(text)?.[COLUMN[lang]] ?? text

type Phrases = {
  now: (values: string, aim: string) => string
  more: string; less: string; yes: string; no: string
  best: (a: string, as: string, b: string, bs: string) => string
  slower: (p: string, n: string) => string
  tired: (word: string, p: string) => string
  on: (what: string) => string
  near: (where: string) => string
  fix: (where: string) => string
  every: string; reps: (list: string) => string
}
const PHRASES: Record<Exclude<Lang, 'en'>, Phrases> = {
  de: {
    now: (v, a) => `Jetzt ${v}; Ziel: ${a}.`, more: 'oder mehr', less: 'oder weniger', yes: 'ja', no: 'nein',
    best: (a, as, b, bs) => `Beste Wdh.: ${a} (${as}). Schwächste: ${b} (${bs}).`,
    slower: (p, n) => `Nach oben brauchtest du in Wdh.\u00a0${n} um ${p}\u00a0% länger als in Wdh.\u00a01: ein Zeichen von Ermüdung.`,
    tired: (_w, p) => `In der zweiten Hälfte des Satzes brauchtest du ${p}\u00a0% länger: ein Zeichen von Ermüdung.`,
    on: (w) => `im Ziel, ${w}`, near: (w) => `knapp daneben: ${w}`, fix: (w) => `zu verbessern: ${w}`, every: 'jede Wdh.', reps: (l) => `Wdh. ${l}`,
  },
  fr: {
    now: (v, a) => `Actuellement ${v} ; visez ${a}.`, more: 'ou plus', less: 'ou moins', yes: 'oui', no: 'non',
    best: (a, as, b, bs) => `Meilleure répétition : ${a} (${as}). La plus faible : ${b} (${bs}).`,
    slower: (p, n) => `La montée a duré ${p}\u00a0% de plus à la répétition ${n} qu’à la première : un signe de fatigue.`,
    tired: (_w, p) => `Le geste a pris ${p}\u00a0% de temps en plus dans la seconde moitié de la série : un signe de fatigue.`,
    on: (w) => `dans la cible, ${w}`, near: (w) => `limite : ${w}`, fix: (w) => `à corriger : ${w}`, every: 'chaque répétition', reps: (l) => `rép. ${l}`,
  },
  ar: {
    now: (v, a) => `الآن ${v}؛ الهدف ${a}.`, more: 'أو أكثر', less: 'أو أقل', yes: 'نعم', no: 'لا',
    best: (a, as, b, bs) => `أفضل تكرار: ${a} (${as}). الأضعف: ${b} (${bs}).`,
    slower: (p, n) => `استغرق الصعود في التكرار ${n} وقتًا أطول بنسبة ${p}% من التكرار 1: علامة على التعب.`,
    tired: (_w, p) => `استغرقت الحركة وقتًا أطول بنسبة ${p}% في النصف الثاني من المجموعة: علامة على التعب.`,
    on: (w) => `ضمن الهدف، ${w}`, near: (w) => `قريب من الهدف: ${w}`, fix: (w) => `للتصحيح: ${w}`, every: 'كل تكرار', reps: (l) => `التكرار ${l}`,
  },
}

/** A set with everything the coach wrote about it in [lang]. The numbers stay as they are. */
export function inLanguage(r: SetRecord, lang: Lang): SetRecord {
  if (lang === 'en') return r
  const p = PHRASES[lang]
  // "Wdh." ends no sentence: a fixed space keeps the report from cutting the line there.
  const say = (s: string): string => coachSays(s, lang).replace(/Wdh\. /g, 'Wdh.\u00a0')
  const aim = (s: string): string => s.replace(/ or more$/, ` ${p.more}`).replace(/ or less$/, ` ${p.less}`)
  const where = (s: string): string => (s === 'every rep' ? p.every : p.reps(s.replace(/^reps? /, '')))

  const step = (s: string): string => {
    const m = /^(.*?)\. Now (.+); aim for (.+)\.$/.exec(s)
    return m ? `${say(m[1])}. ${p.now(m[2], aim(m[3]))}` : `${say(s.replace(/\.$/, ''))}.`
  }
  const note = (s: string): string => {
    const best = /^Best rep: (\d+) \((\d+)\)\. Weakest: (\d+) \((\d+)\)\.$/.exec(s)
    if (best) return p.best(best[1], best[2], best[3], best[4])
    const up = /^The way up took (\d+)% longer by rep (\d+)/.exec(s)
    if (up) return p.slower(up[1], up[2])
    const fast = /^The (\w+) took (\d+)% longer in the second half/.exec(s)
    return fast ? p.tired(fast[1], fast[2]) : say(s)
  }
  const conclusion = (s: string): string => {
    const m = /^(on target, |borderline in |fix in )(.+)$/.exec(s)
    if (!m) return s
    return m[1].startsWith('on') ? p.on(say(m[2])) : (m[1].startsWith('fix') ? p.fix : p.near)(where(m[2]))
  }
  const works = (s: string): string => {
    const i = s.indexOf(': ')
    return i > 0 ? `${say(s.slice(0, i))}: ${say(s.slice(i + 2))}` : say(s)
  }
  return {
    ...r,
    exerciseTitle: say(r.exerciseTitle),
    verdict: say(r.verdict),
    works: r.works.map(works),
    nextSteps: r.nextSteps.map(step),
    notes: r.notes.map(note),
    checks: r.checks.map((c) => ({
      ...c, title: say(c.title), aim: c.aim && aim(c.aim), conclusion: conclusion(c.conclusion),
      values: c.values.map((v) => (v === 'yes' ? p.yes : v === 'no' ? p.no : v)),
    })),
    reps: r.reps.map((x) => ({ ...x, faults: x.faults.map((f) => ({ ...f, message: say(f.message) })) })),
  }
}
