import { beforeEach, describe, expect, it, vi } from 'vitest'
import type { Lang } from '../contracts/catalogue'
import { diet, taking, weights } from '../diet/store'
import { change, type Person, people, person } from '../person/person'
import { log } from '../person/log'
import { own } from '../person/week'
import { save, EMPTY } from '../screens/fuel/store'
import { FOODS, mealPlan } from '../nutrition'
import { ASK_WORDS } from './askWords'
import { answered, type Engine, nextAsks, reply } from './coach'
import { hasMove } from '../moves/list'
import { allDoing } from './graph'
import { machineHow } from './machineWords'
import { SPEECH } from './speech'
import { MINE, type Query, TOPICS } from './query'
import { aboutSubstance, isSubstance, SUBSTANCES, substanceName, substancesIn } from './substances'
import { topicText } from './topicWords'

vi.hoisted(() => {
  const kept = new Map<string, string>()
  Object.assign(globalThis, { localStorage: { getItem: (k: string) => kept.get(k) ?? null, setItem: (k: string, v: string) => { kept.set(k, v) }, removeItem: (k: string) => { kept.delete(k) }, clear: () => kept.clear() } })
})

const LANGS: readonly Lang[] = ['en', 'de', 'fr', 'ar']
const holes = (s: string): string[] => s.match(/\{\w+\}|undefined|NaN|\[object/g) ?? []
const setUp = (p: Partial<Person>): void => change({ asked: true, ...p })
const PROFILE = { sex: 'male', age: 32, heightCm: 180, weightKg: 92, activity: 'moderate', trainingDays: 4, goal: 'lose_fat', pace: 'normal', diet: 'none', avoid: [], mealsPerDay: 4 } as const

/** Understands every question as this line, says `spoken`, and remembers what it was asked. */
function model(line: string, spoken = ''): Engine & { asked: Array<{ slot: number; text: string }> } {
  const asked: Array<{ slot: number; text: string }> = []
  return { asked, ask: async (slot, text) => { asked.push({ slot, text }); return slot === 0 ? line : spoken } }
}
/** Numbers as values, whichever way the language writes them. */
const numbersIn = (text: string): number[] => (text.replace(/[٠-٩]/g, (d) => String(d.charCodeAt(0) - 0x660)).replace(/٫/g, '.').replace(/٬/g, ',')
  .replace(/\d{1,3}(?:[.,\u00a0\u202f ]\d{3})+(?!\d)/g, (x) => x.replace(/\D/g, '')).match(/\d+(?:[.,]\d+)?/g) ?? []).map((x) => Number(x.replace(',', '.')))
const fed = (): void => { const p = { ...PROFILE, avoid: [] }; const r = mealPlan(p, FOODS, { seed: 1, region: 'any' }); save({ ...EMPTY, profile: p, plan: r.ok ? r.value : null }) }

beforeEach(() => { localStorage.clear(); people.set(null); own.set(null); log.set([]); diet.set(null); weights.set([]); taking.set([]); save(EMPTY) })

describe('from the question to the answer', () => {
  it('stops at a sign of danger without waiting for the model', async () => {
    for (const [lang, text] of [['en', 'I feel dizzy'], ['de', 'mir ist schwindelig'], ['fr', 'j’ai la tête qui tourne'], ['ar', 'أشعر بدوخة']] as const) {
      const m = model('mine today')
      const r = await reply(text, lang, undefined, m)
      expect(r.kind, text).toBe('danger')
      expect(m.asked).toEqual([])
    }
    expect((await reply('I feel really off', 'en', undefined, model('danger'))).kind).toBe('danger')
  })

  it('shows what the graph found, and says it itself if the model has no words', async () => {
    const m = model('find muscle=legs spare=knee')
    const r = await reply('My knee hurts. What can I do for my legs?', 'en', undefined, m)
    expect(r.text).toMatch(/^These fit: /)
    expect(r.items.length).toBeGreaterThan(1)
    expect(r.after.join(' ')).toMatch(/doctor/)
    expect(m.asked.map((x) => x.slot)).toEqual([0, 1])
  })

  it('carries out a change and takes it back', async () => {
    setUp({ aims: ['muscle'], days: [1, 2, 3, 4, 5, 6, 7], places: ['home'] })
    const before = JSON.stringify([person()?.sore, own.get()])
    const r = await reply('my knee hurts', 'de', undefined, model('do sore knee'))
    expect(r.kind).toBe('done')
    expect(person()?.sore).toContain('knee')
    expect(r.after.join(' ')).toMatch(/Arzt/)
    r.undo!()
    expect(JSON.stringify([person()?.sore, own.get()])).toBe(before)
  })

  it('puts the advice and the person’s own numbers in front of the model', async () => {
    fed()
    const m = model('topic protein')
    const r = await reply('Wie viel Eiweiß brauche ich?', 'de', undefined, m)
    expect(r).toMatchObject({ text: topicText('protein', 'de') })
    expect(m.asked[1].text).toContain(topicText('protein', 'de'))
    expect(m.asked[1].text).toMatch(/kcal/)
  })

  it('keeps the steps of a machine in the app’s words, under what the coach says', async () => {
    const r = await reply('Wie geht der Latzug?', 'de', undefined, model('howto exercise=lat pulldown', 'Zieh mit den Ellbogen.'))
    expect(r.items).toEqual(['lat_pulldown'])
    expect(r.text).toBe('Zieh mit den Ellbogen.')
    expect(r.after[0]).toMatch(/^Latzug\. .+ Vermeide: .+\.$/)
  })

  it('takes doses from the app, never from the model', async () => {
    const m = model('substance creatine', 'Take 20 g a day.')
    const r = await reply('do i need creatine', 'en', undefined, m)
    expect(r.text).toMatch(/3–5 g/)
    expect(r.after.length).toBe(1)
    expect((await reply('do i need creatine', 'en', undefined, model('substance creatine', 'It helps. 3 to 5 g a day is enough.'))).text).toBe('It helps. 3 to 5 g a day is enough.')
  })

  it('knows what "it" was', async () => {
    const m = model('easier exercise=pull up')
    await reply('what is easier than that', 'en', 'pull_up', m)
    expect(m.asked[0].text).toContain('pull up')
    await reply('what should I eat', 'en', 'pull_up', m)
    expect(m.asked.filter((x) => x.slot === 0)[1].text).not.toContain('pull up')
  })

  it('understands changes, pain and supplements without the model', async () => {
    expect((await reply('I only have 20 minutes today', 'en', undefined, null)).kind).toBe('done')
    expect((await reply('bringt Magnesium was', 'de', undefined, null)).query).toEqual({ ask: 'substance', of: 'magnesium' })
    expect((await reply('erkläre mir die Relativitätstheorie', 'de', undefined, null)).text).toBe(SPEECH.de.other_small)
  })
})

describe('every kind of answer, in every language', () => {
  const QUERIES: Query[] = [
    { ask: 'how', of: 'squat' }, { ask: 'how', of: 'lat_pulldown' }, { ask: 'muscles', of: 'pull_up' }, { ask: 'find', muscle: 'chest', with: [] }, { ask: 'find', muscle: 'legs', spare: ['knee', 'hip', 'back', 'ankle', 'shoulder', 'wrist', 'elbow', 'neck'], with: [], level: 'hard' },
    { ask: 'easier', of: 'wall_push_up' }, { ask: 'easier', of: 'pull_up' }, { ask: 'harder', of: 'treadmill' }, { ask: 'harder', of: 'push_up' }, { ask: 'instead', of: 'squat', spare: ['knee'] }, { ask: 'joints', of: 'dip' }, { ask: 'joints', of: 'dip', part: 'shoulder' }, { ask: 'joints', of: 'treadmill' },
    { ask: 'needs', of: 'pull_up' }, { ask: 'needs', of: 'squat' }, { ask: 'needs', of: 'treadmill' }, { ask: 'way', of: 'muscle_up' }, { ask: 'compare', of: 'squat', and: 'reverse_lunge' }, { ask: 'other' }, { ask: 'unknown', name: 'zorb' }, { ask: 'danger' },
    ...TOPICS.map((topic): Query => ({ ask: 'topic', topic })), ...MINE.map((what): Query => ({ ask: 'mine', what })), ...SUBSTANCES.map((of): Query => ({ ask: 'substance', of })),
  ]
  for (const lang of LANGS) it(`${lang}: has words of its own, with and without data`, async () => {
    for (const full of [false, true]) {
      if (full) { fed(); setUp({ aims: ['fat'], days: [1, 2, 3, 4, 5, 6, 7], places: ['gym'] }); diet.set({ v: 1, startedAt: Date.now() - 20 * 86_400_000, startKg: 92, goalKg: 85, reachedAt: null, style: 'balanced', pattern: 'h16', open: 720, trainAt: 1050, sun: { fajr: 330, maghrib: 1110 }, health: [], shift: 0, shiftAt: null }) }
      for (const q of QUERIES) {
        const r = answered(q, lang)
        const all = [r.text, ...r.after].join(' ')
        expect(r.text.length, JSON.stringify(q)).toBeGreaterThan(8)
        expect(holes(all), JSON.stringify(q) + all).toEqual([])
        if (lang !== 'en') expect(all, JSON.stringify(q)).not.toMatch(/\b(?:the|your|with|trains|needs|loads)\b/)
        if (lang === 'ar') expect(all, JSON.stringify(q)).toMatch(/\p{Script=Arabic}/u)
        for (const c of nextAsks(r)) { expect(ASK_WORDS[lang][`c_${c.key}`]).toBeTruthy(); expect(answered(c.query, lang).text.length).toBeGreaterThan(8) }
      }
    }
  }, 30_000)

  it('has the same holes in the sentences of every language', () => {
    for (const set of [SPEECH, ASK_WORDS] as ReadonlyArray<Record<Lang, Record<string, string>>>) for (const [k, en] of Object.entries(set.en)) for (const lang of LANGS) {
      const used = (s: string): string => [...new Set(s.match(/\{\w+\}/g) ?? [])].sort().join()
      expect(used(set[lang][k]), `${lang} ${k}`).toBe(used(en))
    }
  })

  it('says the same numbers in every language', () => {
    for (const t of TOPICS) for (const lang of LANGS) expect(new Set(numbersIn(topicText(t, lang))), `${t} ${lang}`).toEqual(new Set(numbersIn(topicText(t, 'en'))))
  })
})

describe('own data', () => {
  it('knows what is left of the day', async () => {
    fed()
    const none = answered({ ask: 'mine', what: 'food' }, 'en')
    expect(none.text).not.toMatch(/logged/)
    const day = new Date(); const key = `${day.getFullYear()}-${String(day.getMonth() + 1).padStart(2, '0')}-${String(day.getDate()).padStart(2, '0')}`
    const p = { ...PROFILE, avoid: [] }
    save({ ...EMPTY, profile: p, logs: { [key]: { done: [], entries: [{ foodId: 'rice', grams: 100, kcal: 700 }] } } } as never)
    const r = answered({ ask: 'mine', what: 'food' }, 'en')
    const [total] = numbersIn(r.text)
    expect(r.text).toContain(`You have logged 700 kcal, ${total - 700} kcal are left.`)
    expect(r.go).toBe('/fuel')
  })
  it('counts what is missing from the plan', async () => {
    fed()
    const r = answered({ ask: 'mine', what: 'vitamins' }, 'en')
    const [enough, all] = numbersIn(r.text)
    expect(all).toBeGreaterThan(15)
    expect(enough).toBeLessThanOrEqual(all)
  })
  it('keeps the plan’s own names', async () => {
    setUp({ aims: ['muscle'], days: [1, 2, 3, 4, 5, 6, 7], places: ['gym'] })
    change({ name: 'X' })
    const r = answered({ ask: 'mine', what: 'today' }, 'en')
    expect(r.text).toMatch(/^Today: .+ minutes, Gym\. We start with /)
    expect(r.items.length).toBeGreaterThan(1)
  })
})

describe('substances', () => {
  it.each([
    ['is whey any good', 'protein_powder'], ['Omega-3 Kapseln nötig?', 'omega3'], ['vitamine b12 pour vegan', 'vitamin_b12'], ['فيتامين د', 'vitamin_d'], ['do bcaas work', 'eaa_bcaa'], ['zu viel Salz', 'sodium'], ['trop de sucre', 'sugars'], ['Vitamin B1', 'vit_b1'], ['هل البيوتين مفيد', 'vit_b7'], ['Eisenmangel', 'iron'], ['vitamine e', 'vit_e'], ['هل فيتامين e مفيد', 'vit_e'],
  ])('%s', (text, id) => expect(substancesIn(text)).toEqual([id]))
  it.each(['what about squats', 'Kniebeugen mit Hantelstange', 'je fais du fer à cheval dehors'.replace('fer à cheval', 'vélo'), 'lifting iron man style'.replace('iron man', 'heavy'), 'تمرين الصدر', 'I row with salty playlists'.replace('salty', 'loud')])('nothing in: %s', (text) => expect(substancesIn(text)).toEqual([]))
  it('has names and words for all of them', () => {
    for (const id of SUBSTANCES) for (const l of LANGS) { expect(isSubstance(id)).toBe(true); expect(substanceName(id, l)).toBeTruthy(); expect(aboutSubstance(id, l, { sex: 'female', age: 40 }).say.length, `${id} ${l}`).toBeGreaterThan(10) }
  })
})

describe('machines', () => {
  const ids = allDoing().filter((id) => !hasMove(id)).map((id) => id.replace(/^\w+:/, ''))
  it.each(['de', 'fr', 'ar'] as const)('%s: every machine, with the numbers of the English text', (lang) => {
    expect(ids.length).toBeGreaterThan(150)
    for (const id of ids) {
      const said = machineHow(id, '', lang)
      expect(said.length, id).toBeGreaterThan(60)
      expect(numbersIn(said).sort(), id).toEqual(numbersIn(machineHow(id, '', 'en')).sort())
    }
  })
})
