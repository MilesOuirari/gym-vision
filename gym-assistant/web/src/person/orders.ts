/**
 * What the coach can change beyond today's session: the week, the profile, food, the programme and
 * the app itself. One list for both ways of understanding: key words in four languages here, and the
 * language model, which writes the same orders as short lines (`actOf`, `orderOf`).
 */
import { type Settings, setSetting, type Units } from '../app/settings'
import type { Lang } from '../contracts/catalogue'
import type { Food, Profile } from '../contracts/nutrition'
import { type PatternId, PATTERNS } from '../diet/fasting'
import { gate, leastKg } from '../diet/programme'
import { diet, weigh } from '../diet/store'
import { addEntry, FOODS } from '../nutrition'
import { STYLES, type StyleId } from '../nutrition/styles'
import { hasMove } from '../moves/list'
import { dateKey, slotForHour } from '../screens/fuel/logic'
import { load as loadFuel, save as saveFuel } from '../screens/fuel/store'
import { isWeighted, LIFTS } from '../train/machines'
import { memory } from '../train/memory'
import { addDays, dayStart, kcalOf, note, weekday } from './log'
import { type Best, change, person, personOr, type Place, type Since } from './person'
import { plain } from './plain'
import { own, setOwn } from './week'

export const PAGES = ['today', 'week', 'food', 'progress', 'profile', 'settings', 'library', 'camera', 'meal_photo', 'skills', 'cardio', 'vitamins', 'body', 'downloads'] as const
export type Page = (typeof PAGES)[number]
export const PAGE_AT: Record<Page, string> = {
  today: '/today', week: '/week', food: '/fuel', progress: '/progress', profile: '/profile', settings: '/settings', library: '/library', camera: '/find', meal_photo: '/fuel/photo', skills: '/calisthenics', cardio: '/cardio', vitamins: '/fuel', body: '/body', downloads: '/downloads',
}
export const DIETS = ['none', 'vegetarian', 'vegan', 'halal', 'pescatarian'] as const satisfies readonly Profile['diet'][]
export const AVOID = ['pork', 'fish', 'shellfish', 'dairy', 'egg', 'gluten', 'nuts', 'peanut', 'sesame', 'soy'] as const
export type Avoid = (typeof AVOID)[number]
export const BESTS = ['push', 'pull', 'squat', 'plank'] as const satisfies readonly (keyof Best)[]
const DAY = ['mon', 'tue', 'wed', 'thu', 'fri', 'sat', 'sun'] as const

export type Order =
  | { k: 'on'; how: 'only' | 'add' | 'drop'; days: number[] }
  /** One day off: a weekday, or 0 for tomorrow. */
  | { k: 'off'; day: number } | { k: 'away'; days: number } | { k: 'here' }
  | { k: 'train'; place: Place; also: boolean }
  | { k: 'never' | 'allow' | 'swap'; id: string }
  | { k: 'eat'; diet: Profile['diet'] } | { k: 'avoid' | 'eats'; what: Avoid } | { k: 'meals'; n: 3 | 4 | 5 }
  | { k: 'style'; style: StyleId } | { k: 'fasting'; pattern: PatternId } | { k: 'first_meal' | 'train_at'; at: number }
  | { k: 'goal_weight'; goal: number } | { k: 'pace'; pace: Profile['pace'] } | { k: 'stop_diet' }
  | { k: 'lang'; lang: Lang } | { k: 'units'; units: Units } | { k: 'calm'; on: boolean } | { k: 'voice'; on: boolean }
  | { k: 'name'; name: string } | { k: 'age' | 'height' | 'pulse'; n: number } | { k: 'since'; since: Since } | { k: 'best'; what: keyof Best; n: number }
  | { k: 'pregnant' }
  | { k: 'did'; what: 'cardio' | 'strength'; n: number }
  | { k: 'ate'; foods: { id: string; grams: number }[] }
  | { k: 'start' } | { k: 'undo' } | { k: 'open'; page: Page }

/** What could not be done as asked, or what comes with it. */
export type Note = { k: 'least'; kg: number } | { k: 'need_programme' } | { k: 'not_for_you' } | { k: 'last_day' } | { k: 'last_place' } | { k: 'pregnant' } | { k: 'not_in_session' }

// ---------------------------------------------------------------- the orders as short lines

const hhmm = (m: number): string => `${String(Math.floor(m / 60)).padStart(2, '0')}:${String(m % 60).padStart(2, '0')}`
const words = (id: string): string => id.replaceAll('_', ' ')

/** The order as the language model writes it. */
export function actOf(o: Order): string {
  switch (o.k) {
    case 'on': return `days_${o.how} ${o.days.map((d) => DAY[d - 1]).join(',')}`
    case 'off': return `off ${o.day ? DAY[o.day - 1] : 'tomorrow'}`
    case 'away': return `away ${o.days}`
    case 'here': return 'back_again'
    case 'train': return `${o.also ? 'also' : 'always'} ${o.place}`
    case 'never': case 'allow': case 'swap': return `${o.k} ${words(o.id)}`
    case 'eat': return `diet ${o.diet}`
    case 'avoid': case 'eats': return `${o.k} ${o.what}`
    case 'style': return `style ${o.style}`
    case 'fasting': return `fasting ${o.pattern}`
    case 'first_meal': case 'train_at': return `${o.k} ${hhmm(o.at)}`
    case 'goal_weight': return `goal_weight ${o.goal}`
    case 'pace': return `pace ${o.pace}`
    case 'lang': return `language ${o.lang}`
    case 'units': return `units ${o.units}`
    case 'calm': return `motion ${o.on ? 'less' : 'full'}`
    case 'voice': return `voice ${o.on ? 'on' : 'off'}`
    case 'name': return `name ${o.name}`
    case 'since': return `level ${o.since}`
    case 'best': return `best ${o.what} ${o.n}`
    case 'did': return `did ${o.what} ${o.n}`
    case 'ate': return `ate ${o.foods.map((f) => `${f.id}:${f.grams}`).join(',')}`
    case 'open': return `open ${o.page}`
    case 'meals': case 'age': case 'height': case 'pulse': return `${o.k} ${o.n}`
    default: return o.k
  }
}
const inList = <T extends string>(xs: readonly T[], x: string): x is T => (xs as readonly string[]).includes(x)
const within = (n: number, lo: number, hi: number): boolean => Number.isFinite(n) && n >= lo && n <= hi
/** Back from a line; null if it is none of these. `find` turns a name into an id. */
export function orderOf(line: string, find: (name: string) => string | null, text = ''): Order | null {
  const [w, x = '', y = ''] = line.split(' ')
  const rest = line.slice(w.length).trim()
  const days = x.split(',').map((d) => DAY.indexOf(d as 'mon') + 1).filter(Boolean)
  const time = /^(\d\d?):(\d\d)$/.exec(x)
  const at = time ? Number(time[1]) * 60 + Number(time[2]) : NaN
  const n = Number(x)
  switch (w) {
    case 'days_only': case 'days_add': case 'days_drop': return days.length ? { k: 'on', how: w.slice(5) as 'only', days } : null
    case 'off': return x === 'tomorrow' ? { k: 'off', day: 0 } : days.length ? { k: 'off', day: days[0] } : null
    case 'away': return within(n, 1, 60) ? { k: 'away', days: n } : null
    case 'back_again': return { k: 'here' }
    case 'always': case 'also': return inList(['home', 'gym', 'park'] as const, x) ? { k: 'train', place: x, also: w === 'also' } : null
    case 'never': case 'allow': case 'swap': { const id = find(rest); return id ? { k: w, id } : null }
    case 'diet': return inList(DIETS, x) ? { k: 'eat', diet: x } : null
    case 'avoid': case 'eats': return inList(AVOID, x) ? { k: w, what: x } : null
    case 'meals': return n === 3 || n === 4 || n === 5 ? { k: 'meals', n } : null
    case 'style': return inList(STYLES, x) ? { k: 'style', style: x } : null
    case 'fasting': return inList(PATTERNS, x) ? { k: 'fasting', pattern: x } : null
    case 'first_meal': case 'train_at': return within(at, 0, 1439) ? { k: w, at } : null
    case 'goal_weight': return within(n, 35, 220) ? { k: 'goal_weight', goal: n } : null
    case 'pace': return inList(['slow', 'normal', 'fast'] as const, x) ? { k: 'pace', pace: x } : null
    case 'stop_diet': case 'pregnant': case 'start': case 'undo': return { k: w }
    case 'language': return inList(['en', 'de', 'fr', 'ar'] as const, x) ? { k: 'lang', lang: x } : null
    case 'units': return inList(['kg', 'lb'] as const, x) ? { k: 'units', units: x } : null
    case 'motion': return x === 'less' || x === 'full' ? { k: 'calm', on: x === 'less' } : null
    case 'voice': return x === 'on' || x === 'off' ? { k: 'voice', on: x === 'on' } : null
    case 'name': return rest ? { k: 'name', name: rest.slice(0, 24) } : null
    case 'age': return within(n, 14, 90) ? { k: 'age', n } : null
    case 'height': return within(n, 130, 220) ? { k: 'height', n } : null
    case 'pulse': return within(n, 30, 110) ? { k: 'pulse', n } : null
    case 'level': return inList(['new', 'some', 'years'] as const, x) ? { k: 'since', since: x } : null
    case 'best': return inList(BESTS, x) && within(Number(y), 0, x === 'plank' ? 900 : 300) && y ? { k: 'best', what: x, n: Number(y) } : null
    case 'did': return inList(['cardio', 'strength'] as const, x) && within(Number(y), 5, 300) ? { k: 'did', what: x, n: Number(y) } : null
    case 'ate': { const foods = x ? x.split(',').map((f) => f.split(':')).flatMap(([id, g]) => (FOODS.some((y) => y.id === id) && within(Number(g), 1, 3000) ? [{ id, grams: Number(g) }] : [])) : foodsIn(text); return foods.length ? { k: 'ate', foods } : null }
    case 'open': return inList(PAGES, x) ? { k: 'open', page: x } : null
    default: return null
  }
}

