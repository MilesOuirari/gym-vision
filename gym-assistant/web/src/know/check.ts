/**
 * Holds what the language model wrote against the words that were really said. A joint, a piece of
 * equipment, "easy" or "machine" can be found by its words in all four languages, so the model may
 * neither invent one nor drop one. What it is good for, seeing what is wanted, stays its own.
 */
import { actOf, ATE, foodsIn, orders, proven, placeSaid } from '../person/orders'
import { hurts, listen, partsIn, plain, type Wish } from '../person/tell'
import type { BodyPart } from '../train/machines'
import { JOINT_NAMES, type Query } from './query'
import { aboutMoves, guess } from './guess'
import { substancesIn } from './substances'
import { CARDIO, EASY, gearIn, HARD, MACHINE, NOTHING, QUIET, saysOnly, SPARING } from './words'

const same = (w: Wish): boolean => w.k !== 'skill' && w.k !== 'aim'

function word(w: Wish): string {
  switch (w.k) {
    case 'minutes_today': return `minutes ${w.n}`
    case 'minutes': return `minutes_always ${w.n}`
    case 'days': return `days ${w.n}`
    case 'sore': case 'fine': return `${w.k} ${w.part}`
    case 'place': return `place ${w.place}`
    case 'have': case 'havenot': return `${w.k} ${w.thing}`
    case 'focus': return `focus ${w.focus}`
    case 'weight': return `weight ${w.kg}`
    case 'aim': return `aim ${w.aim}`
    case 'skill': return `skill ${w.skill}`
    case 'tired': case 'rest': case 'quiet': case 'loud': return w.k
    default: return actOf(w)
  }
}

/** Joints whose name is also a part of the body people train. */
const AIM: Partial<Record<BodyPart, readonly string[]>> = {
  shoulder: ['shoulders', 'front_delts', 'side_delts', 'rear_delts'], back: ['back', 'lats', 'mid_back', 'lower_back', 'upper_traps'], neck: ['neck', 'upper_traps'], hip: ['glutes', 'hip_flexors', 'abductors', 'adductors'],
}

const TAKE = /(?:^| )(?:take|taking|(?:ein)?nehmen?|nimm|prend(?:s|re)?|prenez|(?:ا|ب|ن)?اخذ|خد|خذ)(?= |$)/u
/** Begins like a question, or asks to be told something. */
const ASKS = /^ ?(?:(?:so|and|und|et|also|na|ok|hey|coach|و) )*(?:what|whats|why|how|when|which|who|where|do|does|did|is|are|am|can|should|tell|show|was|wann|warum|wieso|wie|welche|wo|hab ich|habe ich|bin ich|ist|kann|soll|zeig|sag|quoi|que|quel|quelle|quels|quand|pourquoi|comment|combien|ou|est|ai|c est|montre|dis|شو|شنو|ايش|ايه|ما|ماذا|متي|ليش|لماذا|ليه|كيف|شلون|ازاي|كم|قديش|هل|وين|اين|امتي|ايمتي)(?= |$)|(?:^| )(?:why|warum|pourquoi|لماذا|ليش|ليه|ناقصني|do i (?:need|have)|should i|can i|muss ich|soll ich|darf ich|brauch ich|kann ich|dois je|est ce que|bis wann|ab wann|how much|how many)(?= |$)/u

/** What is weighed now, not what is wished for. */
const HAVE_NOW = /weigh(?:ed)? (?:in )?(?:at )?\d|(?:i m|i am) (?:now |at )?\d+ ?(?:kg|kilo)|ich wieg(?:e|(?= ))|(?:hab|habe) \d+ ?(?:kg|kilo)|je pese|وزني (?:صار|اليوم|الان|هلا|دلوقتي)|(?:صار|بقي) وزني/u
/** Wants to be shown something. */
const WANTS = /give me|show me|exercis|what can|something for|ubung|zeig|gib mir|was kann|was (?:geht|fur)|something|un truc|exerci|montre|donne|quoi faire|تمارين|تمرين (?:لل|ل)|اعطني|شو (?:اعمل|بعمل)/u
const NOW = /today|cette fois|diesmal|now|this time|tonight|heute|jetzt|aujourd|maintenant|ce soir|اليوم|النهارده|الان|هلا|دابا/u
const TODAY = /today|tonight|heute|aujourd|ce soir|اليوم(?! دير)|النهارده/u
const ALWAYS = /always|every|from here on|from now|immer|jedes|ab jetzt|ab sofort|toujours|chaque|desormais|dorenavant|دائما|ديما|كل حصه|من هنا ورايح/u
const FOREVER = /for ?ever|for good|permanently|never|fur immer|dauerhaft|nie(?: |$)|nie wieder|pour toujours|definitivement|jamais|للابد|نهائيا|علي طول|ابدا/u
/** Where a key word is surer than the model: numbers, joints, equipment. */
const WORDS_KNOW = /^(?:did|minutes|minutes_always|weight|days|sore|fine|have|havenot|place|best|age|height|pulse|ate|language|units) ?/
/** What an act is about: of two acts about the same thing only one can be meant. */
const about = (a: string): string => {
  const [w, ...x] = a.split(' ')
  switch (w) {
    case 'days_only': case 'days_add': case 'days_drop': case 'off': return `day${x[0]}`
    case 'away': case 'back_again': return 'away'
    case 'minutes': case 'minutes_always': return 'minutes'
    case 'place': case 'always': case 'also': return 'place'
    case 'sore': case 'fine': return `joint ${x[0]}`
    case 'have': case 'havenot': return `gear ${x[0]}`
    case 'never': case 'allow': case 'swap': return `move ${x.join(' ')}`
    case 'avoid': case 'eats': return `food ${x[0]}`
    case 'quiet': case 'loud': return 'noise'
    case 'fasting': case 'stop_diet': return 'programme'
    default: return w
  }
}

