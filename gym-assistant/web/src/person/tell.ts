/**
 * "Tell your coach": one sentence, typed or spoken, turned into changes to the profile or to
 * today. Key words in four languages; what was understood is always shown before it counts.
 */
import { load as loadFuel } from '../screens/fuel/store'
import { carry, followAim, type Note, type Order, orders, weigh } from './orders'
import { plain } from './plain'
import type { Need } from '../moves/types'
import { hasMove } from '../moves/list'
import type { SkillId } from '../moves/ladders'
import type { BodyPart } from '../train/machines'
import type { Aim, Person, Place } from './person'
import { change, GEAR, person, personOr } from './person'
import { type DayFocus, setOwn } from './week'

export type Wish =
  | { k: 'sore' | 'fine'; part: BodyPart } | { k: 'minutes_today' | 'minutes'; n: number } | { k: 'place'; place: Place } | { k: 'have' | 'havenot'; thing: Need }
  | { k: 'tired' } | { k: 'rest' } | { k: 'focus'; focus: DayFocus } | { k: 'days'; n: number } | { k: 'quiet' } | { k: 'loud' } | { k: 'weight'; kg: number } | { k: 'aim'; aim: Aim } | { k: 'skill'; skill: SkillId }
  | Order

export { plain }
const any = (words: string): RegExp => new RegExp(`(?:^|[^\\p{L}])(?:${words})`, 'u')

