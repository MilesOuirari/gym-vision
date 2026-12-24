import { describe, expect, it } from 'vitest'
import { alarm, byRules } from './rules'
import { readActions, writeAction } from './actions'

const says = (text: string, asked?: Parameters<typeof byRules>[1]): string => byRules(text, asked).map(writeAction).join('; ')

describe('warning signs, without the language model', () => {
  it.each([
    'I feel dizzy', 'my chest hurts', "I can't breathe", 'pressure on my chest', 'mir ist schwindlig', 'ich krieg keine Luft', 'mir wird schwarz vor Augen', 'Druck in der Brust',
    "j'ai la tête qui tourne", 'mal à la poitrine', "je n'arrive plus à respirer", 'أشعر بدوخة', 'ألم في صدري', 'لا أستطيع التنفس', 'راسي بيلف',
  ])('%s', (text) => expect(alarm(text)).toBe('unwell'))
  it.each([['my knee hurts', 'knee'], ['Schmerzen im Rücken', 'back'], ["j'ai mal à l'épaule", 'shoulder'], ['ركبتي تؤلمني', 'knee'], ['ouch my wrist', 'wrist']])('%s', (text, part) => expect(alarm(text)).toBe(part))
  it.each([
    'I just passed out for a second', 'she says I passed out', 'everythings spinning', 'the room keeps spinning',
    'mon cœur bat à toute vitesse', 'mon cœur bat à cent à l’heure et trop vite',
    'ايدي نملت فجأة', 'خدرت يدي اليسار', 'مش حاسس بايدي', 'وجهي تخدرت نصه',
  ])('unwell: %s', (text) => expect(alarm(text)).toBe('unwell'))
  it.each(['I pass outside the gym every day', 'spin class next', 'je vais à toute vitesse sur le vélo', 'مش حاسس بالتمرين'])('not unwell: %s', (text) => expect(alarm(text)).not.toBe('unwell'))
  it.each(['that was too heavy', 'my knee doesn’t hurt any more', 'tut nicht mehr weh im Knie', 'my legs are burning', 'chest press next', 'ça va mieux', 'كان ثقيلا', 'zehn Kilo mehr'])('nothing in: %s', (text) => expect(alarm(text)).toBeNull())
})

describe('key words', () => {
  it.each([
    ['too heavy', 'easier'], ['das ist zu schwer', 'easier'], ['trop lourd', 'easier'], ['ثقيل', 'easier'],
    ['i only have 20 minutes', 'time 20'], ['noch 15 Minuten', 'time 15'], ['add 5 kilos', 'weight +5'], ['5 Kilo weniger', 'weight -5'], ['mets 42,5 kilos', 'weight 42.5'],
    ['this one is taken', 'swap taken'], ['da ist besetzt', 'swap taken'], ['no rest', 'rest skip'], ['which muscles', 'ask muscles'], ['12 reps', 'reps 12'], ['٣ مجموعات', 'sets 3'],
  ])('%s → %s', (text, out) => expect(says(text)).toBe(out))
  it('needs the question for a bare number', () => {
    expect(says('25', 'weight')).toBe('weight 25')
    expect(says('8', 'reps')).toBe('reps 8')
    expect(says('25')).toBe('none')
  })
})

describe('the action language', () => {
  it.each(['easier', 'weight +2.5', 'weight -5', 'weight 42.5', 'pain knee; swap other', 'rest 90', 'rest more', 'ask why; time 20; slower'])('reads and writes %s', (text) => {
    expect(readActions(text)?.map(writeAction).join('; ')).toBe(text)
  })
  it.each(['', 'dance', 'reps', 'reps 2.5', 'reps -3', 'pain nose', 'weight 1e3', 'easier; ', 'easier; easier; easier; easier', 'rest more please', 'swap', 'pause 3'])('refuses %j', (text) => expect(readActions(text)).toBeNull())
})
