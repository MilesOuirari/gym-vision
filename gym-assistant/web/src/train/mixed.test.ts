import { describe, expect, it } from 'vitest'
import { equipmentById } from '../app/catalogue'
import { demosNow, loadDemos } from '../machines/registry'
import { hasMove } from '../moves/list'
import { kcalOfItems, kcalOfSet, validLog } from '../person/log'
import { FRESH, type Person, validPerson } from '../person/person'
import { aroundOf, buildSession, type Focus, minutesOf, validSession } from '../session/build'
import { Workout } from './engine'
import { equipmentOf, firstLoad, isWeighted, type Kit, KITS, kitOf, leastOf, LIFTS, machine, MACHINES } from './machines'
import { validMemory } from './memory'
import { choices, kitFor, thing } from './things'
import { sentence } from './words'
import { liftText } from './words/lifts'

const PICTURES = Object.keys(import.meta.glob('/public/lifts/*.webp'))
const LANGS = ['en', 'de', 'fr', 'ar'] as const
const who = (x: Partial<Person>): Person => validPerson({ ...FRESH, places: ['gym'], ...x })!
const gym = (p: Person, focus: Focus = 'full', minutes = 45, more = {}) => buildSession(p, { focus, place: 'gym', minutes, ...more })
const kits = (s: ReturnType<typeof gym>): Set<string> => new Set(s.steps.filter((x) => x.role === 'main').map((x) => kitFor(x.id)))

describe('cables and free weights', () => {
  it('each has its movement in 3D, a picture, its equipment and words in four languages', async () => {
    for (const x of LIFTS) {
      expect(equipmentById(equipmentOf(x.id)), x.id).toBeDefined()
      await loadDemos(x.demo!.on)
      expect(demosNow(x.demo!.on)?.[x.demo!.n], x.id).toBeDefined()
      expect(PICTURES.includes(`/public/lifts/${x.id}.webp`), x.id).toBe(true)
      for (const l of LANGS) for (const k of ['name', 'setup', 'form'] as const) expect(liftText(x.id, l)?.[k]?.length, `${x.id} ${l} ${k}`).toBeGreaterThan(5)
      expect(MACHINES.some((m) => m.id === x.id) || hasMove(x.id), x.id).toBe(false)
    }
  })
  it('start light, but never lighter than the empty bar', () => {
    for (const x of LIFTS) for (const kg of [45, 75, 110]) { const l = firstLoad(x, kg); expect(l, x.id).toBeGreaterThanOrEqual(leastOf(x)); expect(l * (x.pair ? 2 : 1), `${x.id} ${kg}`).toBeLessThanOrEqual(Math.max(20, kg * 0.55)) }
    const w = new Workout({ plan: [{ id: 'bench_press', sets: 3, reps: 8, rest: 60 }], bodyKg: 50 })
    w.begin(); for (let i = 0; i < 9; i++) w.act([{ do: 'easier' }])
    expect(w.now.load).toBe(20)
  })
  it('are remembered, logged and said by name', () => {
    expect(validMemory({ machines: { bench_press: { load: 40, reps: 8 } } }).machines.bench_press).toEqual({ load: 40, reps: 8 })
    expect(validLog([{ at: 1, kind: 'gym', minutes: 30, kcal: 100, items: [{ id: 'cable_fly', sets: [{ n: 10, kg: 5 }] }] }])[0].items).toHaveLength(1)
    const said: string[] = []
    const w = new Workout({ plan: [{ id: 'dumbbell_bench_press', sets: 2, reps: 8, rest: 60 }], say: (l) => said.push(sentence(l, 'en', 'kg')) })
    w.begin()
    expect(said.join(' ')).toMatch(/Dumbbell bench press.*in each hand/)
    expect(said.join(' ')).not.toMatch(/machine/i)
    for (const l of LANGS) for (const x of LIFTS) expect(sentence({ key: `setup_${x.id}` }, l, 'kg')).toBe(liftText(x.id, l).setup)
  })
})

