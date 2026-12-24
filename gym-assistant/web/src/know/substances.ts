/**
 * Supplements, vitamins and minerals the coach can be asked about. What is said about them are the
 * app's own texts (data/supplements.json, data/reference.json), word for word: nobody should get a
 * dose from a language model.
 */
import type { Lang } from '../contracts/catalogue'
import { needOf, REFERENCE, SUPPLEMENTS } from '../diet/micros'
import { type DKey, dietWords } from '../diet/words'
import { UNIT, type NutrientId } from '../nutrition/nutrients'
import { plain } from '../person/tell'

/** Those that are no supplement of the list. */
const MORE = ['vit_a', 'vit_b1', 'vit_b2', 'vit_b3', 'vit_b5', 'vit_b6', 'vit_b7', 'vit_e', 'vit_k', 'copper', 'manganese', 'phosphorus', 'potassium', 'selenium', 'sodium', 'saturated', 'sugars'] as const satisfies readonly NutrientId[]
export const SUBSTANCES: readonly string[] = [...SUPPLEMENTS.map((s) => s.id), ...MORE]
export const isSubstance = (id: string): boolean => SUBSTANCES.includes(id)

const at = (words: string): RegExp => new RegExp(`(?:^|[^\\p{L}])(?:${words})`, 'u')
const vit = (what: string): string => `vit(?:amine?)?s? ?${what}(?![a-z0-9])|فيتامين ?(?:${what})(?![a-z0-9])`
const alone = (what: string): string => `${what}(?![a-z0-9])`
/** English, German, French, then Arabic, as `plain` writes them. */
const SAID: ReadonlyArray<readonly [string, string]> = [
  ['creatine', 'creatin|kreatin|(?:ال)?كري?اتين'], ['protein_powder', '(?:protein|eiweiss|whey|molken) ?(?:powder|pulver|shake)|whey|proteines? en poudre|(?:بودره|مسحوق|باودر) (?:ال)?بروتين|واي بروتين|(?:ال)?واي(?!\\p{L})'],
  ['caffeine', 'caffein|koffein|cafeine|coffee|kaffee|cafe(?![a-z])|(?:ال)?كاف[ي]+ن|(?:ال)?قهوه|pre ?workout|booster vor|بري ورك'], ['vitamin_d', `${vit('d ?3?')}|فيتامين (?:دال|د)(?!\\p{L})`], ['vitamin_b12', `${vit('b ?12')}|${alone('b ?12')}|(?:ال)?ب ?12`],
  ['omega3', 'omega ?3|omegas?(?![a-z])|fish ?oil|fischol|huiles? de poisson|algenol|(?:ال)?اوميغا|(?:ال)?اوميجا|زيت (?:ال)?سمك'], ['iron', `${alone('iron')}|${alone('eisen(?:mangel|tabletten?|werte?)?')}|${alone('fer')}|(?:ال)?حديد`],
  ['magnesium', 'magnesium|(?:ال)?مغنيسيوم|(?:ال)?مغنزيوم|(?:ال)?ماغنسيوم|(?:ال)?مغنيزيوم|(?:ال)?منغنيزيوم'], ['calcium', 'calcium|kalzium|(?:ال)?كالسيوم'], ['zinc', 'zinc|zink|(?:ال)?زنك'], ['iodine', `iodine|${alone('jod')}|${alone('iode')}|(?:ال)?يود(?!\\p{L})`],
  ['folic_acid', `folic|folate?s?(?![a-z])|folsaure|folique|${vit('b ?9')}|(?:ال)?فوليك|(?:ال)?فولات`], ['vitamin_c', `${vit('c')}|فيتامين (?:سي|ج)(?!\\p{L})`], ['vitamin_k2', vit('k ?2')],
  ['multivitamin', 'multi ?vitamin|multivitamines|(?:ال)?ملتي ?فيتامين|(?:ال)?مالتي ?فيتامين|فيتامينات متعدده'], ['electrolytes', 'electrolyt|elektrolyt|(?:ال)?الكتروليت|(?:ال)?املاح'], ['beta_alanine', 'beta ?alanin|بيتا ?الانين'],
  ['citrulline', 'citrullin|(?:ال)?سيترولين'], ['beetroot_nitrate', 'beet(?:root)?(?![a-z])|rote ?bete|randen|betterave|nitrat|(?:ال)?شمندر|(?:ال)?بنجر|(?:ال)?باربا'], ['eaa_bcaa', 'e?bcaas?(?![a-z])|eaas?(?![a-z])|amino|acides? amines?|(?:ال)?احماض (?:ال)?اميني|(?:ال)?امينو|بي سي اي اي'],
  ['glutamine', 'glutamin|(?:ال)?غ?ج?لوتامين'], ['hmb', alone('hmb')], ['collagen', '(?:c|k)ollagen|(?:ال)?كولا[جغ]ين'], ['ashwagandha', 'ashwa|aschwa|schlafbeere|(?:ال)?اشو[ا]?غاند|(?:ال)?اشواجاند'], ['melatonin', 'melatonin|(?:ال)?ميلاتونين'],
  ['probiotics', 'probioti|(?:ال)?بروبيوتيك'], ['psyllium', 'psyllium|flohsamen|ballaststoff|fib(?:re|er)s?(?![a-z])|(?:ال)?الياف|(?:ال)?سيليوم'], ['green_tea_extract', 'green ?tea|gruner? ?tee|the vert|(?:ال)?شاي (?:ال)?اخضر'], ['l_carnitine', '(?:l )?(?:c|k)arnitin|(?:ال)?كارنيتين'],
  ['cla', alone('cla')], ['fat_burners', 'fat ?burn(?:er|ing pill)|fett ?burner|fettverbrenner|bruleurs?(?: de)? ?(?:graisse)?|(?:ال)?حارق|yohimbin|فات بيرنر'], ['testosterone_boosters', 'test(?:o(?:steron)?e?)? ?boost|boosters? (?:de )?testo|testosteron|(?:ال)?تستوستيرون'],
  ['vit_a', `${vit('a')}|retinol`], ['vit_b1', vit('b ?1')], ['vit_b2', vit('b ?2')], ['vit_b3', `${vit('b ?3')}|niacin|(?:ال)?نياسين`], ['vit_b5', vit('b ?5')], ['vit_b6', vit('b ?6')], ['vit_b7', `${vit('b ?7')}|biotin|(?:ال)?بيوتين`],
  ['vit_e', 'vit(?:amine?)?s?[ -]e(?![a-z0-9])|فيتامين ?(?:e|اي)(?![a-z0-9\\p{L}])'], ['vit_k', vit('k')], ['copper', `copper|kupfer|cuivre|(?:ال)?نحاس`], ['manganese', `${alone('mangan(?:ese)?')}|${alone('manganese')}|(?:ال)?منغنيز(?!ي)`], ['phosphorus', 'phosph|(?:ال)?فوسفور|(?:ال)?فسفور'], ['potassium', 'potassium|kalium|(?:ال)?بوتاسيوم'],
  ['selenium', 'selen|(?:ال)?سيل[ي]?نيوم'], ['sodium', `sodium|natrium|${alone('salt')}|${alone('salz')}|${alone('sel')}|(?:ال)?صوديوم|(?:ال)?ملح(?!\\p{L})`], ['saturated', 'saturated|gesattigte|(?:graisses?|gras) saturee?s?|(?:ال)?دهون (?:ال)?مشبع'], ['sugars', `${alone('sugars?')}|zucker(?!krank)|${alone('sucres?')}|(?:ال)?سكر(?!\\p{L})`],
]
const FIND = SAID.map(([id, words]) => [id, at(words)] as const)

