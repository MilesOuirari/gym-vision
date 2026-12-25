/**
 * Everything the app knows that belongs to a question: the note the coach has in its hand while it
 * talks. More than the one answer from the graph: foods with their values, exercises, supplements,
 * the general notes, and who is asking and what is planned.
 */
import type { Lang } from '../contracts/catalogue'
import { FOODS, nutrientsOf } from '../nutrition'
import { hasMove } from '../moves/list'
import { moveText } from '../moves/words'
import { foodsIn } from '../person/orders'
import { log } from '../person/log'
import { person } from '../person/person'
import { plain } from '../person/tell'
import { todayNow } from '../person/use'
import { load } from '../screens/fuel/store'
import { equipmentOf } from '../train/machines'
import { machineName } from '../train/words'
import type { Answer } from './answer'
import { commonFor } from './common'
import { machineHow } from './machineWords'
import { mine } from './mine'
import { namedIn } from './names'
import { type Query, type Topic, TOPICS } from './query'
import { aboutSubstance, substanceName, substancesIn } from './substances'
import { topicText } from './topicWords'

/** Words that say nothing about what a note is about. */
const EMPTY = new Set(('the and for you your with that this are from more about what when how much many should can does have not but than per day '
  + 'der die das und ist ein eine einen mit von für fur auf dem den nicht wie was wann soll kann ich mir mein dein oder bei zum zur viel mehr tag man '
  + 'les des une est pour dans avec que qui sur pas vous plus par jour comment combien dois faire mon mes son '
  + 'في من على الى عن ما هل كم كيف هذا هذه او مع كل يوم').split(' '))
const stem = (w: string): string => (/\p{Script=Arabic}/u.test(w) ? w.replace(/^(?:وال|بال|لل|ال)(?=..)/u, '').slice(0, 5) : w.length > 5 ? w.slice(0, 6) : w.replace(/(?:es|en|s|n|e)$/, ''))
const stems = (s: string): string[] => plain(s).split(/[^\p{L}]+/u).filter((w) => w.length > 2 && !EMPTY.has(w)).map(stem)

const index = new Map<Lang, { of: Map<Topic, Set<string>>; rare: (w: string) => number }>()
function notesIn(lang: Lang) {
  const had = index.get(lang)
  if (had) return had
  const of = new Map(TOPICS.map((t) => [t, new Set([...stems(topicText(t, lang)), ...stems(t.replaceAll('_', ' '))])]))
  const rare = (w: string): number => { const n = [...of.values()].filter((x) => x.has(w)).length; return n ? Math.log((of.size + 1) / n) : 0 }
  const made = { of, rare }
  index.set(lang, made)
  return made
}
/** The general note that shares the most telling words with the question; null if none really does. */
export function topicFor(text: string, lang: Lang): Topic | null {
  const { of, rare } = notesIn(lang)
  const said = [...new Set(stems(text))]
  const best = [...of].map(([t, ws]) => { const hit = said.filter((w) => ws.has(w)); return [t, hit.length, hit.reduce((a, w) => a + rare(w), 0)] as const }).sort((a, b) => b[2] - a[2])[0]
  // One word in common is a coincidence.
  return best && best[1] >= 2 && best[2] >= 3.4 ? best[0] : null
}

const bare = (id: string): string => id.replace(/^machine:/, '')
const num = (n: number): string => String(n < 10 ? Math.round(n * 10) / 10 : Math.round(n))
/** Foods that are named, with what is in them: for the amount that was said, or a usual portion. */
export function foodNotes(text: string, lang: Lang): string[] {
  return foodsIn(text).slice(0, 3).flatMap(({ id, grams }) => {
    const f = FOODS.find((x) => x.id === id)
    if (!f) return []
    const n = nutrientsOf(f, grams)
    const amount = /\d|[٠-٩]/.test(text) ? `the amount that was asked about, ${num(grams)} g in all` : `a usual portion, ${num(grams)} g`
    return [`${f.name[lang] ?? f.name.en}, ${amount}: ${num(n.kcal)} kcal, ${num(n.protein)} g protein, ${num(n.carbs)} g carbs, ${num(n.fat)} g fat`]
  })
}