/** The part of the grammar that lets these lines through. `names`: what the sentence may be about; `joined`: alternatives in quotes. */
export const orderGrammar = (joined: (xs: readonly string[]) => string): { act: string; rules: string } => ({
  act: `("days_only " | "days_add " | "days_drop ") wd ("," wd){0,5} | "off " ("tomorrow" | wd) | "away " [1-9] [0-9]? | "back_again" | ("always " | "also ") ("home" | "gym" | "park") | ("never " | "allow " | "swap ") it | "diet " (${joined(DIETS)}) | ("avoid " | "eats ") (${joined(AVOID)}) | "meals " [3-5] | "style " (${joined(STYLES)}) | "fasting " (${joined(PATTERNS)}) | ("first_meal " | "train_at ") [0-2] [0-9] ":" [0-5] [0-9] | "goal_weight " [3-9] [0-9] | "goal_weight 1" [0-9] [0-9] | "pace " ("slow" | "normal" | "fast") | "stop_diet" | "language " ("en" | "de" | "fr" | "ar") | "units " ("kg" | "lb") | "motion " ("less" | "full") | "voice " ("on" | "off") | "age " [1-9] [0-9] | "height " [12] [0-9] [0-9] | "pulse " [1-9] [0-9] | "level " ("new" | "some" | "years") | "best " (${joined(BESTS)}) " " [0-9] [0-9]{0,2} | "pregnant" | "did " ("cardio" | "strength") " " [1-9] [0-9]{0,2} | "ate" | "start" | "undo" | "open " (${joined(PAGES)})`,
  rules: `wd ::= ${joined(DAY)}`,
})

// ---------------------------------------------------------------- key words

const re = (s: string): RegExp => new RegExp(s, 'u')
const start = (s: string): RegExp => new RegExp(`(?:^|[^\\p{L}])(?:${s})`, 'u')
const WEEKDAYS: readonly RegExp[] = [
  start('mondays?|mon(?=[ ,/]+(?:and |und |et )?(?:mon|tue|wed|thu|fri|sat|sun|only|\\d)|\\.?$)|montags?|lundis?|(?:[وبف]?ال|يوم (?:[وبف]?ال|و)?|كل )ا[ثت]نين'), start('tuesdays?|tues?(?![\\p{L}])|dienstags?|mardis?|(?:[وبف]?ال|و)?ثلاثاء|(?:[وبف]?ال|يوم (?:[وبف]?ال|و)?|كل )تلات(?:ا)?(?![\\p{L}])'), start('wednesdays?|wed(?![\\p{L}])|mittwochs?|mercredis?|(?:[وبف]?ال|و)?اربعاء|(?:[وبف]?ال|يوم (?:[وبف]?ال|و)?|كل )اربعا?(?![\\p{L}])'),
  start('thursdays?|thu(?:rs?)?(?![\\p{L}])|donnerstags?|jeudis?|(?:[وبف]?ال|و)?خميس'), start('fridays?|fri(?![\\p{L}])|freitags?|vendredis?|(?:[وبف]?ال|و)?جمعه'), start('saturdays?|sat(?=[ ,/]+(?:and |und |et )?(?:mon|tue|wed|thu|fri|sat|sun|only|\\d)|\\.?$)|samstags?|sonnabends?|samedis?|(?:[وبف]?ال|و)?سبت'),
  start('sundays?|sun(?=[ ,/]+(?:and |und |et )?(?:mon|tue|wed|thu|fri|sat|sun|only|\\d)|\\.?$)|sonntags?|dimanches?|(?:[وبف]?ال|و)?احد(?![\\p{L}])'),
]
export const weekdaysIn = (s: string): number[] => {
  const out = WEEKDAYS.flatMap((r, i) => (r.test(s) ? [i + 1] : []))
  return /weekend|wochenende|week ?end|عطله الاسبوع|نهايه الاسبوع/u.test(s) ? [...new Set([...out, 6, 7])].sort() : out
}
const NOT = /(?:^| )no (?!problem)|can ?t|can ?not|won t|don t|not (?!only)|no longer|never|without|nicht|kein|nie(?![a-z])|ne peux|ne veux| pas |plus (?:le|de|d)|jamais|(?:peux|dispo\S*) plus(?! que)|sans|(?:^| )(?:ما|لا|مش|لن|مو|بدون)(?: |ب|ا|ي)|ليس|لم يعد|ما ?عاد|معاد|مبقتش|مابقاش/u
/** Other ways to say that a day falls out. */
const OUT = /skip|cancel|leave out|flach|fallt|raus(?: |$)|(?:^| )(?:is|are) out(?: |$)|enleve|retire[zr]?|fall ich|streich|ausfallen|entfall|(?:^| )mort(?: |$)|saute[zr]?(?: |$)|annule|supprime|الغ(?:ي|اء)? (?:تمرين|تدريب|حصه|يوم)|ملغي|شيل/u
const EVER = /never|for good|from here on|from (?:this|next) \S+ on(?: |$)|going forward|اطلاقا|من هنا ورايح|ديما|any ?more|ever|always|no longer|generally|from now|nie(?![a-z])|nicht mehr|kein\S* (?:\S+ )?mehr|immer|generell|grundsatzlich|ab jetzt|ab sofort|kunftig|(?:^| )ganz(?: |$)|jamais|(?:peux|dispo\S*) plus(?! que)|plus (?:jamais|de|le)|toujours|desormais|dorenavant|a partir de maintenant|دائم|ابدا|بعد الان|بعد اليوم|من الان|هنا ورايح|على طول|علي طول|(?:mon|tues|wednes|thurs|fri|satur|sun)days|(?:mon|diens|donners|frei|sams|sonn)tags|mittwochs/u
const ONLY = /only|just|(?:peux|dispo\S*|libre\S*) plus que |plus que l[ea]|(?:^| )nur(?: |$)|seulement|uniquement|juste|que le|فقط|بس|(?:^| )غير|(?:^| )الا (?:يوم|ال)/u
const ALSO = /also|too(?: |$)|as well|add|auch|zusatzlich|noch dazu|aussi|en plus|ajoute|ايضا|كمان|كذلك|اضف/u
const TRAIN = /train|work ?out|gym|session|sport|entrain|تدري|اتدرب|تمرين|اتمرن|نتمرن|ترين[اي]|جيم|نادي/u
const CAN = /can|able|works|free|want|kann|konnte|geht|will|mochte|passt|peux|dispo|veux|libre|اقدر|استطيع|يمكنني|ممكن|بدي|اريد|عاوز/u
/** Begins like a question, or asks to be told something. */
export const ASKS = /^ ?(?:(?:so|and|und|et|also|na|ok|hey|coach|و) )*(?:what|whats|why|how|when|which|who|where|do|does|did|is|are|am|should|tell me|was|wann|warum|wieso|wie|welche|wo|bin ich|ist|soll|sag|quoi|que|quel|quelle|quels|quand|pourquoi|comment|combien|est ce|dois|شو|شنو|ايش|ليش|لماذا|كيف|كم|متي|هل|ما ?ذا|اي|وين|اين)(?: |$)/u

const num = (s: string): number | null => { const m = /\d+(?:[.,]\d+)?/.exec(s); return m ? Number(m[0].replace(',', '.')) : null }
const COUNT: ReadonlyArray<[RegExp, number]> = [[start('half|halbe[rsn]?|demi|نصف|نص(?![\\p{L}])'), 0.5], [start('two|zwei|deux|both|اثنين|بيضتين|حبتين'), 2], [start('three|drei|trois|ثلاث'), 3], [start('four|vier|quatre|اربع'), 4], [start('five|funf|cinq|خمس'), 5], [start('six|sechs|سته'), 6]]

