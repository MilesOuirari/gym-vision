import { describe, expect, it } from 'vitest'
import { personWords, spokenTime } from '../person/words'
import { arabicCount } from './arabicCount'

describe('Arabic numbers and nouns', () => {
  it.each([
    ['1 دقائق', 'دقيقة واحدة'], ['2 دقائق', 'دقيقتين'], ['3 دقيقة', '3 دقائق'], ['10 دقيقة', '10 دقائق'], ['11 دقائق', '11 دقيقة'], ['45 دقائق', '45 دقيقة'],
    ['100 يومًا', '100 يوم'], ['103 يومًا', '103 أيام'], ['نحو 2 دقيقة', 'نحو دقيقتين'], ['و5 ثانية', 'و5 ثوانٍ'], ['8 من 16 مراحل', '8 من 16 مرحلة'],
    ['2.5 كيلوغرام', '2.5 كيلوغرام'], ['0 حصص', '0 حصص'], ['المجموعة 2 من 3', 'المجموعة 2 من 3'], ['12 نبضة/د', '12 نبضة/د'], ['1 × 30 ث', '1 × 30 ث'],
  ])('%s', (from, to) => { expect(arabicCount(from)).toBe(to) })
  it('is used in what is shown and said', () => {
    expect(personWords('ar')('years_n', { n: 35 })).toBe('35 سنة')
    expect(personWords('ar')('set_days', { n: 2 })).toBe('يومين في الأسبوع')
    expect(spokenTime(120, 'ar')).toBe('دقيقتين')
    expect(spokenTime(20 * 60, 'ar')).toBe('20 دقيقة')
  })
})