/** Every one that is named in a sentence, at most three. */
export function substancesIn(text: string): string[] {
  const s = plain(text)
  const found = FIND.filter(([, r]) => r.test(s)).map(([id]) => id)
  // Electrolytes are salts; "testosterone booster" is no fat burner and "calcium" no salt.
  return found.filter((id) => !(id === 'sodium' && found.includes('electrolytes'))).slice(0, 3)
}

export const substanceName = (id: string, lang: Lang): string => {
  const s = SUPPLEMENTS.find((x) => x.id === id)
  return (s ? s.name[lang] : dietWords(lang)(`n_${id}` as DKey)).replace(/ \(.*\)$/, '')
}

/** What the app has to say about it, and what to watch out for. */
export function aboutSubstance(id: string, lang: Lang, who: { sex: 'male' | 'female'; age: number; kcal?: number } | null): { say: string; care?: string } {
  const s = SUPPLEMENTS.find((x) => x.id === id)
  if (s) return { say: [s.what[lang], s.dose[lang], s.when[lang]].filter(Boolean).join(' '), ...(s.care[lang] ? { care: s.care[lang] } : {}) }
  const n = id as NutrientId
  const r = REFERENCE[n]
  const d = dietWords(lang)
  const need = who && r.kind !== 'max' ? needOf(n, who) : 0
  return { say: [r.does[lang], need ? d('coach_need', { n: `${Math.round(need * 10) / 10} ${UNIT[n]}` }) : ''].filter(Boolean).join(' ') }
}
