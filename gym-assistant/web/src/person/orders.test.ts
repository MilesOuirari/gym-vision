import { beforeEach, describe, expect, it, vi } from 'vitest'
import { answered, reply } from '../know/coach'
import { wishesOf } from '../know/query'
import { diet, weights } from '../diet/store'
import { settings } from '../app/settings'
import { EMPTY, load, save } from '../screens/fuel/store'
import { memory } from '../train/memory'
import { addDays, dayStart, log, weekday } from './log'
import { actOf, type Order, orders } from './orders'
import { sayNote, sayOrder } from './orderWords'
import { change, people, person } from './person'
import { listen } from './tell'
import { todayNow } from './use'
import { own } from './week'

vi.hoisted(() => {
  const kept = new Map<string, string>()
  Object.assign(globalThis, { localStorage: { getItem: (k: string) => kept.get(k) ?? null, setItem: (k: string, v: string) => { kept.set(k, v) }, removeItem: (k: string) => { kept.delete(k) }, clear: () => kept.clear() } })
})
beforeEach(() => { localStorage.clear(); people.set(null); own.set(null); log.set([]); diet.set(null); weights.set([]); save(EMPTY); change({ asked: true, days: [1, 3, 5], places: ['gym'], since: 'some' }) })

const CASES: ReadonlyArray<readonly [string, Order[]]> = [
  ['I can only train on Monday and Thursday', [{ k: 'on', how: 'only', days: [1, 4] }]], ['also Saturday works for me', [{ k: 'on', how: 'add', days: [6] }]], ['never train on Mondays', [{ k: 'on', how: 'drop', days: [1] }]],
  ['I can’t on Wednesday', [{ k: 'off', day: 3 }]], ['no training tomorrow', [{ k: 'off', day: 0 }]], ['I’m on vacation for two weeks', [{ k: 'away', days: 14 }]], ['I’m sick', [{ k: 'away', days: 3 }]], ['I’m back', [{ k: 'here' }]],
  ['from now on I always train at home', [{ k: 'train', place: 'home', also: false }]], ['I am vegetarian', [{ k: 'eat', diet: 'vegetarian' }]], ['I’m allergic to peanuts', [{ k: 'avoid', what: 'peanut' }]], ['I don’t eat pork', [{ k: 'avoid', what: 'pork' }]],
  ['three meals a day', [{ k: 'meals', n: 3 }]], ['let’s do 16:8 fasting', [{ k: 'fasting', pattern: 'h16' }]], ['stop the fasting', [{ k: 'fasting', pattern: 'none' }]], ['switch to keto', [{ k: 'style', style: 'keto' }]], ['my goal is 78 kg', [{ k: 'goal_weight', goal: 78 }]],
  ['I train at 6 pm', [{ k: 'train_at', at: 1080 }]], ['speak German', [{ k: 'lang', lang: 'de' }]], ['call me Sam', [{ k: 'name', name: 'Sam' }]], ['I can do 12 push-ups', [{ k: 'best', what: 'push', n: 12 }]],
  ['I ran for 30 minutes', [{ k: 'did', what: 'cardio', n: 30 }]], ['undo that', []], ['undo', [{ k: 'undo' }]], ['let’s go', [{ k: 'start' }]], ['open the settings', [{ k: 'open', page: 'settings' }]],
  ['Ich kann nur montags und donnerstags trainieren', [{ k: 'on', how: 'only', days: [1, 4] }]], ['Morgen kein Training', [{ k: 'off', day: 0 }]], ['Ich bin eine Woche im Urlaub', [{ k: 'away', days: 7 }]], ['Ich bin Vegetarier', [{ k: 'eat', diet: 'vegetarian' }]], ['Ich esse kein Schweinefleisch', [{ k: 'avoid', what: 'pork' }]],
  ['Ich trainiere immer um 18 Uhr', [{ k: 'train_at', at: 1080 }]], ['Mein Ziel sind 80 Kilo', [{ k: 'goal_weight', goal: 80 }]], ['Nenn mich Kim', [{ k: 'name', name: 'Kim' }]], ['los geht’s', [{ k: 'start' }]], ['mach das rückgängig', [{ k: 'undo' }]], ['zeig mir meine Woche', [{ k: 'open', page: 'week' }]],
  ['Je ne peux pas mercredi', [{ k: 'off', day: 3 }]], ['Pas d’entraînement demain', [{ k: 'off', day: 0 }]], ['Je suis végétarien', [{ k: 'eat', diet: 'vegetarian' }]], ['Je suis allergique aux noix', [{ k: 'avoid', what: 'nuts' }]], ['parle allemand', [{ k: 'lang', lang: 'de' }]], ['c’est parti', [{ k: 'start' }]], ['annule', [{ k: 'undo' }]],
  ['لا أستطيع يوم الأربعاء', [{ k: 'off', day: 3 }]], ['أنا نباتي', [{ k: 'eat', diet: 'vegetarian' }]], ['لا آكل لحم الخنزير', [{ k: 'avoid', what: 'pork' }]], ['تكلم بالألمانية', [{ k: 'lang', lang: 'de' }]], ['افتح الإعدادات', [{ k: 'open', page: 'settings' }]],
  // questions and small talk order nothing
  ['Can I train on Monday?', []], ['what is keto', []], ['Is pork bad for me?', []], ['wie geht intervallfasten', []], ['thanks', []], ['I like Mondays', []], ['my German friend is strong', []],
]
describe('orders by their words', () => {
  it.each(CASES.filter(([t]) => t !== 'undo that'))('%s', (text, out) => { expect(orders(text)).toEqual(out) })
  it('come back the same from the line the model writes', () => { for (const [, os] of CASES) for (const o of os) expect(wishesOf([actOf(o)])).toEqual([o]) })
  it('can all be said in every language', () => {
    const kinds = new Set(CASES.flatMap(([, os]) => os.map((o) => o.k)))
    const more: Order[] = [{ k: 'never', id: 'burpee' }, { k: 'allow', id: 'burpee' }, { k: 'swap', id: 'burpee' }, { k: 'eats', what: 'fish' }, { k: 'first_meal', at: 720 }, { k: 'pace', pace: 'slow' }, { k: 'stop_diet' }, { k: 'units', units: 'lb' }, { k: 'calm', on: true }, { k: 'voice', on: false }, { k: 'age', n: 30 }, { k: 'height', n: 180 }, { k: 'pulse', n: 60 }, { k: 'since', since: 'new' }, { k: 'pregnant' }, { k: 'ate', foods: [{ id: load().profile ? '' : 'banana', grams: 100 }] }]
    expect(kinds.size).toBeGreaterThan(15)
    for (const lang of ['en', 'de', 'fr', 'ar'] as const) {
      for (const o of [...CASES.flatMap(([, os]) => os), ...more.slice(0, -1)]) expect(sayOrder(o, lang, (k) => `${k} kg`), `${lang} ${o.k}`).not.toMatch(/\{|undefined|NaN|^$/)
      for (const n of [{ k: 'least', kg: 60 }, { k: 'need_programme' }, { k: 'not_for_you' }, { k: 'last_day' }, { k: 'last_place' }, { k: 'pregnant' }, { k: 'not_in_session' }] as const) expect(sayNote(n, lang, (k) => `${k} kg`)).not.toMatch(/\{|undefined/)
    }
  })
})

const say = (text: string, lang: 'en' | 'de' = 'en') => reply(text, lang, undefined, null)
describe('what the coach then does', () => {
  it('days off leave the week, and coming back undoes it', async () => {
    const wd = weekday(Date.now())
    change({ days: [1, 2, 3, 4, 5, 6, 7] })
    await say('no training tomorrow')
    expect(person()!.off).toEqual([addDays(dayStart(Date.now()), 1)])
    if (wd < 7) expect(todayNow().week.days[wd]).toMatchObject({ off: true, focus: null })
    await say('I’m on vacation for a week')
    expect(todayNow().session).toBeNull()
    await say('I’m back')
    expect(todayNow().week.today.off).toBeUndefined()
  })
  it('takes back the last change, and only that one', async () => {
    await say('call me Sam'); await say('I am vegan')
    expect(load().profile?.diet).toBe('vegan')
    expect((await say('undo')).text).toBe('Taken back.')
    expect(load().profile?.diet ?? 'none').toBe('none'); expect(person()!.name).toBe('Sam')
    expect((await say('undo')).text).toMatch(/nothing/)
  })
  it('undoing keeps what happened since', async () => {
    const r = await say('my knee hurts'); change({ name: 'Kim', sore: [...person()!.sore, 'wrist'] })
    r.undo!()
    expect(person()).toMatchObject({ name: 'Kim', sore: ['wrist'] })
  })
  it('keeps an exercise out for good, for today, and lets it in again', async () => {
    change({ days: [1, 2, 3, 4, 5, 6, 7], places: ['home'], aims: ['muscle'] })
    const first = todayNow().session!.steps.filter((x) => x.role !== 'warm')[0].id
    answered({ do: [`swap ${first.replaceAll('_', ' ')}`] }, 'en')
    expect(todayNow().session!.steps.map((x) => x.id)).not.toContain(first)
    own.set(null)
    await say('I never want to do burpees again')
    expect(person()!.never).toEqual(['burpee'])
    await say('I can do burpees again')
    expect(person()!.never).toEqual([])
  })
  it('stops where a line is, and says why', async () => {
    change({ basics: { sex: 'female', age: 30, heightCm: 170, weightKg: 60 } })
    const r = await say('my goal is 45 kg')
    expect(r.text).toMatch(/don’t go below/); expect(r.undo).toBeUndefined()
    const f = await say('let’s do 16:8 fasting')
    expect(f.go).toBe('/fuel'); expect(f.text).toMatch(/health questions/)
  })
  it('answers in the language it is told to', async () => { const r = await say('speak German'); expect(settings.get().lang).toBe('de'); expect(r.text).toBe('Erledigt: Ich spreche jetzt Deutsch.'); r.undo!() })
  it('is quiet when told, starts and opens at once', async () => {
    await say('mute'); expect(memory.get().voice).toBe(false)
    expect(await say('open my week')).toMatchObject({ go: '/week', now: true })
    change({ days: [1, 2, 3, 4, 5, 6, 7] })
    expect(await say('let’s go')).toMatchObject({ now: true })
  })
  it('two things in one sentence', () => { expect(listen('no training tomorrow, my knee hurts').map((w) => w.k)).toEqual(['off', 'sore']) })

  it('hears two orders in one sentence', () => {
    for (const x of ["I'm vegetarian now and I can't train tomorrow", 'Ich bin jetzt Vegetarier und kann morgen nicht trainieren', 'Je suis végétarien maintenant et je ne peux pas m’entraîner demain']) expect(listen(x).map((w) => w.k).sort(), x).toEqual(['eat', 'off'])
    expect(listen('mon genou me fait mal').map((w) => w.k)).toEqual(['sore'])
    expect(listen('i have dumbbells and a band').length).toBe(1)
  })
})