const AVOIDS: ReadonlyArray<[Avoid, RegExp]> = [
  ['shellfish', re('shellfish|shrimp|prawn|meeresfruchte|garnele|schalentier|fruits de mer|crevette|crustace|جمبري|قشريات|ثمار البحر')], ['pork', re('pork|schweinefleisch|(?:^| )schwein(?: |$)|porc|خنزير')],
  ['dairy', re('dairy|lactose|laktose|milch|milk|(?:^| )lait|لاكتوز|حليب|البان')], ['egg', re('(?:^| )eggs?(?: |$)|(?:^| )ei(?:er)?(?: |$)|oeufs?|بيض')], ['gluten', re('gluten|coeliac|celiac|zoliakie|coeliaque|جلوتين|غلوتين')],
  ['peanut', re('peanut|erdnuss|cacahuete|arachide|فول سوداني')], ['nuts', re('(?:^| )nuts?(?: |$)|(?:^| )nuss|(?:^| )nusse|noix|fruits? a coque|مكسرات|جوز')], ['sesame', re('sesam|سمسم')], ['soy', re('(?:^| )soy|(?:^| )soja|صويا')], ['fish', re('(?:^| )fish(?: |$)|(?:^| )fisch(?: |$)|poisson|سمك')],
]
const NO_FOOD = /allerg|swell|out of my (?:meals|food|plan)|c est fini|(?:en|n en) (?:mets|veux|mange)\S* plus|done with|i m off|vertrag\S* (?:ich )?(?:gar )?(?:nicht|kein)|bitte raus|nix mehr|intoleran|unvertraglich|don t (?:eat|like|want|tolerate|digest)|can ?t (?:eat|have|stand|tolerate|digest)|no more|stop(?:ped)? eating|without|(?:^| )no (?!\d)|hate|leave out|(?:esse?|mag|vertrage?|will) (?:\S+ ){0,2}(?:kein|nicht)|kein|ohne|(?:mange|aime|supporte|digere|veux) (?:pas|plus)|sans|plus de|حساسيه|ما ?(?:ب)?(?:اكل|احب|اتحمل)|لا (?:اكل|احب|اتحمل)|بدون|من غير/u
/** An allergy that is gone, or a food that is named as still all right. */
const FOOD_FINE = /false alarm|not allergic|no longer allergic|(?:is|are) (?:still |now )?(?:fine|ok|okay)|have (?:it|them) again|fehlalarm|nicht mehr allergisch|(?:vertrag|darf|kann|esse) (?:\S+ ){0,3}(?:doch|wieder)|(?:doch|wieder) (?:vertrag|essen)|fausse alerte|plus allergique|(?:supporte|digere|mange) (?:\S+ )?(?:de nouveau|a nouveau|finalement)|انذار كاذب|رجعت اكل|(?:رجعت|بقيت|صرت) (?:ب)?اكل|(?:اكل|باكل) .*(?:من جديد|مره تانيه|مره اخري)/u
const EATS_AGAIN = /(?:can|may|will) eat .*again|again|wieder|de nouveau|a nouveau|remange|مره اخري|مجددا|رجعت/u
const STYLE_WORDS: ReadonlyArray<[StyleId, RegExp]> = [
  ['mediterranean', re('mediterran|mittelmeer|متوسطي')], ['keto', re('(?:^| )k[ei]to|ketogen|cetogene|(?:^| )(?:ال)?كيتو(?: |$)|كيتوني')], ['low_carb', re('low ?carb|wenig(?:er)? (?:kohlenhydrat|carbs)|(?:pauvre|moins) (?:en |de )?glucide|قليل(?:ه)? (?:ال)?(?:كربوهيدرات|كارب)|لو ?كارب')],
  ['high_protein', re('high ?protein|eiweissreich|proteinreich|viel eiweiss|hyperproteine|riche en proteine|عالي(?:ه)? البروتين')], ['low_fat', re('low ?fat|fettarm|pauvre en (?:graisse|gras)|قليل(?:ه)? الدسم')], ['paleo', re('paleo|باليو')], ['dash', re('(?:^| )dash(?: |$)|(?:^| )داش(?: |$)')],
  ['plant_rich', re('plant (?:rich|based)|pflanzenbetont|pflanzlich|vegetale|نباتي(?:ه)? غالبا')], ['balanced', re('balanced|ausgewogen|equilibre[e]? (?:diet|alim)?|(?:اكل|غذاء|غذائي|نظام|حميه|وجبات)\\S* متوازن')],
]
const NO_FAST = /(?:mit (?:dem )?fasten).*(?:auf|schluss|vorbei)|(?:hor|geb) \S* (?:mit (?:dem )?)?fasten.* auf|fasting .*(?:not|isn t|doesn t) (?:for me|work)|jeun\S* .*(?:c est fini|j arrete|pas pour moi)|(?:بطلت|وقفت|خلصت|وقف|بوقف) (?:ال)?(?:صيام|صوم|اصوم)|(?:stop|no more|quit|end|without|don t want) (?:\S+ )?fast(?:ing)?|nicht mehr fasten|kein fasten|fasten (?:beenden|aufhoren)|arrete\S* (?:de |le )?jeun|plus (?:de )?jeun|(?:اوقف|ايقاف|بدون|بلا) (?:ال)?صيام/u
const LANG_WORDS: ReadonlyArray<[Lang, RegExp]> = [['de', re('german|deutsch|allemand|الماني')], ['fr', re('french|franzosisch|francais|فرنسي')], ['ar', re('arab|عربي')], ['en', re('english|englisch|anglais|انجليزي|انكليزي')]]
const PAGE_WORDS: ReadonlyArray<[Page, RegExp]> = [
  ['settings', re('settings|einstellung|reglage|parametre|(?:ال)?اعدادات')], ['meal_photo', re('(?:photo|picture|foto|bild|صوره)(?: \\S+){0,3} (?:meal|food|plate|essen|teller|repas|assiette|plat|طعام|اكل|وجب)|(?:snap|fotografier|photographi|صور) (?:\\S+ )?(?:my )?(?:meal|food|essen|repas|plat|اكل|طعام|وجب)')],
  ['camera', re('camera|kamera|scan|كاميرا')], ['week', re('(?:my|the) (?:week|plan)|(?:meine?|die) woche|wochenplan|(?:ma|la) semaine|اسبوعي')], ['vitamins', re('vitamin|فيتامين')], ['food', re('food|meal plan|diary|essen(?:splan)?|ernahrung|repas|nutrition|طعام|الاكل|وجبات')],
  ['progress', re('progress|statistic|fortschritt|statisti|progres|تقدم')], ['profile', re('profil|ملف')], ['library', re('library|exercise list|all (?:the )?(?:exercises|machines)|bibliothek|alle (?:ubungen|gerate|maschinen)|bibliotheque|tous les exercices|مكتبه|كل التمارين')], ['skills', re('calisthenics|calisthenie|skill|كاليسثنكس')], ['cardio', re('cardio|كارديو')],
]
const MEAL = '(?:my |the |a |this |mein\\S* |das |die |den |vom |mon |ma |mes |le |la |l |de |du |d |d une |une )*(?:meal|food|nutrition|calorie|plate|lunch|dinner|breakfast|dish|essen|mahlzeit|teller|gericht|ernahrung|kalorien|mittagessen|abendessen|fruhstuck|repas|assiette|plat|nourriture|calories?|dejeuner|diner|(?:ال)?(?:طعام|اكل|وجبات|غداء|فطور|عشاء|تغذيه|سعرات)(?:ي)?|(?:ال)?وجب(?:ه|تي)|طعامي|اكلي|طبقي)'
const CAM = '(?:photo\\S*|picture|camera|scan\\S*|snap|foto\\S*|bild|kamera|abfotografier\\S*|scann\\S*|appareil photo|صوره|صور|اصور|تصوير|كاميرا)'
/**
 * Places that are asked for by what they do rather than by "open": the meal camera, one's own body,
 * the downloads. Read from the words alone, so that it works with and without the bigger model.
 */
const PLACES_SAID: ReadonlyArray<[Page, RegExp]> = [
  ['meal_photo', re(`${CAM} (?:(?:of|from|for|von|vom|fur|de|du|des|pour|ل) )?${MEAL}(?: |$)|(?:^| )${MEAL}s? ?(?:${CAM})`)],
  ['body', re('(?:weight|body) ?(?:tracker|tracking|curve|chart|graph|photos?|pictures?|page)|(?:photos?|pictures?|video) of (?:me|myself|my body)(?: |$)|progress (?:photos?|pictures?)|before (?:and )?after(?: photo| picture|$)|(?:track|log) my weight|gewichts?(?:kurve|verlauf|tracker|tabelle)|(?:korper|fortschritts)(?:fotos?|bild\\S*)|(?:fotos?|bilder|video) von (?:mir|meinem korper)|vorher ?(?:und )?nachher|(?:suivi|courbe) d[eu] (?:mon )?poids|photos? (?:de moi|de mon corps|avant apres|de progres)|avant (?:et )?apres$|(?:متابعه|تتبع|منحني|سجل) (?:ال)?وزن|صور(?:ه)? (?:ل)?(?:جسمي|لي)(?: |$)|قبل وبعد$')],
  ['camera', re('(?:machine|equipment|gerate?|maschinen?) ?(?:recognition|recogni\\S+|scanner|erkennung|erkennen|scannen|finder)|(?:recogni[sz]e|identify|scan|find) (?:this |the |my |a )?(?:machine|equipment)$|(?:what|which) machine is (?:this|that)|welches gerat ist das|(?:reconnai\\S+|scanner|identifier) (?:cette |la |une |de |des |l )*(?:machines?|appareil)|(?:quelle est|c est quoi) cette machine|(?:ال)?تعرف (?:علي|الي) (?:ال)?(?:جهاز|اله|اجهزه|الات)|ما هذا الجهاز')],
  ['profile', re('(?:change|edit|update) (?:my |the )?profile?|profil (?:andern|bearbeiten)|(?:ander\\S*|bearbeite?) (?:mein )?profil|(?:modifi\\S+|chang\\S+) (?:mon |le )?profil|(?:غير|عدل|تعديل|تغيير) (?:ال)?ملف')],
  ['downloads', re('(?:^| )downloads?(?: |$)|(?:download|install|load|get) (?:the )?(?:gemma|model|live voice|voice)|(?:gemma|modell?e?|stimme) (?:herunter|runter)?laden|(?:lade?|installier\\S*) (?:das |die )?(?:gemma|modell|stimme|live stimme)|(?:telecharge\\S*|installe\\S*)(?: |$)|telechargement|تنزيلات|تحميلات|(?:تنزيل|تحميل|حمل|نزل) (?:ال)?(?:نموذج|جيما|gemma|صوت)')],
]
/** The place meant, unless something was eaten, is to be explained or counted. */
export function placeSaid(text: string): Page | null {
  const s = plain(text).replace(/[?؟!.,،]/g, ' ').replace(/ +/g, ' ').trim()
  if (s.split(' ').length > 9 || /(?:^| )(?:ate|gegessen|mange|اكلت|stop|don t|nicht|kein\S*|لا|not|pas)(?: |$)/u.test(s)) return null
  return PLACES_SAID.find(([, r]) => r.test(s))?.[0] ?? null
}
const OPEN = /^(?:please |bitte |can you |kannst du |coach |hey coach )*(?:open|show(?: me)?|go to|take me to|bring me to|offne|zeig(?:e)?(?: mir)?|geh(?: mal)? (?:zu|in)|mach (?:.*) auf|ouvre[zs]?|montre[zs]?(?: moi)?|affiche[zr]?|va (?:a|dans)|allez a|افتح|اعرض|ارني|وريني|فرجيني|اذهب)/u

