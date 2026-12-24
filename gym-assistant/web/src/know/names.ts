/**
 * Which movement or machine is meant by a name: "chins", "Liegestütze", "leg press". Compares the
 * words of what was said with every name the app has, in four languages; rare words count more.
 */
import { EQUIPMENT } from '../app/catalogue'
import type { Lang } from '../contracts/catalogue'
import { MOVES } from '../moves/list'
import { moveName } from '../moves/words'
import { plain } from '../person/tell'
import { kindOf } from './graph'

const LANGS: readonly Lang[] = ['en', 'de', 'fr', 'ar']

/** What people say and no list has. English unless marked by its script. */
const ALSO: Readonly<Record<string, readonly string[]>> = {
  push_up: ['press up', 'pompes', 'ضغط'], pull_up: ['klimmzuge', 'pullup', 'chins up overhand', 'tractions', 'عقلة', 'عقله'], chin_up: ['chins', 'chinup', 'underhand pull up', 'supinated pull up'],
  dip: ['متوازي', 'غطس', 'dips', 'parallel bar dip', 'barrenstutz'], squat: ['air squat', 'bodyweight squat', 'kniebeugen', 'سكوات', 'قرفصاء'], reverse_lunge: ['lunge', 'ausfallschritt', 'fente', 'طعن', 'اندفاع'],
  bulgarian_split_squat: ['قرفصاء بلغاري', 'سكوات بلغاري', 'rear foot elevated split squat', 'bulgarian squat', 'bulgarians'], plank: ['planche', 'unterarmstutz', 'planche abdominale', 'gainage', 'بلانك'], side_plank: ['seitstutz'],
  nordic_curl: ['nordic hamstring curl', 'nordics'], glute_bridge: ['hip bridge', 'bridge'], jump_rope: ['skipping rope', 'springseil', 'corde a sauter', 'نط الحبل', 'skipping', 'rope jumping', 'seilspringen'], jumping_jack: ['جمبينج جاك', 'الجمبينج جاك', 'جامبينغ جاك', 'star jump', 'hampelmann'],
  step_up: ['step ups'], ring_dip: ['ringdips'], handstand: ['handstand hold'], full_planche: ['planche'], wall_sit: ['wall squat hold'], calf_raise: ['heel raise', 'calves raise'], inverted_row: ['aussie row', 'aussie pull up', 'australian pull up', 'rowing australien', 'australian row', 'traction australienne', 'australische klimmzuge', 'bodyweight row'],
  dragon_flag: ['drapeau du dragon'], muscle_up: ['مسل اب', 'ماسل اب'], power_rack: ['قفص', 'قفص القوة'], pistol_squat: ['قرفصاء رجل واحدة', 'سكوات رجل واحدة', 'single leg squat', 'one legged squat', 'pistols'], hanging_leg_raise: ['leg raise', 'beinheben', 'releves de jambes'], run: ['running', 'jogging', 'jog', 'joggen'], walk: ['walking'], burpee: ['burpees'],
  dumbbell_deadlift: ['deadlift', 'romanian deadlift', 'rdl', 'kreuzheben', 'souleve de terre'], dumbbell_overhead_press: ['ضغط عسكري', 'ضغط فوق الرأس', 'overhead press', 'shoulder press', 'military press'], dumbbell_row: ['kurzhantelrudern', 'one arm row', 'bent over row'], bicycle_crunch: ['crunch', 'sit up'],
  leg_press_45: ['leg press', 'beinpresse', 'presse a cuisses', 'ضغط الأرجل', 'مكبس الأرجل'], olympic_flat_bench: ['bench press', 'flat bench press', 'barbell bench press', 'bankdrucken', 'developpe couche'], lat_pulldown: ['pulldown', 'lat pull down', 'latzug'], seated_cable_row: ['cable row', 'seated row'],
  seated_leg_curl: ['leg curl', 'hamstring curl'], pec_deck_machine: ['butterfly', 'chest fly', 'pec fly'], rowing_machine: ['rower', 'rowing', 'ergometer'], treadmill: ['laufband'], elliptical: ['cross trainer', 'crosstrainer'], biceps_curl_machine: ['biceps curl machine'],
  dumbbell: ['biceps curl', 'bicep curl', 'dumbbell curl', 'hammer curl'], kettlebell: ['kettlebell swing', 'goblet squat'], olympic_barbell: ['barbell', 'barbell squat', 'back squat'], hip_thrust_machine: ['hip thrust'],
}

