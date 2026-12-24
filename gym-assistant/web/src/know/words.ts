/** Details that can be found by their words in all four languages: equipment, "easy", "quiet", "machine". */
import type { Need } from '../moves/types'
import { plain } from '../person/tell'

const at = (words: string): RegExp => new RegExp(`(?:^|[^\\p{L}])(?:${words})`, 'u')
const ar = (words: string): RegExp => new RegExp(words, 'u')
const GEAR: ReadonlyArray<[Need, RegExp, RegExp?]> = [
  ['bar', at('(?:pull ?up |chin ?up )bar|klimmzugstange|turstange|reckstange|barre (?:de traction|fixe)'), ar('عارضه|بار(?![\\p{L}])')],
  ['dip_bars', at('dip (?:bar|station)|parallel bars|barren|barres paralleles'), ar('متوازي')], ['parallettes', at('parallettes?|liegestutzgriff|minibarren')],
  ['rings', at('rings?(?![a-z])|ringe|anneaux'), ar('حلقات')], ['chair', at('chairs?(?![a-z])|stuhl|chaise'), ar('كرسي')], ['table', at('table(?![a-z])|tisch'), ar('طاوله')],
  ['band', at('(?:resistance |rubber )?bands?(?![a-z])|theraband|widerstandsband|gummiband|elastique'), ar('مطاط')],
  ['dumbbells', at('dumb ?bells?|kurzhantel|hanteln?(?![a-z])|halteres?'), ar('دمبل|دنبل|دامبل')], ['backpack', at('back ?pack|rucksack|sac a dos'), ar('حقيبه|شنطه')],
  ['rope', at('(?:skipping|jump) ?rope|springseil|corde a sauter'), ar('حبل')], ['pole', at('pole(?![a-z])|laterne|poteau')],
]
export const NOTHING = /no (?:equipment|gear|weights|kit|machines?)|without (?:any |anything|equipment|gear|weights|machines?)|bodyweight|zero equipment|ohne (?:\S+ )?(?:gerat|equipment|hilfsmittel|gewicht|zubehor|alles|was)|kein(?:e|en)? (?:gerat|equipment)|eigengewicht|korpergewicht|sans (?:materiel|equipement|rien|aucun|machine|poids|appareil)|poids du corps|(?:بدون|بلا|من غير|دون) (?:اي )?(?:ادوات|معدات|اجهزه|شي|حاجه|اوزان)|وزن الجسم/u
export const EASY = /eas(?:y|ier)|beginner|gentle|light(?:er)?(?![a-z])|simple|leicht|einfach|anfanger|sanft|facile|debutant|doux|leger|سهل|خفيف|مبتدئ|بسيط/u
export const HARD = /hard|tough|difficult|challeng|advanced|brutal|schwer|schwierig|hart(?!e?s? )|anspruchsvoll|fortgeschritten|heftig|difficile|dur(?:e|s)?(?![a-z])|costaud|avance|intense|صعب|قوي|شديد|متقدم/u
export const QUIET = /jump(?!ing jack)|hop(?![a-z])|quiet|neighbo|silent|noise|wake|spring(?!seil)|sprung|hupf|leise|nachbar|larm|saut(?!er a la)|bruit|voisin|silenc|قفز|نط|جيران|هدوء|هادئ|ازعاج|صوت/u
export const MACHINE = /machine|maschine|gerat|appareil|جهاز|اجهز|(?:^| )(?:ال)?(?:ماكين|مكن|اله(?!\p{L})|الات)/u
export const CARDIO = /cardio|kardio|ausdauer|endurance|stamina|sweat|heart rate|puls|schwitz|transpir|كارديو|لياق|تحمل|نبض/u

/** Wants something left in peace: "easy on the knees", "das die Schultern schont". */
export const SPARING = /spare|easy on|kind to|gentle on|without (?:stress|load)|protect|schon(?:t|en|end)|belast|menag|epargn|sans (?:forcer|solliciter|charger)|doux pour|(?:ما|لا|بدون|مش) (?:(?:ي|ت)?(?:ضغط|تعب|حمل|اذي|اثر|جهد)|ضغط)|(?:ت|ي)?ريح|حماي/u

const ONLY = /only|just|nothing but|(?:^| )nur(?: |$)|bloss|juste|seulement|rien qu|بس|فقط|غير/u
/** The equipment that is named; after an "only" just that. */
export function gearIn(text: string): Need[] {
  const s = plain(text).replace(/حبل مطاط/g, 'مطاط')
  const all = (t: string): Need[] => GEAR.filter(([, a, b]) => a.test(t) || b?.test(t)).map(([g]) => g)
  const only = ONLY.exec(s)
  const after = only ? all(s.slice(only.index)) : []
  return after.length ? after : all(s)
}
export const saysOnly = (text: string): boolean => ONLY.test(plain(text))
