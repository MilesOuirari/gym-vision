/**
 * Arabic nouns change with the number in front of them: one minute, two
 * minutes (a form of its own, without the number), three to ten, eleven and
 * more. The texts are written with any of the forms; this puts the right one.
 * [one, two, three to ten, eleven and more]
 */
const NOUNS: ReadonlyArray<readonly [string, string, string, string]> = [
  ['دقيقة واحدة', 'دقيقتين', 'دقائق', 'دقيقة'],
  ['ثانية واحدة', 'ثانيتين', 'ثوانٍ', 'ثانية'],
  ['يوم واحد', 'يومين', 'أيام', 'يومًا'],
  ['أسبوع واحد', 'أسبوعين', 'أسابيع', 'أسبوعًا'],
  ['سنة واحدة', 'سنتين', 'سنوات', 'سنة'],
  ['حصة واحدة', 'حصتين', 'حصص', 'حصة'],
  ['مجموعة واحدة', 'مجموعتين', 'مجموعات', 'مجموعة'],
  ['تمرين واحد', 'تمرينين', 'تمارين', 'تمرينًا'],
  ['جولة واحدة', 'جولتين', 'جولات', 'جولة'],
  ['مرحلة واحدة', 'مرحلتين', 'مراحل', 'مرحلة'],
  ['مرة واحدة', 'مرتين', 'مرات', 'مرة'],
  ['جهاز واحد', 'جهازين', 'أجهزة', 'جهازًا'],
  ['كيلوغرام واحد', 'كيلوغرامين', 'كيلوغرامات', 'كيلوغرامًا'],
  ['رطل واحد', 'رطلين', 'أرطال', 'رطلًا'],
]

const ROW = new Map<string, number>()
NOUNS.forEach((n, i) => { for (const f of [n[0].split(' ')[0], n[2], n[3]]) ROW.set(f, i) })
const FORMS = [...ROW.keys()].sort((a, b) => b.length - a.length).join('|')
const COUNTED = new RegExp(`(?<![\\d.,٫])(\\d+) (${FORMS})(?![\\p{L}\\p{M}])`, 'gu')

export function arabicCount(text: string): string {
  return text.replace(COUNTED, (all, digits: string, noun: string) => {
    const n = Number(digits)
    const [one, two, few, many] = NOUNS[ROW.get(noun)!]
    if (n === 0) return all
    if (n === 1) return one
    if (n === 2) return two
    const rest = n % 100
    if (rest >= 3 && rest <= 10) return `${n} ${few}`
    // After a round hundred the noun has no ending: 100 days, but 11 days.
    return `${n} ${rest <= 2 ? one.split(' ')[0] : many}`
  })
}