const one = (w: string): string => (/^[a-z]{4,}s$/.test(w) && !/(?:ss|us|is|biceps|triceps)$/.test(w) ? w.slice(0, -1) : /^[a-z]{5,}(?:en|er)$/.test(w) ? w.slice(0, -1) : w).replace(/^ال(?=..)/, '')
const SPLIT = /\b(chin|pull|push|press|sit|muscle|step) ?ups?\b/g
const SKIP = new Set(['the', 'a', 'an', 'of', 'on', 'with', 'for', 'and', 'or', 'der', 'die', 'das', 'mit', 'und', 'am', 'im', 'an', 'de', 'la', 'le', 'les', 'des', 'du', 'a', 'au', 'aux', 'sur', 'en', 'et', 'l', 'machine', 'exercise', 'في', 'علي', 'مع', 'من', 'جهاز', 'تمرين'])
export const wordsOf = (s: string): string[] => plain(s).replace(/gluten\S*/g, ' ').replace(SPLIT, '$1 up').split(/[^\p{L}\p{N}]+/u).filter((w) => w && !SKIP.has(w)).map(one)

interface Name { id: string; words: string[]; /** 1 for the thing's own name, less for what is merely done with it. */ worth: number }
const NAMES: Name[] = []
const name = (id: string, text: string | undefined, worth: number): void => { if (!text) return; const words = wordsOf(text); if (words.length) NAMES.push({ id, words, worth }) }
for (const m of MOVES) { for (const l of LANGS) name(m.id, moveName(m.id, l), 1); name(m.id, m.id.replaceAll('_', ' '), 1) }
for (const e of EQUIPMENT) {
  const id = kindOf(e.id) === 'machine' ? e.id : `machine:${e.id}`
  for (const l of LANGS) name(id, e.name[l], 1)
  name(id, e.id.replaceAll('_', ' '), 1)
  for (const a of e.aliases) name(id, a, 0.95)
  for (const a of e.mainExercises) name(id, a, 0.8)
}
for (const [id, list] of Object.entries(ALSO)) for (const a of list) name(id, a, 1.05)

const seen = new Map<string, Set<string>>()
for (const n of NAMES) for (const w of n.words) { const s = seen.get(w); if (s) s.add(n.id); else seen.set(w, new Set([n.id])) }
const total = new Set(NAMES.map((n) => n.id)).size
const rare = (w: string): number => Math.log(1 + total / (1 + (seen.get(w)?.size ?? 0)))
const withWord = new Map<string, Name[]>()
for (const n of NAMES) for (const w of new Set(n.words)) { const l = withWord.get(w); if (l) l.push(n); else withWord.set(w, [n]) }

/** Letters by twos, for words that are spelled or heard a little differently. */
const pairs = (w: string): Set<string> => { const p = new Set<string>(); const s = ` ${w} `; for (let i = 0; i < s.length - 1; i++) p.add(s.slice(i, i + 2)); return p }
const VOCAB = [...seen.keys()].map((w) => ({ w, p: pairs(w) }))
function nearest(w: string): string | null {
  if (seen.has(w)) return w
  if (w.length < 5) return null
  const p = pairs(w)
  let best: string | null = null
  let top = 0.62
  for (const v of VOCAB) {
    let same = 0
    for (const x of p) if (v.p.has(x)) same++
    const s = (2 * same) / (p.size + v.p.size)
    if (s > top) { top = s; best = v.w }
  }
  return best
}

