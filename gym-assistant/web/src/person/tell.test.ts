import { beforeEach, describe, expect, it } from 'vitest'
import { personWords } from './words'
import { FRESH, people, person, savePerson } from './person'
import { carryOut, listen, spread, type Wish } from './tell'
import { own } from './week'

const S = (part: string): Wish => ({ k: 'sore', part }) as Wish
const CASES: ReadonlyArray<readonly [string, Wish[]]> = [
  // English
  ['My knee hurts', [S('knee')]], ['my lower back is a bit sore today', [S('back')]], ['I have pain in my left shoulder', [S('shoulder')]], ['My knee is fine again', [{ k: 'fine', part: 'knee' }]], ['my wrist no longer hurts', [{ k: 'fine', part: 'wrist' }]],
  ['I only have 15 minutes today', [{ k: 'minutes_today', n: 15 }]], ['just twenty minutes', [{ k: 'minutes_today', n: 20 }]], ['half an hour is all I have', [{ k: 'minutes_today', n: 30 }]], ['always 45 minutes per session', [{ k: 'minutes', n: 45 }]],
  ['I’m at home today', [{ k: 'place', place: 'home' }]], ['going to the gym', [{ k: 'place', place: 'gym' }]], ['I want to train outside', [{ k: 'place', place: 'park' }]],
  ['I bought a pull-up bar', [{ k: 'have', thing: 'bar' }]], ['I got dumbbells', [{ k: 'have', thing: 'dumbbells' }]], ['my band broke, I don’t have it any more', [{ k: 'havenot', thing: 'band' }]],
  ['I’m tired', [{ k: 'tired' }]], ['I slept badly', [{ k: 'tired' }]], ['no training today', [{ k: 'rest' }]], ['I want to train legs', [{ k: 'focus', focus: 'lower' }]], ['I’d rather go for a run', [{ k: 'focus', focus: 'cardio_easy' }]],
  ['I can train 4 days a week', [{ k: 'days', n: 4 }]], ['three times a week', [{ k: 'days', n: 3 }]], ['no jumping please, the neighbours', [{ k: 'quiet' }]], ['I weigh 82 kg now', [{ k: 'weight', kg: 82 }]],
  ['I want to lose weight', [{ k: 'aim', aim: 'fat' }]], ['I want to build muscle', [{ k: 'aim', aim: 'muscle' }]], ['I want to learn the handstand', [{ k: 'skill', skill: 'handstand' }]], ['I want to do a muscle-up', [{ k: 'skill', skill: 'muscle_up' }]],
  ['I’m at home and only have 20 minutes', [{ k: 'minutes_today', n: 20 }, { k: 'place', place: 'home' }]],
  // German
  ['Mein Knie tut weh', [S('knee')]], ['Ich habe Rückenschmerzen', [S('back')]], ['Meine Schulter ist wieder gut', [{ k: 'fine', part: 'shoulder' }]], ['Ich habe heute nur 15 Minuten', [{ k: 'minutes_today', n: 15 }]], ['nur eine halbe Stunde', [{ k: 'minutes_today', n: 30 }]],
  ['Ich bin heute zu Hause', [{ k: 'place', place: 'home' }]], ['Ich gehe ins Studio', [{ k: 'place', place: 'gym' }]], ['Ich habe eine Klimmzugstange gekauft', [{ k: 'have', thing: 'bar' }]], ['Ich bin müde', [{ k: 'tired' }]], ['Heute kein Training', [{ k: 'rest' }]],
  ['Ich will Beine trainieren', [{ k: 'focus', focus: 'lower' }]], ['Ich kann an vier Tagen pro Woche', [{ k: 'days', n: 4 }]], ['Ich wiege 82,5 Kilo', [{ k: 'weight', kg: 82.5 }]], ['Ich will abnehmen', [{ k: 'aim', aim: 'fat' }]], ['Ich will Muskeln aufbauen', [{ k: 'aim', aim: 'muscle' }]], ['Bitte ohne Springen', [{ k: 'quiet' }]],
  // French
  ['J’ai mal au genou', [S('knee')]], ['J’ai mal au dos', [S('back')]], ['Mon épaule va mieux', [{ k: 'fine', part: 'shoulder' }]], ['Je n’ai que 15 minutes aujourd’hui', [{ k: 'minutes_today', n: 15 }]], ['Je suis à la maison', [{ k: 'place', place: 'home' }]],
  ['J’ai acheté une barre de traction', [{ k: 'have', thing: 'bar' }]], ['Je suis fatigué', [{ k: 'tired' }]], ['Pas d’entraînement aujourd’hui', [{ k: 'rest' }]], ['Je veux travailler les jambes', [{ k: 'focus', focus: 'lower' }]], ['trois fois par semaine', [{ k: 'days', n: 3 }]], ['Je pèse 70 kg', [{ k: 'weight', kg: 70 }]], ['Je veux maigrir', [{ k: 'aim', aim: 'fat' }]],
  // Arabic
  ['ركبتي تؤلمني', [S('knee')]], ['ظهري يؤلمني', [S('back')]], ['عندي ألم في الكتف', [S('shoulder')]], ['لدي 15 دقيقة فقط اليوم', [{ k: 'minutes_today', n: 15 }]], ['لدي ١٥ دقيقة فقط', [{ k: 'minutes_today', n: 15 }]], ['أنا في البيت اليوم', [{ k: 'place', place: 'home' }]], ['اشتريت دمبل', [{ k: 'have', thing: 'dumbbells' }]],
  ['أنا متعب', [{ k: 'tired' }]], ['لا تدريب اليوم', [{ k: 'rest' }]], ['وزني 80 كيلو', [{ k: 'weight', kg: 80 }]], ['أستطيع التدريب 4 أيام في الأسبوع', [{ k: 'days', n: 4 }]], ['أريد بناء العضلات', [{ k: 'aim', aim: 'muscle' }]],
  // nothing of the kind
  ['hello', []], ['What is the weather like?', []], ['', []], ['Danke schön', []], ['I love bananas', []], ['Merci beaucoup', []], ['I’ll be back', []], ['Can you hear me?', []],
]