const PART: ReadonlyArray<[BodyPart, RegExp]> = [
  ['wrist', any('wrist|handgelenk|poignet|معصم|رسغ')], ['ankle', any('ankle|sprunggelenk|knochel|cheville|كاحل')], ['knee', any('knee|knie|genou|ركب')],
  ['shoulder', any('shoulder|schulter|epaule|كتف')], ['elbow', any('elbow|ellbogen|ellenbogen|coude|مرفق|كوع')], ['neck', any('neck|nacken|hals|cou(?![a-z])|nuque|رقب|عنق')],
  ['hip', any('hip|hufte|hanche|ورك|حوض')], ['back', any('back(?! to)|rucken|kreuz|dos(?![a-z])|ظهر')],
]
// Arabic words take their article and "my" on the front and back, so those are looked for without a word start.
const ar = (words: string): RegExp => new RegExp(words, 'u')
const PART_AR: ReadonlyArray<[BodyPart, RegExp]> = [['knee', ar('ركب')], ['shoulder', ar('كتف')], ['back', ar('ظهر|ضهر')], ['wrist', ar('معصم|رسغ')], ['neck', ar('رقب')], ['elbow', ar('مرفق|كوع')], ['hip', ar('ورك')], ['ankle', ar('كاحل')]]
const HURT = /hurt|pain|sore|(?:^| |back|head|tooth|shoulder)ach(?:e|es|ing|y)(?![a-z])|weh(?!r)|schmerz|zwick|zwack|gereizt|entzundet|killing me|dodgy|(?:bad|dicky|bum|busted) (?:knee|back|shoulder|elbow|wrist|neck|hip|ankle)|mal (?:au|a la|aux)|douleur|fait mal|ولمن|تولم|يولم|الم(?![\u0600-\u06ff]{2})|وجع|واجع|يوجع|يعور|يعور?ني/u
const FINE = /(?:fine|better|okay|ok|good) again|no longer hurt|(?:is|feels|s) (?:\w+ )?(?:fine|ok|okay|good)(?: now)?$|doesn t hurt|not hurt|stopped hurting|wieder gut|wieder okay|nicht mehr weh|tut nicht|va mieux|plus mal|ne fait plus|لم يعد|تحسن|كويس|منيح|مبقاش|ما ?بقاش|ما عاد|معاد|بطل(?:ت)? (?:ي|ت)وجع|راح الالم|لا (?:ي|ت)ولم/u
const GEAR_WORDS: ReadonlyArray<[Need, RegExp]> = [
  ['bar', any('pull ?up bar|chin ?up bar|klimmzugstange|turstange|barre de traction|barre fixe')], ['rope', any('(?:skipping|jump) ?rope|springseil|seil|corde')], ['band', any('(?:resistance )?bands?(?![a-z])|theraband|widerstandsband|elastique|bande')],
  ['dumbbells', any('dumb ?bells?|hantel|kurzhantel|halteres?')], ['backpack', any('back ?pack|rucksack|sac a dos')], ['parallettes', any('parallettes?|liegestutzgriff|minibarren')], ['rings', any('rings?(?![a-z])|ringe|anneaux')],
]
const GEAR_AR: ReadonlyArray<[Need, RegExp]> = [['bar', ar('عقله|بار')], ['band', ar('مطاط')], ['rope', ar('حبل')], ['dumbbells', ar('دمبل|دنبل|اثقال')], ['backpack', ar('حقيبه|شنطه')], ['rings', ar('حلقات')]]
/** Every joint and every piece of equipment that is named, whatever is said about it. */
export const partsIn = (text: string): BodyPart[] => { const s = plain(text); return [...new Set([...PART, ...PART_AR].filter(([, r]) => r.test(s)).map(([p]) => p))] }
export const hurts = (text: string): boolean => { const s = plain(text); return HURT.test(s) && !FINE.test(s) }
const LOST = /(?:sold|lost|broke|don t have|no longer have|no more|gave away|without)|verkauft|kaputt|kein[e]?[nr]? |habe? (?:\S+ )?nicht mehr|(?:hab|habe) ich nicht mehr|vendu|casse|perdu|n ai plus|je n ai pas|pas de |craqu|(?:l|les) ai plus|ai plus (?:mon|ma|mes|d)|لم يعد (?:لدي|عندي)|gerissen|weggegeben|snapped|ما ?عاد عندي|معدش عندي|عطيت|بعت|انكسر|ليس عندي|ما عندي|لا املك/u
const OWN = /(?:have|got|installed|mounted|angebracht|aufgehangt|installe|ركبت|جبت|bought|own|new)|hab|gekauft|besorgt|neu|ai achete|j ai|nouve|اشتريت|عندي|املك|لدي/u
const ALWAYS = /always|every|per session|each (?:time|session)|from now|immer|jedes|ab jetzt|ab sofort|kunftig|pro (?:training|einheit|session)|toujours|chaque|par seance|desormais|dorenavant|a partir de maintenant|دائم|كل |من الان/u
const NUMBER: ReadonlyArray<[RegExp, number]> = [
  [any('half an hour|halbe stunde|demi ?-?heure'), 30], [ar('(?:نصف?|نص) ساعه'), 30], [ar('ثلث ساعه|تلت ساعه'), 20], [ar('ربع ساعه'), 15], [any('three quarters of an hour|dreiviertel ?stunde|trois quarts d heure'), 45], [any('(?:quarter of an hour|viertel ?stunde|quart d heure)'), 15], [any('an hour|one hour|eine stunde|une heure'), 60], [ar('ساعه'), 60],
  [ar('خمس(?:ه)? واربعين'), 45], [ar('عشرين'), 20], [ar('ثلاثين|تلاتين'), 30], [ar('اربعين'), 40], [ar('خمس(?:ه|ت)? ?عشر?'), 15], [ar('عشر(?:ه)? (?:دقا|دقي)'), 10],
  [any('ten|zehn|dix(?![a-z-])'), 10], [any('fifteen|funfzehn|quinze'), 15], [any('twenty|zwanzig|vingt'), 20], [any('thirty|dreissig|trente'), 30], [any('forty|vierzig|quarante'), 40],
]
const DAY_NUMBER: ReadonlyArray<[RegExp, number]> = [[any('two|twice|zwei(?:mal)?|deux'), 2], [any('three|drei(?:mal)?|trois'), 3], [any('four|vier(?:mal)?|quatre'), 4], [any('five|funf(?:mal)?|cinq'), 5], [any('six|sechs(?:mal)?'), 6], [/يومين|مرتين/u, 2], [/ثلاث|تلات|تلت/u, 3], [/اربع/u, 4], [/خمس/u, 5]]
const number = (s: string): number | null => { const m = /(\d+(?:[.,]\d+)?)/.exec(s); return m ? Number(m[1].replace(',', '.')) : null }
export const SKILL_WORDS: ReadonlyArray<[SkillId, RegExp]> = [
  ['handstand', /handstand|appui renverse|equilibre sur les mains|الوقوف (?:علي|عل?)? ?(?:ال)?(?:يدين|ايدين|ايدي)|هاند ?ستاند/u], ['muscle_up', /muscle ?-?up|ماسل/u], ['front_lever', /front ?-?lever|planche avant|فرونت/u], ['back_lever', /back ?-?lever|باك ليفر/u],
  ['full_planche', /planche|بلانش/u], ['l_sit', /l ?-?sit|جلسه l/u], ['human_flag', /human flag|menschliche (?:fahne|flagge)|drapeau|العلم/u], ['dragon_flag', /dragon ?-?flag/u], ['pistol_squat', /pistol|einbeinige kniebeuge|squat sur une jambe/u], ['one_arm_push_up', /one ?-?arm(?:ed)? push|einarmige[nr]? liegestutz|pompe (?:a|sur) un bras/u],
]