const ILL = /sick|ill(?: |$)|flu(?: |$)|cold|fever|bug(?: |$)|poison|krank|erkaltet|grippe|fieber|im bett|(?:hat|hats) (?:\S+ )?erwischt|malade|cloue|gastro|angine|مريض|عيان|برد|انفلونزا|حراره|مرضت|الفراش/u
const HOLIDAY = /holiday|vacation|urlaub|verreis|vacances|voyage|اجازه|سفر|مسافر/u
const FASTS = /fast|jeun|صيام|صوم|esspause/u
const FIRST = /(?:first meal|breakfast|mange (?:\S+ )?pour la premiere fois|(?:nothing|don t eat|not eat\S*) .*(?:before|until)|(?:nichts|nicht) (?:\S+ )?vor|rien (?:\S+ )?avant|start eating|erste mahlzeit|fruhstuck|premier repas|petit dejeuner|اول وجبه|الفطور|افطر)/u
const HOUR_WORDS: ReadonlyArray<[RegExp, number]> = [[start('one|eins?|une'), 1], [/الواحده/u, 1], [start('two|zwei|deux'), 2], [/التانيه|الثانيه/u, 2], [start('three|drei|trois'), 3], [/الثالثه|التالته/u, 3], [start('four|vier|quatre'), 4], [/الرابعه/u, 4], [start('five|funf|cinq'), 5], [/الخامسه/u, 5], [start('six|sechs'), 6], [/السادسه|السته/u, 6], [start('seven|sieben|sept'), 7], [/السابعه|السبعه/u, 7], [start('eight|acht|huit'), 8], [/الثامنه|التامنه/u, 8], [start('nine|neun|neuf'), 9], [/التاسعه|التسعه/u, 9], [start('ten|zehn|dix'), 10], [/العاشره/u, 10], [start('eleven|elf|onze'), 11], [/الحاديه عشر/u, 11], [start('twelve|zwolf|noon|mittags|midi'), 12], [/الثانيه عشر|الظهر/u, 12]]
/** "Half ten", "um sechs", "midi et demi", "الساعة الواحدة": a time in words, in minutes; null if none is said. */
function clockWords(s: string): number | null {
  const m = /(?:(half(?: past)?|halb) )?(?:at |um |gegen |around |about |a |vers |avant |before |vor )?(half (?:past )?|halb )?(\p{L}+)((?: heures?)? et demie?| thirty)?(?= |$)/u
  for (const lead of [/(?:^| )(?:at|um|gegen|around|before|until|vor|vers|avant|a|bis) (?=(?:half |halb )?\p{L}+)/gu, /الساعه /gu]) for (const hit of s.matchAll(lead)) {
    const rest = s.slice(hit.index + hit[0].length)
    const y = m.exec(rest)
    if (!y || y.index !== 0) continue
    const said = lead.source.startsWith('ال') ? rest.split(' ').slice(0, 2).join(' ') : y[3]
    const word = [...HOUR_WORDS].reverse().find(([r]) => r.test(said))
    if (!word || (word[1] < 12 && /^(?:one|a|une|eine|ein) (?!uhr|heure)/u.test(rest) && !/^(?:one|une)$/u.test(rest) && !lead.source.startsWith('ال'))) continue
    const half = y[1] ?? y[2] ?? ''
    // "Halb sechs" is 5:30, "half six" and "et demi" are 6:30
    let at = word[1] * 60 + (/halb /.test(`${half} `) ? -30 : half || y[4] || /ونص/u.test(rest) ? 30 : 0)
    const late = /evening|afternoon|tonight|abends|nachmittag|soir|apres midi|مساء|العشيه|بالليل|ظهرا|بعد الظهر/u.test(s)
    if (at < 720 && (late || (at < 300 && !/night|nachts|nuit/u.test(s)))) at += 720
    return at
  }
  return null
}
const NUMBERS = /(?:^| )(?:two|three|four|five|six|seven|eight|nine|ten|twelve|fourteen|zwei|drei|vier|funf|sechs|sieben|acht|neun|zehn|zwolf|vierzehn|deux|trois|quatre|cinq|six|sept|huit|neuf|dix|douze|quinze|couple|paar|quelques)(?: |$)|يومين|اسبوعين|شهرين|ثلاث|تلات|اربع|خمس|ست|سبع|ثمان|تمن|تسع|عشر/u
const EATS_ALL = /(?:eat|esse|ess|mange) (?:\S+ )?(?:everything|alles|de tout|tout)(?: |$)|(?:no longer|not|nicht mehr|kein\S*|plus) (?:a |mehr )?(?:vegan|vegeta)|اكل كل|بطلت .*نباتي/u
const DIET_WORDS = /vegan|vegeta|veggie|pesc[ae]t|halal|meat|fleisch|viande|everything|alles|(?:de )?tout|نبات|حلال|لحم|كل شي/u
const PLACE_WORDS: Record<Place, RegExp> = { home: /home|(?:my|the) (?:living )?room|hause|daheim|wohnung|wohnzimmer|garage|maison|chez moi|appart|salon|بيت|منزل|دار/u, gym: /gym|studio|salle|club|muckibude|نادي|جيم|صاله/u, park: /par[kc]|outside|outdoors|open air|draussen|frei(?:en|luft)|garten|garden|dehors|exterieur|plein air|jardin|حديقه|الخارج|برا|الهواء/u }
export const ONCE = /this (?:week|time|once)|just once|diese (?:woche|mal)|diesmal|dieses mal|diesen|ausnahmsweise|einmalig|cette (?:semaine|fois)|exceptionnel|ce (?:lundi|mardi|mercredi|jeudi|vendredi|samedi|dimanche)|هذه المره|هالمره|هذا الاسبوع|هالاسبوع|المره دي|الاسبوع ده/u

/**
 * What the language model wrote, held against the sentence. It is good at seeing what is wanted and
 * bad at leaving things out, so an act stays only if its thing is really named. Null: it is dropped.
 */
export function proven(act: string, text: string): string | null {
  const s = plain(text)
  const [w, x = ''] = act.split(' ')
  const days = weekdaysIn(s)
  const ever = EVER.test(s) && !ONCE.test(s)
  switch (w) {
    case 'days_only': return days.length ? `${w} ${days.map((d) => DAY[d - 1]).join(',')}` : null
    case 'days_add': { const some = x.split(',').filter((d) => days.includes(DAY.indexOf(d as 'mon') + 1)); return some.length ? `days_add ${some.join(',')}` : days.length ? act : null }
    case 'days_drop': return !days.length ? null : !ONCE.test(s) ? `days_drop ${days.map((d) => DAY[d - 1]).join(',')}` : `off ${DAY[days[0] - 1]}`
    case 'off': return days.length ? (ever ? `days_drop ${days.map((d) => DAY[d - 1]).join(',')}` : `off ${days.length > 1 && days.includes(DAY.indexOf(x as 'mon') + 1) ? x : DAY[days[0] - 1]}`) : MORROW.test(s) ? 'off tomorrow' : null
    case 'always': case 'also': return !PLACE_WORDS[x as Place]?.test(s) ? null : w === 'always' && !ever && !/only|just|nur|seulement|uniquement|فقط|بس|cancel|gekundigt|resilie/u.test(s) ? `place ${x}` : act
    case 'place': return PLACE_WORDS[x as Place]?.test(s) ? act : null
    case 'avoid': case 'eats': { const named = AVOIDS.filter(([, r]) => r.test(s)).map(([k]) => k); if (!named.includes(x as Avoid)) return named.length === 1 ? `${w} ${named[0]}` : null; return FOOD_FINE.test(s) ? `eats ${x}` : act }
    case 'diet': return !DIET_WORDS.test(s) ? null : EATS_ALL.test(s) ? 'diet none' : x === 'vegan' && !/vegan|فيغن|نباتي/u.test(s) && /vegetar|veggie/.test(s) ? 'diet vegetarian' : act
    case 'style': return STYLE_WORDS.some(([k, r]) => k === x && r.test(s)) ? act : null
    case 'fasting': return /fast|jeun|صيام|صوم|اصوم|ramadan|رمضان|\d ?[:/] ?\d|interval|intermit/u.test(s) ? act : null
    case 'quiet': case 'loud': return /jump|noise|loud|quiet|neighbo|spring|hupf|laut|leise|nachbar|saut|bruit|silenc|voisin|قفز|نط|هدوء|ضجه|صوت|جار|جيران/u.test(s) ? act : null
    case 'minutes': case 'minutes_always': return /min|hour|stunde|heure|دقيق|دقاي|ساع/u.test(s) && !/plank|gainage|planche|unterarmstutz|بلانك/u.test(s) ? act : null
    case 'away': { const n = num(s); if (n === null && NUMBERS.test(s)) return act; return `away ${n ?? (/week|woche|semaine|اسبوع/u.test(s) ? 7 : HOLIDAY.test(s) ? 7 : ILL.test(s) ? 3 : x)}`.replace(/^away (\d+)$/, (_, d: string) => `away ${Math.min(60, Math.max(1, n && /week|woche|semaine|اسابيع|اسبوع/u.test(s) && Number(d) < 9 ? Number(d) * 7 : Number(d)))}`) }
    case 'train_at': case 'first_meal': return /\d ?(?:[:.h]|uhr|am(?: |$)|pm(?: |$)|o clock|heure|صباح|مساء)/u.test(s) || clockWords(s) !== null || /morning|evening|noon|lunch|after work|morgens|abends|mittag|nach der arbeit|matin|soir|midi|صباح|الصبح|مساء|الظهر|الليل|الساعه|دوام/u.test(s) || (/\d/.test(s) && !/min|دقيق|stunde|hour/u.test(s)) ? act : null
    case 'goal_weight': return /\d/.test(s) ? act : null
    case 'pregnant': return /pregnan|schwanger|enceinte|حامل|expecting|baby|bebe/u.test(s) ? act : null
    case 'stop_diet': return NO_FAST.test(s) ? 'fasting none' : /diet|programme?|weight|cut|abnehm|diat|regime|poids|رجيم|حميه|دايت|برنامج|وزن/u.test(s) && !/fast|jeun|صيام/u.test(s) ? act : null
    default: return act
  }
}
const MORROW = /tom+or+ow|tmrw|tmr(?: |$)|(?:^| )morgen(?! ?(?:s|ubung|training|lauf))(?: |$)|demain|بكر[اه]|غدا|غدوه/u