/** About oneself and how much one manages. */
const RECORD = /\b(?:my|i|ich|mein(?:e|en|er|em)?|mon|ma|mes|je|j)\b.*(?:best|record|max|how much|how heavy|rekord|bestleistung|wie ?viel|wie schwer|meilleur|combien|lift|last time|letztes mal|derniere fois)|(?:best|record|max|how much|how heavy|rekord|bestleistung|wie ?viel|wie schwer|combien|meilleur).*\b(?:my|i|ich|mein(?:e|en|er|em)?|mon|ma|mes|je)\b|(?:رقمي|احسن وزن|اعلي وزن|كم (?:برفع|ارفع|رفعت))/u
const day = (at: number, lang: Lang): string => new Intl.DateTimeFormat(lang === 'ar' ? 'ar-u-nu-latn' : lang, { day: 'numeric', month: 'long' }).format(at)
/** Without the name of an exercise it has to be about lifting. */
const LIFTS = /record|bench|squat|deadlift|\bpress\b|bankdruck|kniebeug|kreuzheb|developpe|بنش|سكوات|\bmax|lift|heb|soulev|\bpr\b|rekord|bestleistung|رقمي|رفع/u
/** What was written down for the exercises that are named, or for the heaviest ones if none is. */
export function recordNotes(text: string, lang: Lang, named: readonly string[]): string[] {
  if (!RECORD.test(plain(text)) || (!named.length && !LIFTS.test(plain(text)))) return []
  const best = new Map<string, { n: number; kg: number; at: number }>()
  for (const e of log.get()) for (const x of e.items) for (const t of x.sets) {
    const b = best.get(x.id)
    if (!b || t.kg > b.kg || (t.kg === b.kg && t.n > b.n)) best.set(x.id, { ...t, at: e.at })
  }
  const about = new Set(named.map(bare))
  const all = [...best].filter(([id]) => !about.size || about.has(id) || about.has(equipmentOf(id)))
  return all.sort((a, b) => b[1].kg - a[1].kg).slice(0, 3).map(([id, b]) => `${machineName(id, lang)}: ${b.n}${b.kg ? ` × ${num(b.kg)} kg` : ''} (${day(b.at, lang)})`)
}

const own = (what: Parameters<typeof mine>[0], lang: Lang): string => mine(what, lang).say
const NEW = { new: 'new to training', some: 'has trained for a while', years: 'has trained for years' }
const AIMS = { muscle: 'build muscle', strength: 'get stronger', fat: 'lose fat', endurance: 'more stamina', skills: 'learn skills', health: 'stay healthy' }

/** What of the person's own things belongs to a question: small talk needs none of them. */
export function ownFor(q: Query, text: string): Array<'plan' | 'log' | 'food'> {
  const asks = 'ask' in q ? q.ask : 'do'
  const food = foodsIn(text).length > 0 || ('ask' in q && ((q.ask === 'topic' && ['protein', 'calories', 'losing_fat', 'after_training', 'before_training', 'building_muscle'].includes(q.topic)) || (q.ask === 'mine' && (q.what === 'food' || q.what === 'vitamins'))))
  if (food) return ['food']
  if (asks === 'other' || asks === 'unknown') return /train|workout|\bplan|sport|gym|تمرين|تدريب|entrain|seance/u.test(plain(text)) ? ['plan', 'log'] : []
  return asks === 'mine' || asks === 'topic' ? ['plan', 'log'] : []
}