/** What can be said along with an order for the week, the food or the app. */
const ALONG: ReadonlyArray<Wish['k']> = ['sore', 'fine', 'minutes', 'tired']
export function listen(text: string): Wish[] {
  const whole = heard(text)
  // "I'm vegetarian now and I can't train tomorrow" is two sentences. Only if each part says something.
  if (/[?؟]/.test(text)) return whole
  // The Arabic "and" is glued to its word, and many words begin with that letter: cut there only if the rest does not do.
  for (const cut of [CUT, CUT_AR]) { const all = apart(text.split(cut), whole); if (all) return all }
  return whole
}
const CUT = /[,;.!،؛]\s+|\s(?:and|und|et|sowie|also|plus|but|aber|mais|dafür|par contre|بس|لكن)\s|\s?:\s+/u
const CUT_AR = new RegExp(`${CUT.source}|\\sو(?=\\p{L}{3,})`, 'u')
function apart(cut: string[], whole: Wish[]): Wish[] | null {
  const parts = cut.filter((x) => x.trim().length > 3)
  if (parts.length < 2 || parts.length > 4) return null
  const each = parts.map(heard)
  // "I moved house: no more jumping, and from now on I train at home": the first part may only lead in.
  if (each.slice(1).some((x) => !x.length) || each.filter((x) => x.length).length < 2) return null
  const all = each.flat().filter((w, i, a) => a.findIndex((x) => JSON.stringify(x) === JSON.stringify(w)) === i)
  return new Set(all.map((w) => w.k)).size > new Set(whole.map((w) => w.k)).size ? all.slice(0, 4) : null
}
function heard(text: string): Wish[] {
  const o = orders(text)
  const about = today(text)
  return o.length ? [...o, ...about.filter((w) => ALONG.includes(w.k) && !(w.k === 'tired' && o.some((x) => x.k === 'away')))].slice(0, 4) : about
}