/** What people say in short for the usual kind of it. A longer name in the list still wins. */
const EVERYDAY: ReadonlyArray<[RegExp, string]> = ([
  ['doner|kebab|kebap|شاورما|دونر', 'doner_kebab'], ['tajine|tagine|طاجين|طاجن', 'tajine_tunisian'], ['kuskus|couscous|كسكسي?', 'couscous_chicken'], ['chicken|hahnchen|huhn|poulet|دجاج|فراخ', 'chicken_breast'], ['tuna|thunfisch|thon|تونه', 'tuna_canned_water'], ['steak', 'beef_steak_sirloin'], ['burger|hamburger|برغر|برجر', 'hamburger'], ['pizza|بيتزا', 'pizza_cheese'],
  ['eggs?|eier|ei|oeufs?|بيض|بيضه|بيضات|بيضتين', 'egg_boiled'], ['muesli|musli|granola', 'muesli'], ['yog?h?urts?|jog?h?urt|yaourt|زبادي|لبن|ياغورت', 'yogurt_plain_whole'], ['quark|skyr', 'quark_lowfat'], ['cheese|kase|fromage|جبن|جبنه', 'gouda'], ['toast|bread|brot|pain|خبز|عيش', 'bread_white'], ['sandwich|sandwichs?|brotchen|ساندويش|سندويتش', 'broetchen'], ['oats|porridge|oatmeal|haferflocken|flocons d avoine|شوفان', 'oats'],
  ['rice|reis|riz|رز|ارز', 'rice_white'], ['pasta|nudeln|pates|spaghetti|مكرونه|معكرونه|باستا', 'pasta'], ['potatoes|kartoffeln|pommes de terre|بطاطا|بطاطس', 'potatoes_boiled'], ['fries|pommes|frites', 'french_fries'], ['salad|salat|salade|سلطه', 'slata_tounsia'], ['soup|suppe|soupe|شوربه|حساء', 'minestrone'], ['fish|fisch|poisson|سمك', 'cod'],
  ['smoothie|banana|banane|موز|موزه', 'banana'], ['apple|apfel|pomme|تفاح|تفاحه', 'apple'], ['shake|proteinshake|protein shake|شيك', 'protein_powder_whey'], ['milk|milch|lait|حليب', 'milk_semi'], ['nuts|nusse|noix|مكسرات', 'almonds'], ['chocolate|schokolade|chocolat|شوكولاته', 'milk_chocolate'], ['ice cream|eis|glace|بوظه|ايس كريم', 'ice_cream'], ['cake|kuchen|gateau|كيك', 'pound_cake'],
] as const).map(([w, id]) => [new RegExp(` (?:ال|ب|و|بال)?(?:${w}) `, 'u'), id])