describe('a mixed plan', () => {
  it('uses more than one kind of equipment', () => {
    for (const since of ['new', 'some', 'years'] as const) for (const focus of ['full', 'upper', 'push', 'pull'] as Focus[]) for (let turn = 0; turn < 40; turn += 8) {
      const s = gym(who({ since }), focus, 45, { turn })
      expect(kits(s).size, `${since} ${focus} ${turn}: ${s.steps.map((x) => x.id)}`).toBeGreaterThanOrEqual(2)
      expect(minutesOf(s)).toBeLessThanOrEqual(48)
      expect(validSession(s)).toEqual(s)
    }
    const all = new Set(['full', 'upper', 'lower'].flatMap((f) => [...kits(gym(who({ since: 'some' }), f as Focus, 60))]))
    for (const k of KITS) expect(all).toContain(k)
  })
  it('keeps to what is wanted, and never plans what is not there', () => {
    for (const only of KITS) for (const focus of ['full', 'push', 'pull', 'lower'] as Focus[]) for (const x of gym(who({ since: 'some', kits: [only] }), focus).steps) if (isWeighted(x.id)) {
      // a job that this kind cannot do falls back to another
      if (kitOf(machine(x.id)) !== only) expect(['legs', 'hams', 'core', 'pull', 'push'], x.id).toContain(machine(x.id).job)
    }
    expect([...kits(gym(who({ since: 'some', kits: ['free'] }), 'push'))].filter((k) => k === 'machine' || k === 'cable')).toEqual([])
    const p = who({ since: 'some', never: ['flat_bench', 'power_rack', 'lat_pulldown'] })
    for (let mix = 0; mix < 10; mix++) for (const x of gym(p, 'full', 60, { mix }).steps) expect(p.never).not.toContain(equipmentOf(x.id))
  })
  it('gives no barbells to beginners, and no free weights where a doctor should be asked', () => {
    for (let mix = 0; mix < 10; mix++) for (const focus of ['full', 'lower', 'push', 'pull'] as Focus[]) {
      for (const x of gym(who({}), focus, 60, { mix }).steps) if (isWeighted(x.id)) expect(machine(x.id).skilled, x.id).toBeFalsy()
      for (const x of gym(who({ since: 'years', care: true }), focus, 60, { mix }).steps) if (isWeighted(x.id)) expect(kitOf(machine(x.id)), x.id).not.toBe('free')
    }
  })
  it('begins with the big lifts and leaves heavy ones out of a core day', () => {
    for (const since of ['new', 'some', 'years'] as const) for (let mix = 0; mix < 10; mix++) {
      const ids = (f: Focus): string[] => gym(who({ since }), f, 45, { mix }).steps.filter((x) => x.role === 'main').map((x) => x.id)
      for (const f of ['pull', 'full', 'upper'] as Focus[]) expect(ids(f), `${since} ${f} ${mix}`).toContain('lat_pulldown')
      expect(ids('pull')[0]).not.toMatch(/curl/)
      expect(ids('core').join()).not.toMatch(/deadlift|squat|press|curl/)
    }
  })
  it('stays the same for a while, so that weights can grow, and changes when asked', () => {
    const p = who({ since: 'some' })
    const ids = (o: object): string => gym(p, 'full', 45, o).steps.map((x) => x.id).join()
    expect(ids({ turn: 1 })).toBe(ids({ turn: 6 }))
    expect(new Set([0, 1, 2, 3].map((mix) => ids({ mix }))).size).toBeGreaterThan(1)
  })
})

describe('something else instead', () => {
  const around = (x: Partial<Person> = {}) => aroundOf(who({ since: 'some', ...x }), { place: 'gym' })
  it('offers other kinds of equipment for the same muscles, for everything in a gym plan', () => {
    for (const x of [...MACHINES, ...LIFTS]) {
      const l = choices(x.id, [x.id], [], around())
      expect(l.length, x.id).toBeGreaterThanOrEqual(x.id === 'rotary_torso' ? 1 : 2)
      expect(new Set(l).size).toBe(l.length)
      for (const id of l) expect(thing(id).main.some((m) => x.main.includes(m)), `${x.id} → ${id}`).toBe(true)
    }
    const k = new Set(choices('seated_chest_press_machine', [], [], around()).map(kitFor))
    expect([...k].sort()).toEqual(['body', 'cable', 'free', 'machine'])
  })
  it('spares what hurts and leaves out what is not there', () => {
    for (const id of choices('bench_press', [], ['elbow'], around())) expect(thing(id).loads).not.toContain('elbow')
    expect(choices('seated_chest_press_machine', [], [], around({ never: ['flat_bench'] }))).not.toContain('dumbbell_bench_press')
  })
  const plan = [{ id: 'leg_press_horizontal', sets: 3, reps: 10, rest: 60 }, { id: 'bench_press', sets: 3, reps: 8, rest: 60 }, { id: 'lat_pulldown', sets: 2, reps: 10, rest: 60 }]
  const at = (): Workout => new Workout({ plan, around: around(), bodyKg: 75 })
  const run = (w: Workout, until: () => boolean): void => { for (let i = 0; i < 6000 && !until(); i++) w.tick(100) }
  it('before the start: swap, put to the end, leave out', () => {
    const w = at()
    w.choose(1, 'dumbbell_bench_press')
    expect(w.items.map((x) => x.id)).toEqual(['leg_press_horizontal', 'dumbbell_bench_press', 'lat_pulldown'])
    expect(w.items[1].load).toBe(8)
    w.later(0)
    expect(w.items.map((x) => x.id)).toEqual(['dumbbell_bench_press', 'lat_pulldown', 'leg_press_horizontal'])
    expect(w.canWait(2)).toBe(false)
    w.drop(1); w.drop(0); w.drop(0)
    expect(w.items).toHaveLength(1)
    w.begin()
    expect(w.now.id).toBe('leg_press_horizontal')
  })
  it('in the middle: what was done stays, only the sets left go to the other one', () => {
    const w = at()
    w.begin(); w.go(); run(w, () => w.stage === 'rest')
    expect(w.target).toBe(0)
    w.choose(0, 'back_squat')
    expect(w.now.id).toBe('back_squat')
    expect(w.now.sets).toBe(2)
    expect(w.stage).toBe('ready')
    expect(w.items[0].done).toHaveLength(1)
    // the machine is free again later
    w.later(w.target)
    expect(w.now.id).toBe('bench_press')
    expect(w.items.at(-1)!.id).toBe('back_squat')
    w.choose(w.target, 'cable_fly')
    expect(w.now.id).toBe('cable_fly')
  })
  it('between two exercises it is the coming one that changes', () => {
    const w = at()
    w.begin()
    for (let i = 0; i < 3; i++) { w.go(); run(w, () => w.stage === 'rest') }
    expect(w.changing).toBe(true)
    w.choose(w.target, 'cable_chest_press')
    expect(w.now.id).toBe('cable_chest_press')
    expect(w.items[0].done).toHaveLength(3)
  })
  it('half done and then taken: the rest of it comes at the end', () => {
    const w = at()
    w.begin(); w.go(); run(w, () => w.stage === 'rest')
    w.later(w.target)
    expect(w.now.id).toBe('bench_press')
    expect(w.items.at(-1)).toMatchObject({ id: 'leg_press_horizontal', state: 'todo' })
    let n = 0
    while (w.stage !== 'done' && n++ < 40) { if (w.stage === 'ready') w.go(); w.tick(100); run(w, () => w.stage === 'ready' || w.stage === 'done') }
    expect(w.items.find((x) => x.id === 'leg_press_horizontal')!.done).toHaveLength(3)
  })
  it('not there: not offered again', () => {
    const w = at()
    expect(w.choices(0)).toContain('back_squat')
    w.avoid('back_squat')
    expect(w.choices(0)).not.toContain('back_squat')
  })
  it('nothing happens during a set', () => {
    const w = at()
    w.begin(); w.go(); run(w, () => w.stage === 'set')
    w.choose(0, 'back_squat'); w.later(0); w.drop(0)
    expect(w.now.id).toBe('leg_press_horizontal')
    expect(w.stage).toBe('set')
  })
})