function today(text: string): Wish[] {
  const s = plain(text)
  const out: Wish[] = []
  if (!s) return out
  const part = PART.find(([, r]) => r.test(s)) ?? PART_AR.find(([, r]) => r.test(s))
  if (part) { if (FINE.test(s)) out.push({ k: 'fine', part: part[0] }); else if (HURT.test(s)) out.push({ k: 'sore', part: part[0] }) }

  const hurt = out.length > 0
  const kilos = /(\d+(?:[.,]\d+)?) ?(?:kg|kilo|كيلو|كغ|lb|pound|pfund|livres)/u.exec(s)
  if (kilos && /weigh|(?:^| )wieg|gewicht|pese|poids|وزن/u.test(s) && !/dumb|hantel|halt/.test(s)) {
    const n = Number(kilos[1].replace(',', '.')) * (/lb|pound/.test(kilos[0]) ? 0.45359237 : 1)
    if (n >= 35 && n <= 220) out.push({ k: 'weight', kg: Math.round(n * 10) / 10 })
  }
  const minutes = /plank|unterarmstutz|gainage|planche|بلانك|fast|jeun|صيام|صوم|وجبه|meal|repas|mahlzeit|الساعه/u.test(s) && !/session|training|workout|einheit|seance|entrain|تمرين|حصه/u.test(s) ? undefined : /min|دقيق|دقاي/u.test(s) ? number(s) ?? NUMBER.find(([r]) => r.test(s))?.[1] : /hour|stunde|heure|ساع/u.test(s) ? NUMBER.slice(0, 8).find(([r]) => r.test(s))?.[1] : undefined
  if (minutes && minutes >= 5 && minutes <= 120) out.push({ k: /today|tonight|heute|aujourd|ce soir|اليوم/u.test(s) || !ALWAYS.test(s) ? 'minutes_today' : 'minutes', n: Math.min(90, Math.max(10, minutes)) })

  const gear = GEAR_WORDS.find(([, r]) => r.test(s)) ?? GEAR_AR.find(([, r]) => r.test(s))
  if (gear) { if (LOST.test(s)) out.push({ k: 'havenot', thing: gear[0] }); else if (OWN.test(s)) out.push({ k: 'have', thing: gear[0] }) }

  if (/(?:\bat|\bto) home|zu ?hause|daheim|a la maison|chez moi|في البيت|في المنزل/u.test(s)) out.push({ k: 'place', place: 'home' })
  else if (/(?:at|in|to) the gym|im (?:gym|studio|fitness)|ins (?:gym|studio|fitness)|fitnessstudio|salle|في النادي|في الجيم|النادي|الجيم/u.test(s)) out.push({ k: 'place', place: 'gym' })
  else if (/park|outside|outdoors|draussen|dehors|exterieur|حديقه|في الخارج|الهواء الطلق/u.test(s)) out.push({ k: 'place', place: 'park' })

  const week = /(?:days?|times|x|mal|tage?n?|jours?|fois|sessions?|workouts?|trainings?|einheiten|seances?|entrainements?|ايام|مرات|حصص|تمارين)(?: \w+)? (?:a|per|die|pro|in der|par) (?:week|woche|semaine)|(?:days|times) a week|(?:في|بال) ?اسبوع|في الاسبوع|tage?n? (?:die|pro) woche/u.test(s)
  if (week) { const n = number(s) ?? DAY_NUMBER.find(([r]) => r.test(s))?.[1]; if (n && n >= 1 && n <= 7) out.push({ k: 'days', n }) }

  const skill = SKILL_WORDS.find(([, r]) => r.test(s))
  if (skill && !/\d+ ?(?:s(?: |$)|sec|sek|ثاني|ثواني)/u.test(s)) out.push({ k: 'skill', skill: skill[0] })
  else if (/(?:lose|burn).*(?:weight|fat)|abnehmen|fett (?:verlieren|verbrennen)|perdre.*(?:poids|gras)|maigrir|انقص|خسار|حرق الدهون|انحف/u.test(s)) out.push({ k: 'aim', aim: 'fat' })
  else if (/(?:build|gain|more) muscle|muskel(?:n)? (?:auf|zu)|muskelaufbau|prendre du muscle|عضل/u.test(s) && !hurt) out.push({ k: 'aim', aim: 'muscle' })
  else if (/(?:get|be|become) stronger|starker werden|mehr kraft|kraft aufbau|plus fort|gagner en force|اقوي/u.test(s)) out.push({ k: 'aim', aim: 'strength' })
  else if (/stamina|endurance|ausdauer|لياق|تحمل/u.test(s)) out.push({ k: 'aim', aim: 'endurance' })

  if (/(?:jump\S*|noise|loud|spring\S*|hupf\S*|laut|saut\S*|bruit|(?:ال)?قفز|(?:ال)?نط) .*(?:ok(?:ay)?|fine|allowed|again|wieder|geht|darf|erlaubt|possible|genant|عادي|مسموح|ممكن)|(?:can|darf|peux|kann) .*(?:jump|spring|saut)|neighbo\S* (?:moved|gone|left)|nachbar\S* .*(?:ausgezogen|weg)|voisin\S* .*(?:partis?|demenage)/u.test(s) && !/(?:can ?t|can not|not|no|nicht|kein\S*|pas|plus|لا|ما|مش) (?:\S+ )?(?:jump|spring|saut|قفز|ok|allowed)|jump(?:ing)? (?:jack|rope)|springseil|corde/u.test(s)) out.push({ k: 'loud' })
  else if (/no jump|(?:keine?|ohne|no|pas de|plus de|sans) (?:\S+ )?(?:sprung|spring|hupf|jump|saut)|quiet|neighbo|not jump|ohne springen|nicht springen|nachbar|leise|sans saut|voisin|silenc|بدون قفز|لا قفز|جيران|هدوء/u.test(s)) out.push({ k: 'quiet' })
  if (out.every((w) => w.k === 'place' || w.k === 'minutes_today' || w.k === 'weight') || /tired|exhaust|shattered|platt(?: |$)|slept (?:badly|bad|terribl|awful|like (?:garbage|crap|shit))|bad night|mude|erschopft|schlecht geschlafen|fatigue|creve(?:e|s)?(?![a-z])|mal dormi|متعب|تعبان|مرهق|لم انم/u.test(s)) {
    if (/tired|exhaust|slept (?:badly|bad|terribl|awful|like (?:garbage|crap|shit))|bad night|no energy|mude|erschopft|kaputt|schlecht geschlafen|fatigue|epuise|creve(?:e|s)?(?![a-z])|shattered|platt(?: |$)|mal dormi|متعب|تعبان|مرهق|لم انم/u.test(s)) out.push({ k: 'tired' })
    else if (/no training|not train|can t train|rest day|day off|kein training|nicht trainieren|pause heute|(?:mach|mache) (?:ich )?pause|ruhetag|pas m entrainer|pas d entrainement|repos|لن اتدرب|لا تدريب|راحه|يوم عطله/u.test(s)) out.push({ k: 'rest' })
    else if (/\blegs?\b|beine|jambes|ساق|رجل/u.test(s)) out.push({ k: 'focus', focus: 'lower' })
    else if (/lower body|unterkorper|bas du corps|الجزء السفلي/u.test(s)) out.push({ k: 'focus', focus: 'lower' })
    else if (/upper body|oberkorper|haut du corps|الجزء العلوي/u.test(s)) out.push({ k: 'focus', focus: 'upper' })
    else if (/cardio|(?:^| )run(?:ning)?(?![a-z])|jog|(?:^| )lauf|courir|course|كارديو|اجري|الجري|ركض/u.test(s)) out.push({ k: 'focus', focus: 'cardio_easy' })
    else if (/\babs\b|\bcore\b|bauch|abdos|بطن/u.test(s)) out.push({ k: 'focus', focus: 'core' })
    else if (/whole body|full body|ganzkorper|ganzer korper|tout le corps|الجسم كله/u.test(s)) out.push({ k: 'focus', focus: 'full' })
  }
  return out.slice(0, 4)
}