/** Foods a sentence names, with how much. The longest name wins; without an amount it is a usual portion. */
export const ATE = /(?:^| )(?:ate|(?:just |i |ve )had|have eaten|just eaten|drank|gegessen|getrunken|gefruhstuckt|gefuttert|reingezogen|verputzt|ai mange|ai bu|viens d (?:avaler|engloutir)|viens de (?:boire|manger|finir|prendre|grignoter)|اكلت|شربت|تناولت|تغديت|تعشيت|فطرت|(?:^| )g (?:bu|mange)|jai (?:bu|mange)|كليت|لسه (?:م?اكل|واكل)|واكل)(?: |$)/u
export function foodsIn(text: string): { id: string; grams: number }[] {
  const out: { id: string; grams: number }[] = []
  for (const piece of plain(text).replace(/[?؟!]+/gu, ' ').split(/(?:,|،|;|\+| and | und | et | with | mit | avec | plus | مع | و(?=ال|\d))/u)) {
    const said = piece.split(/[^\p{L}\p{N}]+/u).filter(Boolean).map(stem)
    let best: Food | null = FOODS.find((f) => f.id === EVERYDAY.find(([r]) => r.test(` ${piece.trim()} `))?.[1]) ?? null, top = 0
    for (const { food, words: ws } of FOOD_WORDS) {
      const hit = ws.filter((w) => said.includes(w)).length
      // "rice" is enough for "rice, boiled", but every word before the comma has to be there
      if (hit === ws.length && hit > top) { best = food; top = hit }
    }
    if (!best) continue
    const g = /(\d+(?:[.,]\d+)?) ?(kg|kilo|g|gr|gramm?e?s?|ml|غرام|جرام|غ|جم)(?![\p{L}])/u.exec(piece)
    const n = g ? 0 : num(piece) ?? COUNT.find(([r]) => r.test(piece))?.[1] ?? 1
    const grams = g ? Number(g[1].replace(',', '.')) * (/^k/.test(g[2]) ? 1000 : 1) : pieceOf(best) * n
    out.push({ id: best.id, grams: Math.round(Math.min(2000, Math.max(5, grams))) })
  }
  return out.slice(0, 6)
}
const stem = (w: string): string => w.replace(/^ال(?=..)/, '').replace(/^(\p{Script=Latin}{3,}?)(?:es|en|s|n|e)$/u, '$1')
/** One of it: "3 eggs" is the portion of two eggs, times 3/2. */
const pieceOf = (f: Food): number => { const m = /^(\d+)(?:\/(\d+))?/.exec(f.portion.label); const n = m ? Number(m[1]) / Number(m[2] ?? 1) : 1; return f.portion.grams / (n || 1) }
const FOOD_WORDS = FOODS.flatMap((food) => Object.values(food.name).filter((x): x is string => !!x).map((x) => ({ food, words: plain(x).split(/[,(/]/)[0].split(/[^\p{L}\p{N}]+/u).filter((w) => w.length > 1 && !/^(?:de|du|la|le|au|aux|en|a|with|mit)$/.test(w)).map(stem) }))).filter((x) => x.words.length)

/** What a sentence orders, by its words. Questions are not orders. */
export function orders(text: string): Order[] {
  const s = plain(text).replace(/[.!,;]+(?= |$)/g, ' ').replace(/\s+/g, ' ').trim()
  const out: Order[] = []
  if (!s) return out
  if (/^(?:please |bitte |ok |no |nein |non |لا )*(?:(?:ups|oops|hoppla|oh) )?(?:undo|take (?:it|that) back|revert|ruckgangig|mach(?:e)? (?:das|es)(?: bitte)? (?:wieder )?ruckgangig|nimm (?:das|es) zuruck|annule[zr]?(?: ca)?|reviens en arriere|تراجع|رجعها|الغ(?:ي|اء)?(?: ذلك| هذا| اخر .*)?$)/u.test(s) || /(?:^| )undo (?:that|it|this|the last)|put (?:it|that) back (?:how|the way|like)|(?:wie|so) (?:es )?vorher|remets? comme avant|(?:last change|letzte (?:anderung|aktion)|derniere? (?:changement|modif\S*)).*(?:back|zuruck|ruckgangig|annul)|(?:annule|reviens sur).*(?:dernier|changement)|رجع\S* اخر|الغ\S* اخر/u.test(s)) return [{ k: 'undo' }]
  if (/\?|؟/.test(text) || ASKS.test(s)) return out
  const not = NOT.test(` ${s} `)
  const gone = not || OUT.test(s)

  // the week
  const days = weekdaysIn(s)
  const morrow = MORROW.test(s)
  const span = /(?:week|woche|semaine|اسبوع)/u.test(s) ? 7 : /(?:month|monat|mois|شهر)/u.test(s) ? 30 : 1
  if (/(?:back|zuruck|retour|rentre\S*) (?:from|aus|vom|von|de|du|des) (?:\S+ ){0,2}(?:holiday|vacation|trip|urlaub|reise|vacances|voyage)|رجعت من (?:ال)?(?:سفر|اجازه|عطله)/u.test(s)) return [{ k: 'here' }]
  if (/(?:^| )off to (?!bed|work|the gym|gym)|dienstreise|business trip|(?:^| )(?:i m|i am|i ll be|be|going) (?:away|travel|on (?:holiday|vacation)|abroad|on a (?:business )?trip)|holiday|vacation|urlaub|verreis|(?:bin|liege) (?:\S+ )?(?:weg|krank|flach)|vacances|en voyage|je pars|مسافر|سفر|اجازه|(?:^| )(?:ال|في |ب)?عطله(?! الاسبوع)(?: |$)|(?:i m|i am|have been|got) (?:sick|ill)|(?:have|got|caught|down with) (?:the flu|a cold|a fever|a bug)|stomach (?:bug|flu)|food poisoning|fieber|im bett|cloue|gastro|angine|(?:^| )la grippe|عيان|دور برد|انفلونزا|حراره عاليه|krank|erkaltet|grippe|je suis malade|مريض/u.test(s) && !/ (?:my|mein|meine|mon|ma) (?:\p{L}+) (?:is|ist|est) /u.test(` ${s} `)) {
    const n = num(s) ?? COUNT.find(([r, k]) => k >= 2 && r.test(s))?.[1] ?? null
    const ill = ILL.test(s)
    out.push({ k: 'away', days: Math.min(60, Math.max(1, Math.round((n ?? 1) * (n === null && span === 1 ? (ill ? 3 : 7) : span)))) })
    return out
  }
  if (/(?:i m|i am) back(?: |$)(?!.*(?:hurt|pain))|(?:healthy|well) again|bin (?:wieder|zuruck)(?: \S+)? (?:da|fit|gesund|zuruck)|bin zuruck|je suis (?:de retour|rentre|gueri)|feel(?:ing)? (?:much |a lot )?(?:better|human again|like myself again|well again)|(?:geht (?:es |s )?mir|fuhl mich) (?:\S+ )?(?:wieder )?(?:besser|gut|fit)|wieder (?:gesund|auf den beinen)|vais mieux|suis (?:remis|retabli)|رجعت (?:من|للتدريب|اتدرب)|تعافيت|تحسنت|صرت (?:احسن|منيح)|خفيت/u.test(s)) return [{ k: 'here' }]
  const joining = /joined|signed up|angemeldet|inscrit|اشتركت/u.test(s)
  if ((days.length || morrow) && !joining) {
    if (gone && (!ONLY.test(s) || (ONCE.test(s) && OUT.test(s)))) out.push(...(days.length && EVER.test(s) ? [{ k: 'on', how: 'drop', days } as const] : (days.length ? days : [0]).slice(0, 2).map((day) => ({ k: 'off', day }) as const)))
    else if (days.length && !(ONCE.test(s) && OUT.test(s)) && (TRAIN.test(s) || CAN.test(s) || ONLY.test(s) || ALSO.test(s))) out.push({ k: 'on', how: ALSO.test(s) && !ONLY.test(s) ? 'add' : 'only', days })
    if (out.length) return out
  }
  const joined = /joined|signed up|member(?:ship)?|angemeldet|mitglied|inscrit|abonnement|اشتركت|عضوي/u.test(s) && /gym|studio|salle|نادي|جيم/u.test(s)
  const place: Place | null = joined ? 'gym' : /(?:\bat|\bto|\bfrom) home|zu ?hause|daheim|a la maison|chez moi|في البيت|في المنزل/u.test(s) ? 'home' : /(?:^| )gym|studio|salle|النادي|الجيم/u.test(s) ? 'gym' : /(?:^| )par[kc](?: |$)|outside|outdoors|draussen|dehors|حديقه|في الخارج/u.test(s) ? 'park' : null
  if (place && /always|from now on|(?:only|just) train|cancel(?:l?ed)? .*(?:gym|membership)|ab jetzt|ab sofort|immer|nur noch|desormais|toujours|dorenavant|a partir de maintenant|maintenant je m entraine toujours|من الان|دائما|بعد اليوم/u.test(s) && (TRAIN.test(s) || s.split(' ').length <= 8)) return [{ k: 'train', place: /cancel|gekundigt|resilie/.test(s) && place === 'gym' ? 'home' : place, also: false }]
  if (place && /(?:joined|signed up|member(?:ship)?|angemeldet|mitglied|inscrit|abonnement|اشتركت|عضوي)/u.test(s) && !not) return [{ k: 'train', place, also: true }]

  // food
  if (/(?:^| )(?:i m|i am|im|now|go(?:ing)?|become|gone|bin|jetzt|werde|lebe|esse|suis|deviens|mange|انا|صرت)(?: |$)/u.test(s) || s.split(' ').length <= 3) {
    if (/(?:vegetari|veggie|vegetar|نباتي).*(?:but|aber|mais|except|ausser|sauf|لكن|بس).*(?:fish|fisch|poisson|سمك)/u.test(s)) out.push({ k: 'eat', diet: 'pescatarian' })
    else if (/vegan|نباتي صرف|نباتي بالكامل/u.test(s)) out.push({ k: 'eat', diet: not ? 'none' : 'vegan' })
    else if (/pescetar|pescatar|pescetarier/u.test(s)) out.push({ k: 'eat', diet: 'pescatarian' })
    else if (/vegetari|veggie|نباتي/u.test(s)) out.push({ k: 'eat', diet: not ? 'none' : 'vegetarian' })
    else if (/halal|حلال/u.test(s)) out.push({ k: 'eat', diet: 'halal' })
  }
  if (/(?:eat|esse|ess) (?:\S+ )?(?:everything|alles)|mange (?:\S+ )?(?:de )?tout(?: |$)|(?:ب|ا|ن)?اكل كل (?:شي|حاجه)/u.test(s)) out.push({ k: 'eat', diet: 'none' })
  const food = AVOIDS.find(([, r]) => r.test(s))
  if (food && !out.length) { if (FOOD_FINE.test(s)) out.push({ k: 'eats', what: food[0] }); else if (NO_FOOD.test(s)) out.push({ k: 'avoid', what: food[0] }); else if (EATS_AGAIN.test(s)) out.push({ k: 'eats', what: food[0] }) }
  const meals = /([345]|three|four|five|drei|vier|funf|trois|quatre|cinq|ثلاث|اربع|خمس) (?:\S+ )?(?:meals|mahlzeiten|repas|وجبات)/u.exec(s)
  if (meals) out.push({ k: 'meals', n: (Number(meals[1]) || COUNT.find(([r]) => r.test(meals[1]))?.[1]) as 3 })
  const fast = /(?:^| )(?:vierzehn|quatorze|fourteen) (?:stunden|heures|hours)|(?:^|\D)14 ?(?:h|std|ساع)/u.test(s) && FASTS.test(s) ? 'h14' : /(?:^| )(?:sechzehn|seize|sixteen) (?:stunden|heures|hours)|(?:^|\D)16 ?(?:h|std|ساع)/u.test(s) && FASTS.test(s) ? 'h16' : /(?:^| )(?:achtzehn|dix huit|eighteen) (?:stunden|heures|hours)|(?:^|\D)18 ?(?:h|std|ساع)/u.test(s) && FASTS.test(s) ? 'h18' : /16 ?[:/]? ?8/.test(s) ? 'h16' : /18 ?[:/]? ?6/.test(s) ? 'h18' : /14 ?[:/]? ?10/.test(s) ? 'h14' : /12 ?[:/]? ?12/.test(s) ? 'h12' : /5 ?[:/] ?2(?!\d)/.test(s) ? 'five_two' : null
  if (NO_FAST.test(s)) out.push({ k: 'fasting', pattern: 'none' })
  else if (/ramadan|رمضان/u.test(s) && !not) out.push({ k: 'fasting', pattern: 'ramadan' })
  else if (fast && (/fast|jeun|صيام|صوم|esspause|intervall|:|\/|intermit/u.test(s) || s.length < 14)) out.push({ k: 'fasting', pattern: fast })
  else if (/intermittent fast|intervallfasten|jeune intermittent|(?:ال)?صيام (?:ال)?متقطع/u.test(s) && !not) out.push({ k: 'fasting', pattern: 'h16' })
  const style = STYLE_WORDS.find(([, r]) => r.test(s))
  if (style && !out.length) out.push({ k: 'style', style: not ? 'balanced' : style[0] })
  if (/done (?:cutting|dieting|losing)|(?:stop|end|quit|cancel) (?:the |my )?(?:weight |fat )?(?:diet|programme|program|weight loss)|(?:diat|abnehmprogramm|programm) (?:beenden|abbrechen|stoppen)|(?:beende|stopp?e?) (?:die |das |meine? )?(?:diat|abnehm|programm)|arrete[zr]? (?:le |mon )?(?:regime|programme)|(?:اوقف|ايقاف|انه) (?:ال)?(?:حميه|رجيم|دايت|برنامج)/u.test(s)) out.push({ k: 'stop_diet' })
  // of two numbers the wish is the one after "to"
  const goal = /(?:(?:down |get |back )?to|auf|(?:descendre|arriver|passer|revenir) a|الي|اوصل ل?) (\d{2,3}(?:[.,]\d)?) ?(kg|kilo\p{L}*|كيلو|كغ|lb|pounds?|pfund)?/u.exec(s) ?? /(\d{2,3}(?:[.,]\d)?) ?(kg|kilo\p{L}*|كيلو|كغ|lb|pounds?|pfund)?/u.exec(s)
  if (goal && /(?:down|up|get|go) to \d|goal|target|ziel|auf \d|objectif|descendre a|arriver a|wunschgewicht|zielgewicht|(?:ideal|dream) weight|(?:want to|wanna|would like to|d like to) weigh|mochte (?:\S+ )?\d+ .*wiegen|(?:veux|voudrais|aimerais) (?:peser|faire)|poids ideal|(?:اريد|بدي|عايز|حابب|ابغي) .*(?:وزن|\d)|هدف|الي \d|اوصل/u.test(s) && (goal[2] || /weight|gewicht|poids|وزن/u.test(s)) && !/push|dumb|hantel|stell|set (?:it|the)|pause|machine|gerat/.test(s)) out.push({ k: 'goal_weight', goal: Math.round(Number(goal[1].replace(',', '.')) * (/lb|pound/.test(goal[2] ?? '') ? 0.45359237 : 1)) })
  const lose = /(?:lose|abnehmen|verlieren|runter|perdre|انقص|اخسر|انزل)/u.test(s) && !out.length ? /(\d{1,2}) ?(kg|kilo\p{L}*|كيلو|كغ|lb|pounds?|pfund)/u.exec(s) : null
  if (lose) out.push({ k: 'goal_weight', goal: Math.round(personOr().basics.weightKg - Number(lose[1]) * (/lb|pound/.test(lose[2]) ? 0.45359237 : /pfund/.test(lose[2]) ? 0.5 : 1)) })
  if (/(?:lose|losing|abnehmen|perdre|maigrir|weight loss|انقاص|نزول|(?:weight|pounds|kilos|gewicht|poids|وزن).*(?:slow|fast|quick|normal|schnell|langsam|vite|rapide|lent|بطي|بسرعه)|abnahme|perte de poids|(?:slow|quick|langsam|schnell|lent|rapid).*(?:weight|gewicht|poids))/u.test(s) && !out.length) { if (/too (?:fast|quick)|zu schnell|trop (?:vite|rapid)|بسرعه كبيره/u.test(s)) out.push({ k: 'pace', pace: 'slow' }); else if (/normal|عادي/u.test(s)) out.push({ k: 'pace', pace: 'normal' }); else if (/slow|langsam|lentement|doucement|بطي|بطء|مهل|ابطا/u.test(s)) out.push({ k: 'pace', pace: 'slow' }); else if (/fast(?!ing)|quick|schnell|vite|rapid|اسرع|بسرعه/u.test(s)) out.push({ k: 'pace', pace: 'fast' }) }

  // times of the day
  const words12 = clockWords(s)
  const clock = /(\d{1,2})(?:[:.h](\d{2}))? ?(am|pm|a m|p m|uhr|h(?![\p{L}])|o clock|صباح|مساء|بعد الظهر|ص(?![\p{L}])|م(?![\p{L}]))?/u.exec(s)
  if (words12 !== null && FIRST.test(s)) out.push({ k: 'first_meal', at: words12 })
  else if (words12 !== null && TRAIN.test(s)) out.push({ k: 'train_at', at: words12 })
  else if (clock && (clock[2] || clock[3] || /(?:^| )(?:at|um|gegen|a|vers|around|الساعه)(?: |$)/u.test(s))) {
    let h = Number(clock[1])
    const pm = /p ?m|مساء|بعد الظهر|م$/u.test(clock[3] ?? '') || /evening|afternoon|tonight|abends|nachmittag|soir|apres midi|مساء/u.test(s)
    if (pm && h < 12) h += 12
    const at = h * 60 + Number(clock[2] ?? 0)
    if (h < 24 && FIRST.test(s)) out.push({ k: 'first_meal', at })
    else if (h < 24 && TRAIN.test(s) && !/min|week|woche|semaine/.test(s)) out.push({ k: 'train_at', at })
  }
  if (!out.length && TRAIN.test(s) && !/today|heute|aujourd|اليوم/u.test(s)) {
    const at = /in the mornings?|morgens|vormittags|le matin|صباحا|الصبح/u.test(s) ? 450 : /at (?:lunch|noon)|mittags|(?:a|le) midi|ظهرا/u.test(s) ? 750 : /in the evenings?|after work|abends|nach der arbeit|le soir|apres le travail|مساء|بعد الدوام/u.test(s) ? 1110 : null
    if (at !== null && !not) out.push({ k: 'train_at', at })
  }

  // what was done and eaten
  const did = /(?:^| )(?:did|went|ran|walked|cycled|swam|rowed|trained|finished|played|bin|war|habe|hab|j ai|je suis alle|ai fait|viens de faire|couru|marche|nage|ركضت|مشيت|سبحت|تدربت|لعبت|جريت|عملت|درت|تمرنت)(?: |$)/u.test(s)
  const mins = /dreiviertelstunde|three quarters of an hour|trois quarts d heure/u.test(s) ? '45' : /anderthalb stunden|an hour and a half|une heure et demie|ساعه ونص/u.test(s) ? '90' : /(?:^| )(?:vingt|twenty|zwanzig) min|عشرين دق/u.test(s) ? '20' : /(?:^| )(?:trente|thirty|dreissig) min|(?:نصف?|نص) ساعه|ثلاثين دق/u.test(s) ? '30' : /(?:^| )(?:quarante|forty|vierzig) min|اربعين دق/u.test(s) ? '40' : /(\d{1,3}) ?(?:min|m(?![\p{L}])|دقيق|دقاي)/u.exec(s)?.[1] ?? (/(?:an|one|eine|une) (?:hour|stunde|heure)|(?:^| )ساعه/u.test(s) ? '60' : /half an hour|halbe stunde|demi heure|نصف? ساعه/u.test(s) ? '30' : null)
  if (did && mins && !/only have|nur noch|hab(?:e)? (?:heute )?nur|ai que/.test(s)) {
    const cardio = /ran|run|walk|jog|cycl|bike|swam|swim|row|hike|cardio|football|soccer|tennis|gejoggt|gelaufen|laufen|joggen|spazier|(?:^| )(?:rad|fahrrad)|geschwommen|gerudert|gewandert|fussball|couru|marche|velo|nage|rame|randonnee|ركض|مشي|سباح|جري|دراج|كره/u.test(s)
    if (cardio || TRAIN.test(s) || /weights|lifted|gewichte|gehoben|hantel\S* gestemmt|kraftraum|eisen|weight room|krafttraining|kraft|muscu|اثقال|حديد/u.test(s)) out.push({ k: 'did', what: cardio ? 'cardio' : 'strength', n: Math.min(300, Math.max(5, Number(mins))) })
  }
  if (!out.length && /(?:^| )(?:ate|had|just eaten|have eaten|finished eating|drank|gefuttert|reingezogen|viens d avaler|viens de (?:boire|manger|finir|prendre)|كليت|واكل|شارب|لسه (?:ماكل|اكل)|gegessen|getrunken|gefruhstuckt|ai mange|ai bu|viens de manger|اكلت|شربت|تناولت)(?: |$)/u.test(s) && !not) { const foods = foodsIn(text); if (foods.length) return [{ k: 'ate', foods }] }

  // about the person
  const called = /(?:call me|my name is|name s|nenn(?:e)? mich|ich heisse|mein name ist|je m appelle|appelle[zs]? moi|mon nom est|نادني|سمني|اسمي)(?: jetzt| maintenant)? ([\p{L}]+(?: [\p{L}]{2,})?)$/u.exec(s)
  if (called) { const raw = text.trim().replace(/[.!]+$/, '').split(/\s+/).slice(-called[1].split(' ').length).join(' '); return [{ k: 'name', name: raw.slice(0, 24) }] }
  // "Anderthalb Minuten Plank": held for how long, in words
  const held = /plank|unterarmstutz|gainage|planche|بلانك/u.test(s) && !not ? /anderthalb min|une minute et demie|(?:a |one )minute and a half|دقيقه ونص/u.test(s) ? 90 : /(?:^| )(?:two|zwei|deux) min|دقيقتين/u.test(s) ? 120 : /(?:^| )(?:three|drei|trois) min|ثلاث دق|تلات دق/u.test(s) ? 180 : /(?:^| )(?:a|one|eine|une) min|(?:^| )دقيقه/u.test(s) ? 60 : null : null
  if (held && /hold|held|can|halte|schaff|tiens|tenir|arrive|بثبت|اثبت|بقدر|اقدر/u.test(s) && !/today|heute|aujourd/.test(s)) out.push({ k: 'best', what: 'plank', n: held })
  const n = held ? null : num(s)
  if (n) {
    if (/(?:i m|i am|ich bin|bin) (?:now |jetzt |heute )?\d\d(?: (?:years|jahre)| ?$)|(?:turned|just turned) \d\d|\d\d (?:geworden|jahre alt)|(?:eu|fete) (?:mes )?\d\d ans|j ai (?:maintenant )?\d\d ans|عمري/u.test(s) && within(n, 14, 90)) out.push({ k: 'age', n: Math.round(n) })
    else if (/(?:i m|i am|tall|height|gross|grosse|mesure|taille|طولي)/u.test(s) && (/\d{3} ?(?:cm)?/.test(s) || /1[.,m]\d\d/.test(s))) { const cm = n < 3 ? Math.round(n * 100) : /1 ?m ?(\d\d)/.test(s) ? 100 + Number(/1 ?m ?(\d\d)/.exec(s)![1]) : Math.round(n); if (within(cm, 130, 220)) out.push({ k: 'height', n: cm }) }
    else if (/resting (?:pulse|heart)|ruhepuls|(?:pouls|frequence) (?:au|de) repos|نبض(?:ي)? (?:في|وقت|عند|اثناء) الراحه|نبض.*راحه/u.test(s) && within(n, 30, 110)) out.push({ k: 'pulse', n })
    else if (/(?:can|manage|hold|tiens|halte|do|schaff|kann|mache|arrive|fais|peux|reussi|اقدر|استطيع|بعمل|اعمل|اودي|بودي)/u.test(s) && !/week|woche|semaine|min(?!.*plank)|today|heute|kg|kilo/.test(s)) {
      const what: keyof Best | null = /push ?up|press ?up|liegestutz|pompes?|ضغط/u.test(s) ? 'push' : /pull ?up|chin ?up|klimmzu|tractions?|عقل/u.test(s) ? 'pull' : /squat|kniebeuge|سكوات|قرفصاء/u.test(s) ? 'squat' : /plank|unterarmstutz|gainage|planche|بلانك/u.test(s) ? 'plank' : null
      if (what) out.push({ k: 'best', what, n: Math.round(what === 'plank' && /min/.test(s) ? n * 60 : n) })
    }
  }
  if (!out.length && !not && /(?:i m|i am|ich bin|bin|je suis|انا) (?:\S+ )?(?:(?:a |an |ein |une? )?(?:total\S* |absolut\S* |complet\S* |blutig\S* |grand\S* )?(?:beginner|newbie|anfanger|debutant)|new to (?:this|training|the gym)|مبتدي|جديد في)/u.test(s)) out.push({ k: 'since', since: 'new' })
  else if (!out.length && /(?:train(?:ed|ing)?|trainiere|entraine|اتدرب|بتمرن).*(?:for years|for ages|seit (?:jahren|\d+ jahren)|depuis (?:des annees|\d+ ans)|منذ سنوات|من سنين)|(?:fait|depuis) (?:des annees|plusieurs annees|longtemps) (?:que je )?(?:fais|m entraine|pratique)?/u.test(s)) out.push({ k: 'since', since: 'years' })
  if (/(?:i m|i am|bin|suis|انا) (?:\S+ ){0,2}(?:pregnant|schwanger|enceinte|حامل)/u.test(s) && !not) return [{ k: 'pregnant' }]

  // the app itself
  const speaks = LANG_WORDS.find(([, r]) => r.test(s))
  if (speaks && (/speak|talk|switch|change|language|answer|sprich|rede|sprache|stell|wechs|antworte|parle|langue|passe|repond|(?:ا|ت)?تكلم|احك|غير|لغه|جاوب/u.test(s) || s.split(' ').length <= 3)) out.push({ k: 'lang', lang: speaks[0] })
  if (/(?:use|in|show|switch|change|zeig|stell|nimm|affiche|passe|utilise|استخدم|غير).*(?:pounds|(?:^| )lbs?(?: |$)|pfund|livres|باوند|رطل)/u.test(s) && !n) out.push({ k: 'units', units: 'lb' })
  else if (/(?:use|in|show|switch|change|zeig|stell|nimm|affiche|passe|utilise|استخدم|غير).*(?:kilos?|(?:^| )kg(?: |$)|kilogramm?e?s?|كيلو)/u.test(s) && !n) out.push({ k: 'units', units: 'kg' })
  if (/(?:less|fewer|no|stop the|weniger|keine|ohne|moins d|sans|اقل|بدون) ?(?:animation|motion|bewegung|movement on the screen|mouvement|حركه في التطبيق|رسوم)|قلل (?:ال)?حرك|reduce (?:the )?(?:motion|animation)|(?:animationen|bewegung) (?:aus|weniger|reduzier)|(?:reduis|coupe|desactive)[zr]? (?:les |toutes les )?animation/u.test(s)) out.push({ k: 'calm', on: true })
  else if (/animation/u.test(s) && /back|all|full|(?:^| )on(?: |$)|wieder|(?:^| )an(?: |$)|alle|reactive|remets?|active|toutes/u.test(s)) out.push({ k: 'calm', on: false })
  if (/(?:stop|turn off|switch off|disable) (?:the )?(?:voice|sound|reading)|(?:stimme|ton|vorlesen) (?:aus|weg|ab)(?: |$)|(?:coupe|arrete|desactive)\S* (?:ta |la |le )?(?:voix|son|lecture)|(?:اوقف|وقف|طفي|سكر|اطفي) (?:ال)?(?:قراءه|صوت|قرا)/u.test(s)) { if (out.length) out.push({ k: 'voice', on: false }); else return [{ k: 'voice', on: false }] }
  else if (/^(?:please |bitte )*(?:mute|be quiet|shut up|stop talking|silence|don t (?:talk|speak)|(?:sei |bitte )?(?:still|leise|ruhig)$|nicht (?:mehr )?(?:reden|sprechen|vorlesen)|stumm|ohne ton|tais toi|taisez vous|(?:ne )?parle[zs]? (?:pas|plus)|coupe[zr]? (?:le son|la voix)|اسكت|بدون صوت|لا تتكلم)|(?:nichts?|nicht mehr|kein\S*|aufhoren) (?:\S+ ){0,3}(?:vor(?:zu)?lesen|sprechen|reden)|(?:stop|don t|no more|quit) (?:\S+ )?(?:reading|read)|(?:arrete|ne) .*(?:lire|lis|lisez)|(?:لا|بلا|وقف|بطل) (?:\S+ )?(?:ت)?(?:قرا|حكي|كلام)|voice off|ton aus|stimme aus/u.test(s)) return [{ k: 'voice', on: false }]
  if (/unmute|voice on|sound on|read (?:it |the answers )?(?:aloud|out)|talk to me again|ton an|stimme an|sprich (?:wieder )?mit mir|vorlesen$|remets? le son|(?:reactive|remet|active)\S* (?:la |le )?(?:voix|son)|avec la voix|lis a voix haute|شغل الصوت|تكلم معي/u.test(s)) return [{ k: 'voice', on: true }]
  if (!out.length && /^(?:ok |okay |please |bitte |yes |ja |oui |yalla |يلا |coach )*(?:right )?(?:let ?s (?:go|start|train|do it|get (?:going|started|cracking|to work|moving))|start(?: (?:the |my )?(?:workout|training|session|now))?|begin|los(?: geht s)?|starte?(?: (?:das |mein )?training)?|fang(?:en wir)? an|leg(?:en wir)? los|on (?:y va|commence)|c est parti(?: on (?:y va|commence))?|commence[zr]?(?: (?:la |ma )?seance)?|allons y|ابدا|ابدئي|لنبدا|يلا(?: (?:نبدا|نبلش))?|نبلش|نبدا)(?: (?:now|jetzt|maintenant|الان|the workout|training|التمرين|التدريب))?$/u.test(s)) return [{ k: 'start' }]
  if (!out.length && OPEN.test(s)) { const page = PAGE_WORDS.find(([, r]) => r.test(s)); if (page) return [{ k: 'open', page: page[0] }] }
  return out.slice(0, 3)
}

// ---------------------------------------------------------------- doing it

const AIM_GOAL = { fat: 'lose_fat', muscle: 'build_muscle' } as const
/** The food side of the person. It is made from what is known already, so nobody is asked twice. */
export function foodProfile(part: Partial<Profile> = {}): Profile {
  const f = loadFuel()
  const p = personOr()
  const goal = AIM_GOAL[p.aims[0] as 'fat'] ?? AIM_GOAL[p.aims[1] as 'fat'] ?? 'maintain'
  const light = p.basics.weightKg <= leastKg(p.basics.heightCm)
  const made: Profile = f.profile ?? { ...p.basics, activity: 'light', trainingDays: p.days.length, goal: goal === 'lose_fat' && (light || p.basics.age < 18) ? 'maintain' : goal, pace: 'normal', diet: 'none', avoid: [], mealsPerDay: 4 }
  const next = { ...made, ...part }
  if (JSON.stringify(next) !== JSON.stringify(f.profile)) { const { planFor: _, ...rest } = f; saveFuel({ ...rest, profile: next, plan: null }) }
  return next
}

/** When the aim changes, what is eaten follows, unless a programme already decides that. */
export function followAim(): void {
  if (diet.get()) return
  const p = personOr()
  const goal = AIM_GOAL[p.aims[0] as 'fat'] ?? 'maintain'
  foodProfile({ goal: goal === 'lose_fat' && (p.basics.age < 18 || p.basics.weightKg <= leastKg(p.basics.heightCm)) ? 'maintain' : goal })
}

/** Carries one order out. What it could not do as asked, it says. */
export function carry(o: Order, now = Date.now()): Note | null {
  const p = person() ?? personOr()
  const today = dayStart(now)
  switch (o.k) {
    case 'on': {
      const next = o.how === 'only' ? o.days : o.how === 'add' ? [...p.days, ...o.days] : p.days.filter((d) => !o.days.includes(d))
      if (!next.length) return { k: 'last_day' }
      change({ days: [...new Set(next)].sort((a, b) => a - b) })
      return null
    }
    case 'off': { const wd = weekday(now); change({ off: [...p.off, addDays(today, o.day ? (o.day - wd + 7) % 7 : 1)] }); return null }
    case 'away': change({ off: [...new Set([...p.off, ...Array.from({ length: o.days }, (_, i) => addDays(today, i))])] }); return null
    case 'here': change({ off: p.off.filter((x) => x < today) }); if (own.get()?.focus === 'rest') own.set(null); return null
    case 'train': change({ places: o.also ? [...new Set([...p.places, o.place])] : [o.place] }); return null
    case 'never': change({ never: [...new Set([...p.never, o.id])] }); return null
    case 'allow': change({ never: p.never.filter((x) => x !== o.id) }); return null
    case 'swap': { const mine = own.get(); setOwn({ skip: [...new Set([...(mine && mine.day === today ? mine.skip ?? [] : []), o.id])] }, now); return null }
    case 'eat': foodProfile({ diet: o.diet }); return null
    case 'avoid': { const f = foodProfile(); foodProfile({ avoid: [...new Set([...f.avoid, o.what])] }); return null }
    case 'eats': { const f = foodProfile(); foodProfile({ avoid: f.avoid.filter((x) => x !== o.what) }); return null }
    case 'meals': foodProfile({ mealsPerDay: o.n }); return null
    case 'pace': foodProfile({ pace: o.pace }); return null
    case 'style': case 'fasting': case 'first_meal': {
      const d = diet.get()
      if (!d) return { k: 'need_programme' }
      const g = gate(foodProfile(), d.health)
      if ((o.k === 'style' && !g.styles.includes(o.style)) || (o.k === 'fasting' && !g.patterns.includes(o.pattern))) return { k: 'not_for_you' }
      diet.set(o.k === 'style' ? { ...d, style: o.style } : o.k === 'fasting' ? { ...d, pattern: o.pattern } : { ...d, open: Math.min(960, Math.max(300, o.at)) })
      return null
    }
    case 'train_at': { change({ trainAt: o.at }); const d = diet.get(); if (d) diet.set({ ...d, trainAt: o.at }); return null }
    case 'goal_weight': {
      const least = leastKg(p.basics.heightCm)
      if (o.goal >= p.basics.weightKg) { foodProfile({ goal: 'build_muscle' }); return null }
      if (o.goal < least) return { k: 'least', kg: least }
      const d = diet.get()
      if (!d) return { k: 'need_programme' }
      diet.set({ ...d, goalKg: o.goal, reachedAt: null })
      return null
    }
    case 'stop_diet': diet.set(null); return null
    case 'lang': setSetting('lang', o.lang); return null
    case 'units': setSetting('units', o.units); return null
    case 'calm': setSetting('motion', (o.on ? 'reduced' : 'full') satisfies Settings['motion']); return null
    case 'voice': memory.set((m) => ({ ...m, voice: o.on })); return null
    case 'name': change({ name: o.name }); return null
    case 'age': change({ basics: { ...p.basics, age: o.n } }); return null
    case 'height': change({ basics: { ...p.basics, heightCm: o.n } }); return null
    case 'pulse': change({ pulse: o.n }); return null
    case 'since': change({ since: o.since }); return null
    case 'best': change({ best: { ...p.best, [o.what]: o.n } }); return null
    case 'pregnant': { change({ care: true }); const d = diet.get(); if (d) diet.set(null); if (loadFuel().profile) foodProfile({ goal: 'maintain' }); return { k: 'pregnant' } }
    case 'did': note({ at: now, kind: o.what === 'cardio' ? 'cardio' : 'gym', ...(o.what === 'strength' ? { focus: 'full' } : {}), minutes: o.n, kcal: Math.round(kcalOf(o.what === 'cardio' ? 7 : 3.8, o.n * 60, p.basics.weightKg)), items: [] }); return null
    case 'ate': {
      foodProfile()
      const f = loadFuel(), key = dateKey(new Date(now)), day = f.logs[key] ?? { entries: [], done: [] }
      let entries = day.entries
      for (const x of o.foods) { const food = FOODS.find((y) => y.id === x.id); if (food) entries = addEntry(entries, food, x.grams, { meal: slotForHour(new Date(now).getHours()), time: new Date(now).toISOString() }) }
      saveFuel({ ...f, logs: { ...f.logs, [key]: { ...day, entries } } })
      return null
    }
    case 'start': case 'undo': case 'open': return null
  }
}
/** Whether something is a thing the coach can put into a session. */
export const inSessions = (id: string): boolean => hasMove(id) || isWeighted(id) || LIFTS.some((m) => m.demo!.on === id)
export { weigh }