/** The name of a thing as the grammar writes it: its id in words. */
export const wordName = (id: string): string => id.replace(/^machine:/, '').replaceAll('_', ' ')

export interface Hit { id: string; score: number }
/** The best matches for a name, 1 = exactly this. With `inside`, `text` is a whole sentence that may contain a name. */
export function findNames(text: string, inside = false): Hit[] {
  const said = wordsOf(text).map((w) => nearest(w) ?? (inside ? '' : w)).filter(Boolean)
  if (!said.length) return []
  const have = new Set(said)
  const weight = [...have].reduce((s, w) => s + rare(w), 0)
  const best = new Map<string, number>()
  for (const n of new Set(said.flatMap((w) => withWord.get(w) ?? []))) {
    let hit = 0
    let all = 0
    for (const w of new Set(n.words)) { const r = rare(w); all += r; if (have.has(w)) hit += r }
    const covered = hit / all
    const used = hit / weight
    const score = (inside ? (covered < 1 ? covered * 0.6 : 1) + Math.min(0.3, hit / 30) : (2 * covered * used) / (covered + used)) * n.worth
    if (score > (best.get(n.id) ?? 0)) best.set(n.id, score)
  }
  return [...best].map(([id, score]) => ({ id, score })).sort((a, b) => b.score - a.score || (kindOf(a.id) === 'machine' ? 1 : 0) - (kindOf(b.id) === 'machine' ? 1 : 0))
}

const taken = new Set(Object.entries(ALSO).flatMap(([id, l]) => l.filter((x) => x !== wordName(id))))
const BY_WORD = new Map([...MOVES.map((m) => m.id), ...EQUIPMENT.map((e) => (kindOf(e.id) === 'machine' ? e.id : `machine:${e.id}`))].reverse().filter((id) => !taken.has(wordName(id))).map((id) => [wordName(id), id]))

/** The one that is meant, or null when nothing is close enough. */
export function resolve(text: string, atLeast = 0.55): string | null {
  if (kindOf(text)) return text
  const exact = BY_WORD.get(plain(text))
  if (exact) return exact
  const top = findNames(text)[0]
  return top && top.score >= atLeast ? top.id : null
}

/** Every plain English name, for a grammar that lets nothing else through. */
export const ENGLISH: readonly string[] = [...new Set([
  ...MOVES.flatMap((m) => [moveName(m.id, 'en'), m.id.replaceAll('_', ' ')]), ...EQUIPMENT.flatMap((e) => [e.name.en, e.id.replaceAll('_', ' '), ...e.aliases]), ...Object.values(ALSO).flat(),
].map((s) => plain(s).replace(/[^a-z0-9 ]/g, ' ').replace(/\s+/g, ' ').trim()).filter((s) => s.length > 1 && s.length < 40))].filter((s) => resolve(s)).sort()

/** What is surely named in a sentence, at most five things. "Pistol squat" is not also a squat, unless that is said as well. */
export function namedIn(text: string): string[] {
  const said = wordsOf(text).map((w) => nearest(w) ?? '')
  const times = (w: string): number => said.filter((x) => x === w).length
  const hits = findNames(text, true).filter((h) => h.score >= 0.9).slice(0, 8).map((h) => {
    const whole = NAMES.filter((n) => n.id === h.id && n.words.every((w) => said.includes(w))).sort((a, b) => b.words.length - a.words.length)[0]
    return { id: h.id, words: [...new Set(whole?.words ?? [])] }
  })
  const ids = hits.filter((h) => !h.words.length || !hits.some((o) => o.words.length > h.words.length && h.words.every((w) => o.words.includes(w) && times(w) < 2))).slice(0, 5).map((h) => h.id)
  // In French "la planche" is the plank; the skill is said with its English name or "planche tendue".
  return /(?:^| )(?:une|la|en|de) planche(?! (?:tendue|complete|lean))/.test(plain(text)) ? ids.filter((x) => x !== 'full_planche') : ids
}
