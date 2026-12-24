/**
 * Holds what the language model wrote against the words that were really said. A joint, a piece of
 * equipment, "easy" or "machine" can be found by its words in all four languages, so the model may
 * neither invent one nor drop one. What it is good for, seeing what is wanted, stays its own.
 */
import { hurts, listen, partsIn, plain, type Wish } from '../person/tell'
import type { BodyPart } from '../train/machines'
import { JOINT_NAMES, type Query } from './query'
import { substancesIn } from './substances'
import { CARDIO, EASY, gearIn, HARD, MACHINE, NOTHING, QUIET, saysOnly, SPARING } from './words'

const same = (w: Wish): boolean => w.k !== 'skill' && w.k !== 'aim'

function word(w: Wish): string {
  switch (w.k) {
    case 'minutes_today': case 'minutes': case 'days': return `${w.k === 'days' ? 'days' : 'minutes'} ${w.n}`
    case 'sore': case 'fine': return `${w.k} ${w.part}`
    case 'place': return `place ${w.place}`
    case 'have': case 'havenot': return `${w.k} ${w.thing}`
    case 'focus': return `focus ${w.focus}`
    case 'weight': return `weight ${w.kg}`
    case 'aim': return `aim ${w.aim}`
    case 'skill': return `skill ${w.skill}`
    default: return w.k
  }
}

/** Joints whose name is also a part of the body people train. */
const AIM: Partial<Record<BodyPart, readonly string[]>> = {
  shoulder: ['shoulders', 'front_delts', 'side_delts', 'rear_delts'], back: ['back', 'lats', 'mid_back', 'lower_back', 'upper_traps'], neck: ['neck', 'upper_traps'], hip: ['glutes', 'hip_flexors', 'abductors', 'adductors'],
}

const TAKE = /(?:^| )(?:take|taking|(?:ein)?nehmen?|nimm|prend(?:s|re)?|prenez|(?:ا|ب|ن)?اخذ|خد|خذ)(?= |$)/u
/** Begins like a question, or asks to be told something. */
const ASKS = /^ ?(?:(?:so|and|und|et|also|na|ok|hey|coach|و) )*(?:what|whats|why|how|when|which|who|where|do|does|did|is|are|am|can|should|tell|show|was|wann|warum|wieso|wie|welche|wo|hab|habe|bin|ist|kann|soll|zeig|sag|quoi|que|quel|quelle|quels|quand|pourquoi|comment|combien|ou|est|ai|c est|montre|dis|شو|شنو|ايش|ايه|ما|ماذا|متي|ليش|لماذا|ليه|كيف|شلون|ازاي|كم|قديش|هل|وين|اين|امتي|ايمتي)(?= |$)|(?:^| )(?:why|warum|pourquoi|لماذا|ليش|ليه|ناقصني)(?= |$)/u

export function check(q: Query, text: string): Query {
  const s = plain(text)
  const parts = partsIn(text).filter((x): x is (typeof JOINT_NAMES)[number] => (JOINT_NAMES as readonly BodyPart[]).includes(x))
  const told = listen(text)
  if ('do' in q) {
    // Numbers, places, joints and equipment are found by their words; the model adds what those miss.
    const kinds = new Set(told.map((w) => word(w).split(' ')[0]))
    const said = (a: string): boolean => a.startsWith('days') ? /week|woche|semaine|اسبوع/.test(s) : a.startsWith('weight') ? /\d/.test(s) : true
    return { do: [...told.map(word), ...q.do.filter((a) => !kinds.has(a.split(' ')[0]) && !(kinds.has('fine') && a.startsWith('sore')) && said(a))].slice(0, 3) }
  }
  // "My knee hurts", and nothing else.
  if ((q.ask === 'find' || q.ask === 'instead') && told.length === 1 && told[0].k === 'sore' && s.split(' ').length <= 4) return { do: [word(told[0])] }
  // A supplement that is named is neither small talk nor a general question; taking it is not the same as getting enough of it.
  if (!told.length && (['other', 'unknown', 'topic'].includes(q.ask) || (q.ask === 'mine' && q.what === 'vitamins' && TAKE.test(s)))) { const pills = substancesIn(text); if (pills.length === 1) return { ask: 'substance', of: pills[0] } }
  if (q.ask === 'mine' || q.ask === 'other') {
    // "I weigh 82 kilos", "I'm at home today and only want my upper body": told, not asked.
    const real = told.filter(same)
    return real.length && !ASKS.test(s) && !/\?|؟/.test(text) ? { do: real.map(word).slice(0, 3) } : q
  }
  if (q.ask === 'joints') return parts.length ? { ...q, part: parts[0] } : q
  if (q.ask !== 'find' && q.ask !== 'instead') return q
  const out = { ...q }
  // Nobody trains a knee: whoever names one wants it spared. Shoulders, back, neck and hips can also be
  // what is to be trained; they are spared if they hurt, or if something else is to be trained.
  const target = q.ask === 'find' ? q.muscle : undefined
  const trained = (x: BodyPart): boolean => !target || AIM[x]?.includes(target) === true
  const spare = parts.filter((x) => !AIM[x] || !trained(x) || ((hurts(text) || SPARING.test(s) || q.spare) && !(target && trained(x) && parts.length > 1)))
  if (spare.length) out.spare = spare; else delete out.spare
  const gear = gearIn(text)
  if (NOTHING.test(s)) out.with = []
  else if (gear.length && (q.with || saysOnly(text))) out.with = gear
  else if (q.with && !gear.length) delete out.with
  if (out.ask === 'find') {
    if (EASY.test(s) && !/easy on/.test(s)) out.level = 'easy'; else if (HARD.test(s)) out.level = 'hard'; else delete out.level
    if (!QUIET.test(s)) delete out.quiet
    if (CARDIO.test(s) && !out.muscle) out.kind = 'cardio'
    else if (MACHINE.test(s) && !NOTHING.test(s)) out.kind = 'machine'
    else if (out.kind === 'machine') delete out.kind
  }
  return out
}