describe('telling the coach', () => {
  it.each(CASES)('%s', (text, wishes) => { expect(listen(text)).toEqual(wishes) })
  it.each(['en', 'de', 'fr', 'ar'] as const)('understands its own examples in %s', (lang) => {
    const p = personWords(lang)
    expect(listen(p('tell_1'))).toEqual([S('knee')])
    expect(listen(p('tell_2'))).toEqual([{ k: 'minutes_today', n: 15 }])
    expect(listen(p('tell_3'))).toEqual([{ k: 'place', place: 'home' }])
    expect(listen(p('tell_4'))).toEqual([{ k: 'have', thing: 'bar' }])
  })
})

describe('carrying it out', () => {
  beforeEach(() => { people.set(null); own.set(null); savePerson({ ...FRESH, days: [1, 3], gear: ['band'], sore: [], asked: true }) })
  it('changes the profile', () => {
    carryOut([S('knee'), { k: 'have', thing: 'bar' }, { k: 'havenot', thing: 'band' }, { k: 'days', n: 4 }, { k: 'weight', kg: 82 }, { k: 'aim', aim: 'muscle' }])
    const p = person()!
    expect(p.sore).toEqual(['knee']); expect(p.gear).toEqual(['bar']); expect(p.days).toHaveLength(4); expect(p.days).toEqual(expect.arrayContaining([1, 3])); expect(p.basics.weightKg).toBe(82); expect(p.aims[0]).toBe('muscle')
    carryOut([{ k: 'fine', part: 'knee' }]); expect(person()!.sore).toEqual([])
  })
  it('changes only today', () => {
    carryOut([{ k: 'minutes_today', n: 15 }, { k: 'place', place: 'gym' }])
    expect(own.get()).toMatchObject({ minutes: 15, place: 'gym' }); expect(person()!.minutes).toBe(FRESH.minutes)
  })
  it('spreads days', () => { for (let n = 1; n <= 7; n++) for (const d of [[], [1], [6, 7], [1, 2, 3, 4, 5]]) { const s = spread(n, d); expect(new Set(s).size).toBe(n) } })
  it('does not take "machen" or "wehren" for an ache', () => {
    expect(listen('Was kann ich für den Rücken machen?').some((w) => w.k === 'sore')).toBe(false)
    expect(listen('my back aches').some((w) => w.k === 'sore')).toBe(true)
    expect(listen('I have a backache').some((w) => w.k === 'sore')).toBe(true)
    expect(listen('Mein Rücken tut weh').some((w) => w.k === 'sore')).toBe(true)
  })
})