export function check(q: Query, text: string): Query {
  const s = plain(text)
  // "Where is the food camera?" is best answered by going there.
  const place = placeSaid(text)
  if (place) return { do: [actOf({ k: 'open', page: place })] }
  const parts = partsIn(text).filter((x): x is (typeof JOINT_NAMES)[number] => (JOINT_NAMES as readonly BodyPart[]).includes(x))
  const told = [...aboutMoves(text), ...listen(text)]
  // "Quiet cardio, please" wants an exercise.
  if ('do' in q && q.do.every((a) => a === 'quiet') && told.every((w) => w.k === 'quiet' || w.k === 'focus') && CARDIO.test(s)) return { ask: 'find', kind: 'cardio', quiet: true }
  // A sore throat is "angine" in French; angina is "angine de poitrine".
  if ('ask' in q && q.ask === 'danger' && told.some((w) => w.k === 'away') && /angine(?! de poitrine)/.test(s)) return { do: told.map(word) }
  // Eating is no question about food: what is named goes into the diary.
  const fed = ATE.test(` ${s} `) && !ASKS.test(s) && !/\?|؟/.test(text) && !told.some((w) => w.k === 'did')
  if (fed && !('do' in q && q.do.some((a) => a !== 'ate' && !/^(?:eats|avoid|focus|have|swap|open|diet|quiet|loud|sore|fine)/.test(a)))) { const foods = foodsIn(text); return { do: [foods.length ? actOf({ k: 'ate', foods }) : 'open food'] } }
  // "Not that one today, give me something else" is an order, not a question.
  if ('ask' in q && q.ask === 'instead' && NOW.test(s) && !/can ?t |can ?not|kann (?:noch )?(?:kein|nicht)|schaff|arrive pas|(?:ما|مش) (?:ب)?(?:اقدر|قادر)/u.test(s) && !q.with && !ASKS.test(s) && !/\?|؟/.test(text)) return { do: [...told.filter((w) => w.k === 'sore').map(word), word({ k: 'swap', id: q.of.replace('machine:', '') })] }
  if ('do' in q) {
    const units = q.do.some((a) => a.startsWith('units ')) || told.some((w) => w.k === 'units')
    const named = aboutMoves(text)
    const acts = q.do.filter((a) => !(HAVE_NOW.test(s) && !told.some((w) => w.k === 'goal_weight') && (s.match(/\d+/g) ?? []).length < 2 && a.startsWith('goal_weight')))
      .map((a) => (a === 'ate' ? (foodsIn(text).length ? actOf({ k: 'ate', foods: foodsIn(text) }) : 'open food') : a.startsWith('days ') && !/week|woche|semaine|اسبوع/.test(s) ? null : a.startsWith('weight ') && !/\d/.test(s) ? null : proven(a, text)))
      // "Put the pull-ups back in" is about pull-ups, not about being back.
      .filter((a) => !(a === 'back_again' && named.length) && !(units && a?.startsWith('swap ')))
      .map((a) => (a && /^(?:swap|never) /.test(a) && named.some((w) => w.k === 'allow') ? a.replace(/^\w+/, 'allow') : a))
      .filter((a) => !(a && /^(?:never|allow|swap) .*(?:jump rope|jumping jack)/.test(a) && told.some((w) => w.k === 'loud' || w.k === 'quiet') && !(a.includes('rope') ? /rope|seil|corde|حبل/u : /jack|hampel|star jump|جاك/u).test(s)))
      .map((a) => (a?.startsWith('swap ') && FOREVER.test(s) ? a.replace('swap', 'never') : a))
      .filter((a): a is string => !!a && !(/^(?:sore|fine) /.test(a) && !parts.length) && !(/^(?:have|havenot) /.test(a) && !gearIn(text).length))
    // Numbers, joints and equipment are found by their words; of everything else the model's reading counts, and the words add what it missed.
    // "I lifted for 20 minutes at home this morning": done, not planned.
    const done = told.some((w) => w.k === 'did') || acts.some((a) => a.startsWith('did '))
    const goal = [...acts, ...told.map(word)].some((a) => a.startsWith('goal_weight')) && !HAVE_NOW.test(s)
    const said = told.map(word).filter((a) => !(goal && a.startsWith('weight ')) && !(done && /^(?:minutes|place|focus|have) /.test(a)) && !(units && a.startsWith('swap ')))
    // For how long is a number in the words; whether for today or for good, the model hears better.
    const kind = acts.find((a) => /^minutes(?:_always)? /.test(a))?.split(' ')[0]
    // Where words say "not" and the model "again", nothing gets onto the plate or the floor.
    const sure = said.filter((a) => WORDS_KNOW.test(a) || (/^(?:avoid |quiet|loud)/.test(a) && acts.some((b) => about(b) === about(a)))).map((a) => (kind && /^minutes/.test(a) ? a.replace(/^\w+/, FOREVER.test(s) || ALWAYS.test(s) ? 'minutes_always' : TODAY.test(s) ? 'minutes' : kind) : a))
    const rest = acts.filter((a) => !(done && /^(?:minutes|place|focus|have) /.test(a))).filter((a) => !sure.some((b) => about(b) === about(a)))
    const all = [...new Set([...sure, ...rest, ...said.filter((a) => !sure.some((b) => about(b) === about(a)) && !rest.some((b) => about(b) === about(a)))])].slice(0, 4)
    // Nothing it wrote is in the sentence: then the plain rules read it.
    if (all.includes('tired') && all.some((a) => a.startsWith('sore')) && !told.some((w) => w.k === 'tired')) all.splice(all.indexOf('tired'), 1)
    if (all.length > 1 && all.includes('open food') && !q.do.includes('open food')) all.splice(all.indexOf('open food'), 1)
    if (all.includes('tired') && all.includes('rest') && !told.some((w) => w.k === 'rest')) all.splice(all.indexOf('rest'), 1)
    if (all.includes('diet vegan')) { const kept = all.filter((a) => !/^avoid (?:dairy|egg|fish|pork|shellfish)$/.test(a)); all.splice(0, all.length, ...kept) }
    if (!all.length) { const g = guess(text); return 'do' in g ? { ask: 'other' } : g }
    return { do: all }
  }
  // "My knee hurts", and nothing else.
  if ((q.ask === 'find' || q.ask === 'instead') && told.length === 1 && told[0].k === 'sore' && s.split(' ').length <= 4) return { do: [word(told[0])] }
  // A supplement that is named is neither small talk nor a general question; taking it is not the same as getting enough of it.
  if (!told.length && (['other', 'unknown', 'topic'].includes(q.ask) || (q.ask === 'mine' && q.what === 'vitamins' && TAKE.test(s)))) { const pills = substancesIn(text); if (pills.length === 1) return { ask: 'substance', of: pills[0] } }
  // Something is clearly ordered: "I've caught the flu" is no question about training with a flu.
  const ordered = !ASKS.test(s) && !/\?|؟/.test(text) && (orders(text).length > 0 || aboutMoves(text).length > 0)
  if (ordered && q.ask === 'instead' && !aboutMoves(text).length) return { do: told.map(word).slice(0, 4) }
  if (q.ask === 'mine' && q.what === 'goal' && told.some((w) => w.k === 'aim') && !ASKS.test(s) && !/\?|؟/.test(text)) return { do: told.map(word).slice(0, 4) }
  // "The knee is fine, but now my back hurts" tells, it does not ask.
  const bodily = !ASKS.test(s) && !/\?|؟/.test(text) && (told.filter((w) => w.k === 'sore' || w.k === 'fine').length > 1 || (told.length > 1 && told.some((w) => w.k === 'have' || w.k === 'havenot' || w.k === 'skill')))
  if (bodily && 'ask' in q && ['joints', 'find', 'steps', 'how', 'easier', 'topic', 'instead'].includes(q.ask) && !WANTS.test(s)) return { do: told.map(word).slice(0, 4) }
  if (ordered && ['topic', 'joints', 'how', 'easier', 'harder', 'unknown', 'muscles', 'needs'].includes(q.ask)) return { do: told.map(word).slice(0, 4) }
  if (ordered && q.ask === 'find' && q.level && !q.muscle && !q.kind && !q.with && told.every((w) => w.k === 'since')) return { do: told.map(word) }
  if (q.ask === 'mine' || q.ask === 'other') {
    // "I weigh 82 kilos", "I'm at home today and only want my upper body": told, not asked.
    const real = told.filter(same)
    return real.length && !ASKS.test(s) && !/\?|؟/.test(text) ? { do: real.map(word).slice(0, 4) } : q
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