/** Who is asking, and as far as it belongs to the question, what is planned and done. */
export function whoIs(lang: Lang, what: ReturnType<typeof ownFor> = [], now = new Date()): string[] {
  const p = person()
  const time = new Intl.DateTimeFormat('en-GB', { weekday: 'long', day: 'numeric', month: 'long', hour: '2-digit', minute: '2-digit' }).format(now)
  if (!p) return [`Now: ${time}`]
  const name = p.name.replace(/[^\p{L}\p{N} .'-]/gu, '').trim().slice(0, 30)
  const b = p.basics
  const t = todayNow()
  return [
    `Now: ${time}`,
    `Person: ${[name, b.sex, `${b.age} years`, `${num(b.heightCm)} cm`, `${num(b.weightKg)} kg`, `wants to ${p.aims.map((a) => AIMS[a]).join(' and ')}`, NEW[p.since], p.sore.length ? `hurts now: ${p.sore.join(', ')}` : '', p.care ? 'has a health condition, only gentle work' : ''].filter(Boolean).join(', ')}`,
    ...(what.includes('plan') ? [`Plan today: ${own('today', lang)}`, `This week: ${own('week', lang)}`] : []),
    ...(what.includes('log') && t.log.length ? [`Last training: ${own('last', lang)}`] : []),
    ...(what.includes('food') && load().profile ? [`What they should eat today in all: ${own('food', lang)}`] : []),
  ]
}

const how = (id: string, lang: Lang): string => (hasMove(id) ? (({ name, setup, form, avoid }) => `${name}: ${setup} ${form} ${avoid}`)(moveText(id, lang)) : machineHow(bare(id), machineName(bare(id), lang), lang))

const FOOD: Record<Lang, (name: string, g: string, kcal: string, p: string) => string> = {
  en: (x, g, k, p) => `${x}: ${g} g have about ${k} kcal and ${p} g of protein.`, de: (x, g, k, p) => `${x}: ${g} g haben etwa ${k} kcal und ${p} g Eiweiß.`,
  fr: (x, g, k, p) => `${x} : ${g} g apportent environ ${k} kcal et ${p} g de protéines.`, ar: (x, g, k, p) => `${x}: في ${g} غ نحو ${k} سعرة و${p} غ من البروتين.`,
}
/** The same, as the app says it itself. */
export const foodSay = (text: string, lang: Lang): string => foodsIn(text).slice(0, 3).flatMap(({ id, grams }) => {
  const f = FOODS.find((x) => x.id === id)
  if (!f) return []
  const n = nutrientsOf(f, grams)
  return [FOOD[lang](f.name[lang] ?? f.name.en, num(grams), num(n.kcal), num(n.protein))]
}).join(' ')

/** What is in a food. */
const INSIDE = /calor|kcal|kalor|protein|eiweiss|proteine|carb|kohlenhydrat|glucide|سعر|بروتين|كربو/u

export interface Found {
  /** It is about what is in a food. */
  values: boolean
  /** The app's own words, when no model is there to talk; "" if it knows nothing. */
  plain: string
  /** One thing a line, the best first. */
  notes: string[]
  /** The person's own best, shown under the answer. */
  record: string
  /** The answer is a number the app has: nothing else may be said. */
  exact: boolean
}
/** `a`: what the graph answers to the question as it was understood. */
export function lookUp(text: string, q: Query, a: Pick<Answer, 'say' | 'own' | 'items'>, lang: Lang): Found {
  const asks = 'ask' in q ? q.ask : ''
  const known = !!asks && !['other', 'unknown', 'danger'].includes(asks)
  const named = namedIn(text)
  const pills = substancesIn(text).filter((id) => !('ask' in q && q.ask === 'substance' && q.of === id)).slice(0, 2)
  const records = asks === 'substance' || pills.length > 0 || foodsIn(text).length > 0 ? [] : asks === 'mine' && 'what' in q && ['food', 'vitamins', 'today', 'why', 'week'].includes(q.what) ? [] : recordNotes(text, lang, named)
  const foods = records.length ? [] : foodNotes(text, lang)
  // Who asks what is in three eggs does not want to hear how much people need in a day.
  const values = foods.length > 0 && 'ask' in q && ((q.ask === 'topic' && (q.topic === 'calories' || q.topic === 'protein')) || (q.ask === 'mine' && q.what === 'food') || (asks !== 'how' && INSIDE.test(plain(text))))
  const common = asks === 'mine' || asks === 'how' || values ? [] : commonFor(text, lang)
  // "Training" is also the beginning of a machine's name: only movements are taken from the bare words.
  const moves = asks === 'how' || records.length ? [] : named.filter(hasMove).slice(0, 2)
  const topic = asks === 'topic' || values || common.length || records.length ? null : topicFor(text, lang)
  const graph = known && !values && !records.length
  const notes = [
    ...records.map((x) => `The best they have written down: ${x}`), ...foods, ...common, ...(graph ? [a.say, a.own ?? ''] : []),
    ...(values ? [] : pills).map((id) => `${substanceName(id, lang)}: ${aboutSubstance(id, lang, load().profile).say}`), ...moves.map((id) => how(id, lang)), ...(topic ? [topicText(topic, lang)] : []),
  ]
  return {
    values,
    record: records.join(' · '),
    plain: records.join(' · ') || (values ? foodSay(text, lang) : '') || (graph ? a.say : '') || common[0] || foodSay(text, lang) || (topic ? topicText(topic, lang) : ''),
    notes: [...new Set(notes.map((x) => x.trim()).filter(Boolean))].map((x) => x.slice(0, 700)).slice(0, 5),
    exact: values || asks === 'substance' || records.length > 0 || asks === 'mine',
  }
}