describe('energy', () => {
  /** Sets of ten with 90 s of rest, as MET over the whole time. */
  const met = (id: string, kg: number, body = 75): number => { const min = (10 * (37 + 90)) / 60; return kcalOfItems([{ id, sets: Array.from({ length: 10 }, () => ({ n: 10, kg })) }], min, body) / (body * (min / 60)) }
  it('agrees with the measured values for weight training: 3.5 in general, 5 for squats', () => {
    expect(met('bench_press', 40)).toBeGreaterThan(3); expect(met('bench_press', 40)).toBeLessThan(4)
    expect(met('back_squat', 60)).toBeGreaterThan(4.2); expect(met('back_squat', 60)).toBeLessThan(5.8)
    expect(met('dumbbell_curl', 8)).toBeLessThan(3.3)
  })
  it('more weight, more repetitions, both hands and both sides cost more', () => {
    const k = (id: string, n: number, kg: number): number => kcalOfSet(id, { n, kg }, 75)
    expect(k('bench_press', 10, 60)).toBeGreaterThan(k('bench_press', 10, 40))
    expect(k('bench_press', 12, 40)).toBeGreaterThan(k('bench_press', 8, 40))
    expect(k('dumbbell_bench_press', 10, 20)).toBeCloseTo(k('bench_press', 10, 40), 5)
    expect(k('one_arm_cable_row', 10, 10)).toBeGreaterThan(k('cable_curl', 10, 10) * 1.7)
    for (const x of [...MACHINES, ...LIFTS]) { const c = k(x.id, 10, firstLoad(x, 75)); expect(c, x.id).toBeGreaterThan(1.5); expect(c, x.id).toBeLessThan(16) }
  })
  it('the total only grows while training goes on', () => {
    const w = new Workout({ plan: [{ id: 'bench_press', sets: 3, reps: 8, rest: 60 }], bodyKg: 75 })
    const total = (): number => kcalOfItems(w.items.map((x) => ({ id: x.id, sets: x.done.map((d) => ({ n: d.reps, kg: d.load })) })), w.elapsed / 60_000, 75)
    w.begin(); w.go()
    let last = 0
    for (let i = 0; i < 4000 && w.stage !== 'done'; i++) { w.tick(100); if (w.stage === 'ready') w.go(); expect(total()).toBeGreaterThanOrEqual(last); last = total() }
    expect(last).toBeGreaterThan(10)
  })
})

it('the wish for a kind of equipment is kept, and never empty', () => {
  expect(who({ kits: ['cable'] }).kits).toEqual(['cable'])
  expect(who({ kits: [] }).kits).toEqual([...KITS] as Kit[])
  expect(validPerson({ ...FRESH, kits: undefined })!.kits).toEqual([...KITS])
})
