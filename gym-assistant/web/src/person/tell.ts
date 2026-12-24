/**
 * "Tell your coach": one sentence, typed or spoken, turned into changes to the profile or to
 * today. Key words in four languages; what was understood is always shown before it counts.
 */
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

/** Lower case, without accents and Arabic vowel signs, one form of each Arabic letter, Western digits. */
export const plain = (s: string): string => s.toLowerCase().normalize('NFKD').replace(/[\u0300-\u036f\u064b-\u0655\u0640]/g, '').replace(/ß/g, 'ss').replace(/œ/g, 'oe').replace(/[أإآ]/g, 'ا').replace(/ى/g, 'ي').replace(/ة/g, 'ه').replace(/[٠-٩]/g, (d) => String(d.charCodeAt(0) - 0x660)).replace(/[’'`-]/g, ' ').replace(/\s+/g, ' ').trim()
const any = (words: string): RegExp => new RegExp(`(?:^|[^\\p{L}])(?:${words})`, 'u')

const PART: ReadonlyArray<[BodyPart, RegExp]> = [
  ['wrist', any('wrist|handgelenk|poignet|معصم|رسغ')], ['ankle', any('ankle|sprunggelenk|knochel|cheville|كاحل')], ['knee', any('knee|knie|genou|ركب')],
  ['shoulder', any('shoulder|schulter|epaule|كتف')], ['elbow', any('elbow|ellbogen|ellenbogen|coude|مرفق|كوع')], ['neck', any('neck|nacken|hals|cou(?![a-z])|nuque|رقب|عنق')],
  ['hip', any('hip|hufte|hanche|ورك|حوض')], ['back', any('back(?! to)|rucken|kreuz|dos(?![a-z])|ظهر')],
]
// Arabic words take their article and "my" on the front and back, so those are looked for without a word start.
const ar = (words: string): RegExp => new RegExp(words, 'u')
const PART_AR: ReadonlyArray<[BodyPart, RegExp]> = [['knee', ar('ركب')], ['shoulder', ar('كتف')], ['back', ar('ظهر')], ['wrist', ar('معصم|رسغ')], ['neck', ar('رقب')], ['elbow', ar('مرفق|كوع')], ['hip', ar('ورك')], ['ankle', ar('كاحل')]]
const HURT = /hurt|pain|sore|(?:^| |back|head|tooth|shoulder)ach(?:e|es|ing|y)(?![a-z])|weh(?!r)|schmerz|zwick|zwack|gereizt|entzundet|killing me|dodgy|(?:bad|dicky|bum|busted) (?:knee|back|shoulder|elbow|wrist|neck|hip|ankle)|mal (?:au|a la|aux)|douleur|fait mal|ولمن|تولم|يولم|الم(?![\u0600-\u06ff]{2})|وجع|يوجع|يعور|يعور?ني/u
const FINE = /(?:fine|better|okay|ok|good) again|no longer hurt|doesn t hurt|not hurt|stopped hurting|wieder gut|wieder okay|nicht mehr weh|tut nicht|va mieux|plus mal|ne fait plus|لم يعد|تحسن|مبقاش|ما ?بقاش|ما عاد|معاد|بطل(?:ت)? (?:ي|ت)وجع|راح الالم|لا (?:ي|ت)ولم/u
const GEAR_WORDS: ReadonlyArray<[Need, RegExp]> = [
  ['bar', any('pull ?up bar|chin ?up bar|klimmzugstange|turstange|barre de traction|barre fixe')], ['rope', any('(?:skipping|jump) ?rope|springseil|seil|corde')], ['band', any('(?:resistance )?bands?(?![a-z])|theraband|widerstandsband|elastique|bande')],
  ['dumbbells', any('dumb ?bells?|hantel|kurzhantel|halteres?')], ['backpack', any('back ?pack|rucksack|sac a dos')], ['parallettes', any('parallettes?|liegestutzgriff|minibarren')], ['rings', any('rings?(?![a-z])|ringe|anneaux')],
]
const GEAR_AR: ReadonlyArray<[Need, RegExp]> = [['bar', ar('عقله|بار')], ['rope', ar('حبل')], ['band', ar('مطاط')], ['dumbbells', ar('دمبل|دنبل|اثقال')], ['backpack', ar('حقيبه|شنطه')], ['rings', ar('حلقات')]]
/** Every joint and every piece of equipment that is named, whatever is said about it. */
export const partsIn = (text: string): BodyPart[] => { const s = plain(text); return [...new Set([...PART, ...PART_AR].filter(([, r]) => r.test(s)).map(([p]) => p))] }
export const hurts = (text: string): boolean => { const s = plain(text); return HURT.test(s) && !FINE.test(s) }
const LOST = /(?:sold|lost|broke|don t have|no longer have|no more|gave away|without)|verkauft|kaputt|kein[e]?[nr]? |habe? nicht mehr|vendu|casse|perdu|n ai plus|je n ai pas|pas de |بعت|انكسر|ليس عندي|ما عندي|لا املك/u
const OWN = /(?:have|got|bought|own|new)|hab|gekauft|besorgt|neu|ai achete|j ai|nouve|اشتريت|عندي|املك|لدي/u
const TODAY = /today|now|this time|tonight|heute|jetzt|aujourd|maintenant|ce soir|اليوم|الان|only|just|nur|seulement|juste|que |فقط/u
const NUMBER: ReadonlyArray<[RegExp, number]> = [
  [any('half an hour|halbe stunde|demi ?-?heure'), 30], [ar('نصف? ساعه'), 30], [ar('ثلث ساعه|تلت ساعه'), 20], [ar('ربع ساعه'), 15], [any('three quarters of an hour|dreiviertel ?stunde|trois quarts d heure'), 45], [any('(?:quarter of an hour|viertel ?stunde|quart d heure)'), 15], [any('an hour|one hour|eine stunde|une heure'), 60], [ar('ساعه'), 60],
  [any('ten|zehn|dix(?![a-z-])'), 10], [any('fifteen|funfzehn|quinze'), 15], [any('twenty|zwanzig|vingt'), 20], [any('thirty|dreissig|trente'), 30], [any('forty|vierzig|quarante'), 40],
]
const DAY_NUMBER: ReadonlyArray<[RegExp, number]> = [[any('two|twice|zwei(?:mal)?|deux'), 2], [any('three|drei(?:mal)?|trois'), 3], [any('four|vier(?:mal)?|quatre'), 4], [any('five|funf(?:mal)?|cinq'), 5], [any('six|sechs(?:mal)?'), 6]]
const number = (s: string): number | null => { const m = /(\d+(?:[.,]\d+)?)/.exec(s); return m ? Number(m[1].replace(',', '.')) : null }
export const SKILL_WORDS: ReadonlyArray<[SkillId, RegExp]> = [
  ['handstand', /handstand|appui renverse|equilibre sur les mains|الوقوف علي اليدين/u], ['muscle_up', /muscle ?-?up|ماسل/u], ['front_lever', /front ?-?lever|planche avant|فرونت/u], ['back_lever', /back ?-?lever|باك ليفر/u],
  ['full_planche', /planche|بلانش/u], ['l_sit', /l ?-?sit|جلسه l/u], ['human_flag', /human flag|menschliche (?:fahne|flagge)|drapeau|العلم/u], ['dragon_flag', /dragon ?-?flag/u], ['pistol_squat', /pistol|einbeinige kniebeuge|squat sur une jambe/u], ['one_arm_push_up', /one ?-?arm(?:ed)? push|einarmige[nr]? liegestutz|pompe (?:a|sur) un bras/u],
]

export function listen(text: string): Wish[] {
  const s = plain(text)
  const out: Wish[] = []
  if (!s) return out
  const part = PART.find(([, r]) => r.test(s)) ?? PART_AR.find(([, r]) => r.test(s))
  if (part) { if (FINE.test(s)) out.push({ k: 'fine', part: part[0] }); else if (HURT.test(s)) out.push({ k: 'sore', part: part[0] }) }

  const hurt = out.length > 0
  const kilos = /(\d+(?:[.,]\d+)?) ?(?:kg|kilo|كيلو|كغ|lb|pound|pfund|livres)/u.exec(s)
  if (kilos && /weigh|wiege|gewicht|pese|poids|وزن/u.test(s) && !/dumb|hantel|halt/.test(s)) {
    const n = Number(kilos[1].replace(',', '.')) * (/lb|pound/.test(kilos[0]) ? 0.45359237 : 1)
    if (n >= 35 && n <= 220) out.push({ k: 'weight', kg: Math.round(n * 10) / 10 })
  }
  const minutes = /min|دقيق|دقاي/u.test(s) ? number(s) ?? NUMBER.find(([r]) => r.test(s))?.[1] : /hour|stunde|heure|ساع/u.test(s) ? NUMBER.slice(0, 8).find(([r]) => r.test(s))?.[1] : undefined
  if (minutes && minutes >= 5 && minutes <= 120) out.push({ k: TODAY.test(s) || !/always|every|per session|from now|immer|jedes|ab jetzt|pro training|toujours|chaque|par seance|دائم|كل /u.test(s) ? 'minutes_today' : 'minutes', n: Math.min(90, Math.max(10, minutes)) })

  const gear = GEAR_WORDS.find(([, r]) => r.test(s)) ?? GEAR_AR.find(([, r]) => r.test(s))
  if (gear) { if (LOST.test(s)) out.push({ k: 'havenot', thing: gear[0] }); else if (OWN.test(s)) out.push({ k: 'have', thing: gear[0] }) }

  if (/(?:\bat|\bto) home|zu ?hause|daheim|a la maison|chez moi|في البيت|في المنزل/u.test(s)) out.push({ k: 'place', place: 'home' })
  else if (/(?:at|in|to) the gym|im (?:gym|studio|fitness)|ins (?:gym|studio|fitness)|fitnessstudio|salle|في النادي|في الجيم|النادي|الجيم/u.test(s)) out.push({ k: 'place', place: 'gym' })
  else if (/park|outside|outdoors|draussen|dehors|exterieur|حديقه|في الخارج|الهواء الطلق/u.test(s)) out.push({ k: 'place', place: 'park' })

  const week = /(?:days?|times|x|mal|tage?n?|jours?|fois|ايام|مرات)(?: \w+)? (?:a|per|die|pro|in der|par) (?:week|woche|semaine)|(?:days|times) a week|في الاسبوع|tage?n? (?:die|pro) woche/u.test(s)
  if (week) { const n = number(s) ?? DAY_NUMBER.find(([r]) => r.test(s))?.[1]; if (n && n >= 1 && n <= 7) out.push({ k: 'days', n }) }

  const skill = SKILL_WORDS.find(([, r]) => r.test(s))
  if (skill) out.push({ k: 'skill', skill: skill[0] })
  else if (/(?:lose|burn).*(?:weight|fat)|abnehmen|fett (?:verlieren|verbrennen)|perdre.*(?:poids|gras)|maigrir|انقص|خسار|حرق الدهون|انحف/u.test(s)) out.push({ k: 'aim', aim: 'fat' })
  else if (/(?:build|gain|more) muscle|muskel(?:n)? (?:auf|zu)|muskelaufbau|prendre du muscle|عضل/u.test(s) && !hurt) out.push({ k: 'aim', aim: 'muscle' })
  else if (/(?:get|be|become) stronger|starker werden|mehr kraft|plus fort|اقوي/u.test(s)) out.push({ k: 'aim', aim: 'strength' })
  else if (/stamina|endurance|ausdauer|لياق|تحمل/u.test(s)) out.push({ k: 'aim', aim: 'endurance' })

  if (/no jump|quiet|neighbo|not jump|ohne springen|nicht springen|nachbar|leise|sans saut|voisin|silenc|بدون قفز|لا قفز|جيران|هدوء/u.test(s)) out.push({ k: 'quiet' })
  if (!out.length || /tired|exhaust|slept badly|bad night|mude|erschopft|schlecht geschlafen|fatigue|creve|mal dormi|متعب|تعبان|مرهق|لم انم/u.test(s)) {
    if (/tired|exhaust|slept (?:badly|bad)|bad night|no energy|mude|erschopft|kaputt|schlecht geschlafen|fatigue|epuise|creve|mal dormi|متعب|تعبان|مرهق|لم انم/u.test(s)) out.push({ k: 'tired' })
    else if (/no training|not train|can t train|rest day|day off|kein training|nicht trainieren|pause heute|ruhetag|pas m entrainer|pas d entrainement|repos|لن اتدرب|لا تدريب|راحه|يوم عطله/u.test(s)) out.push({ k: 'rest' })
    else if (/\blegs?\b|beine|jambes|ساق|رجل/u.test(s)) out.push({ k: 'focus', focus: 'lower' })
    else if (/upper body|oberkorper|haut du corps|الجزء العلوي/u.test(s)) out.push({ k: 'focus', focus: 'upper' })
    else if (/cardio|run|jog|lauf|courir|course|كارديو|اجري|الجري|ركض/u.test(s)) out.push({ k: 'focus', focus: 'cardio_easy' })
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

export function carryOut(wishes: readonly Wish[]): void {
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
      case 'weight': change({ basics: { ...p.basics, weightKg: w.kg } }); break
      case 'aim': change({ aims: [w.aim, ...p.aims.filter((a) => a !== w.aim)].slice(0, 2) }); break
      case 'skill': if (hasMove(w.skill)) change({ skill: w.skill, aims: p.aims.includes('skills') ? p.aims : (['skills', ...p.aims].slice(0, 2) as Aim[]) }); break
    }
  }
}