const SPREAD: Readonly<Record<number, readonly number[]>> = { 1: [3], 2: [2, 5], 3: [1, 3, 5], 4: [1, 2, 4, 5], 5: [1, 2, 3, 5, 6], 6: [1, 2, 3, 4, 5, 6], 7: [1, 2, 3, 4, 5, 6, 7] }
/** Days spread over the week, keeping the ones that are already used. */
export function spread(n: number, now: readonly number[]): number[] {
  if (now.length === n) return [...now]
  if (now.length > n) return [...now].slice(0, n)
  const out = [...now]
  for (const d of [...SPREAD[n], 1, 2, 3, 4, 5, 6, 7]) { if (out.length >= n) break; if (!out.includes(d)) out.push(d) }
  return out.sort((a, b) => a - b)
}

export interface Told { of: Wish; note: Note }
/** Carries wishes out; what could not be done as asked comes back. */
export function carryOut(wishes: readonly Wish[]): Told[] {
  const notes: Told[] = []
  for (const w of wishes) {
    const p: Person = person() ?? personOr()
    switch (w.k) {
      case 'sore': change({ sore: [...new Set([...p.sore, w.part])] }); break
      case 'fine': change({ sore: p.sore.filter((x) => x !== w.part) }); break
      case 'minutes_today': setOwn({ minutes: w.n }); break
      case 'minutes': change({ minutes: w.n }); break
      case 'place': setOwn({ place: w.place }); break
      case 'have': if (GEAR.includes(w.thing)) change({ gear: [...new Set([...p.gear, w.thing])] }); break
      case 'havenot': change({ gear: p.gear.filter((x) => x !== w.thing) }); break
      case 'tired': setOwn({ focus: 'light' }); break
      case 'rest': setOwn({ focus: 'rest' }); break
      case 'focus': setOwn({ focus: w.focus }); break
      case 'days': change({ days: spread(w.n, p.days) }); break
      case 'quiet': change({ quiet: true }); break
      case 'loud': change({ quiet: false }); break
      case 'weight': change({ basics: { ...p.basics, weightKg: w.kg } }); weigh(w.kg); break
      case 'aim': change({ aims: [w.aim, ...p.aims.filter((a) => a !== w.aim)].slice(0, 2) }); if ((w.aim === 'fat' || w.aim === 'muscle') && loadFuel().profile) followAim(); break
      case 'skill': if (hasMove(w.skill)) change({ skill: w.skill, aims: p.aims.includes('skills') ? p.aims : (['skills', ...p.aims].slice(0, 2) as Aim[]) }); break
      default: { const n = carry(w); if (n) notes.push({ of: w, note: n }) }
    }
  }
  return notes
}
