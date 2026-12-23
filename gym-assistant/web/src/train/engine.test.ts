import { describe, expect, it } from 'vitest'
import { hasMove } from '../moves/list'
import { hasDemo } from '../machines/registry'
import type { Action } from './actions'
import { COUNT_MS, type Line, type Options, Workout } from './engine'
import { type BodyPart, FIRST_WORKOUT, firstLoad, machine, MACHINES, standIn } from './machines'
import { thing } from './things'
import { en } from './words/en'

const REP = 4000
function start(memory = {}) {
  const lines: Line[] = []
  const w = new Workout({ plan: FIRST_WORKOUT, memory, bodyKg: 70, say: (l) => lines.push(l) })
  w.setTiming({ repMs: REP, peak: 0.4 })
  w.begin()
  const keys = (): string[] => lines.map((l) => l.key)
  const run = (ms: number): void => { for (let t = 0; t < ms; t += 50) w.tick(50) }
  const set = (): void => { w.go(); run(COUNT_MS + w.now.reps * REP + 400) }
  return { w, lines, keys, run, set, clear: () => { lines.length = 0 } }
}

describe('a set', () => {
  it('counts in, leads every repetition and rests', () => {
    const { w, keys, run, clear } = start()
    expect(w.stage).toBe('ready')
    clear()
    w.go()
    run(COUNT_MS)
    expect(keys()).toEqual(['say_3', 'say_2', 'say_1', 'say_go'])
    expect(w.stage).toBe('set')
    run(REP * 0.5)
    expect(w.moment).toBeCloseTo(0.5, 1)
    expect(keys()).toContain('say_back')
    run(REP * 9)
    expect(w.rep).toBe(9)
    expect(keys()).toContain('say_last_rep')
    run(REP * 0.6)
    expect(w.stage).toBe('rest')
    expect(w.now.done).toEqual([{ reps: 10, load: 35 }])
    expect(w.asked).toBe('effort')
  })

  it('goes on by itself after the rest', () => {
    const { w, set, run, keys } = start()
    set()
    run(91_000)
    expect(keys()).toContain('say_ten_seconds')
    expect(w.stage).toBe('count')
    expect(w.setNo).toBe(2)
  })

  it('stands still while paused', () => {
    const { w, run } = start()
    w.go(); run(COUNT_MS + REP * 1.5)
    w.act([{ do: 'pause' }])
    const { rep, moment } = w
    run(20_000)
    expect([w.rep, w.moment]).toEqual([rep, moment])
    w.act([{ do: 'resume' }])
    run(REP)
    expect(w.rep).toBe(rep + 1)
  })

  it('slows the figure down', () => {
    const { w, run } = start()
    w.act([{ do: 'slower' }])
    w.go(); run(COUNT_MS + REP * 5)
    expect(w.rep).toBe(4)
  })

  it('takes "I did 8" as the end of the set and "make it 6" as a wish', () => {
    const { w, run } = start()
    w.go(); run(COUNT_MS + REP * 3.2)
    w.act([{ do: 'reps', n: 6 }])
    expect(w.phase).toBe('set')
    expect(w.now.reps).toBe(6)
    run(REP * 2)
    w.act([{ do: 'reps', n: 5 }])
    expect(w.now.done[0].reps).toBe(5)
    expect(w.stage).toBe('rest')
  })
})

describe('asking whether the person feels unwell', () => {
  it('holds the clock until there is an answer', () => {
    const { w, set, keys } = start()
    set()
    expect(w.stage).toBe('rest')
    w.hold()
    expect(keys()).toContain('say_ask_unwell')
    const left = w.left
    w.tick(5000)
    expect(w.left).toBe(left)
    w.release()
    w.tick(1000)
    expect(w.left).toBe(left - 1000)
  })
})

describe('pain after the last set of a machine', () => {
  for (const wish of ['swap', 'skip'] as const) {
    it(`goes to the next machine and leaves it in place (${wish})`, () => {
      const { w, set, keys } = start()
      const next = w.items[1].id
      for (let i = w.now.sets; i > 0; i--) { set(); if (i > 1) { w.act([{ do: 'resume' }]); if (w.stage === 'rest') w.go() } }
      expect(w.stage).toBe('rest')
      keys()
      w.act([{ do: 'pain', part: 'knee' }, wish === 'swap' ? { do: 'swap', why: 'other' } : { do: 'skip' }])
      expect(w.stage).toBe('ready')
      expect(w.now.id).toBe(next)
      expect(keys()).not.toContain('say_instead')
    })
  }
})

describe('the whole workout', () => {
  it('goes through all five machines and remembers the weights', () => {
    const { w, run, set, keys } = start()
    for (let guard = 0; guard < 40 && w.stage !== 'done'; guard++) {
      if (w.stage === 'ready') set()
      else if (w.stage === 'rest') { if (w.asked === 'effort') w.act([{ do: 'good' }]); w.go(); if (w.phase === 'set') run(COUNT_MS + w.now.reps * REP + 400) }
    }
    expect(w.stage).toBe('done')
    expect(w.setsDone).toBe(13)
    expect(keys().filter((k) => k === 'say_done')).toHaveLength(1)
    expect(Object.keys(w.learned())).toHaveLength(5)
    expect(w.learned().leg_press_horizontal).toEqual({ load: 35, reps: 11 })
    const { w: again } = start(w.learned())
    expect(again.now.why).toBe('last')
    expect(again.asked).toBe('none')
  })
  it('takes about half an hour', () => {
    const min = new Workout({ plan: FIRST_WORKOUT }).remaining() / 60_000
    expect(min).toBeGreaterThan(22)
    expect(min).toBeLessThan(38)
  })
})

describe('weights', () => {
  it('goes down when it was too hard and asks how many', () => {
    const { w, set } = start()
    set()
    w.act([{ do: 'easier' }])
    expect(w.now.load).toBe(30)
    expect(w.now.done[0].feel).toBe('hard')
    expect(w.asked).toBe('reps')
    w.act([{ do: 'reps', n: 7 }])
    expect(w.now.done[0].reps).toBe(7)
    expect(w.now.reps).toBe(10)
  })
  it('goes up in bigger steps while the weight is being found', () => {
    const { w, set } = start()
    set()
    w.act([{ do: 'harder' }])
    expect(w.now.load).toBe(45)
    const known = start({ leg_press_horizontal: { load: 60, reps: 10 } })
    known.set()
    known.w.act([{ do: 'harder' }])
    expect(known.w.now.load).toBe(65)
  })
  it('asks before a weight that looks like a slip', () => {
    const { w, set } = start({ leg_press_horizontal: { load: 40, reps: 10 } })
    set()
    w.act([{ do: 'weight', n: 140 }])
    expect(w.now.load).toBe(40)
    expect(w.doubt).toBe(140)
    w.act([{ do: 'no' }])
    expect([w.now.load, w.doubt]).toEqual([40, null])
    w.act([{ do: 'weight', n: 140 }]); w.act([{ do: 'yes' }])
    expect(w.now.load).toBe(140)
  })
  it('lets the person choose the first weight freely', () => {
    const { w } = start()
    w.act([{ do: 'weight', n: 80 }])
    expect(w.now.load).toBe(80)
  })
  it('never goes below the lightest plate', () => {
    const { w } = start()
    w.act([{ do: 'weight', n: 5 }]); w.act([{ do: 'easier' }])
    expect(w.now.load).toBe(5)
    expect(w.now.reps).toBe(8)
  })
})

describe('pain and feeling unwell', () => {
  it('stops the set at once, offers a machine that spares the joint, and changes the later ones too', () => {
    const { w, run, keys } = start()
    w.go(); run(COUNT_MS + REP * 4)
    w.act([{ do: 'pain', part: 'knee' }])
    expect(w.stage).toBe('ready')
    expect(w.asked).toBe('swap')
    expect(keys()).toContain('say_pain')
    expect(w.items.find((x) => x.id === 'seated_leg_curl')).toBeUndefined()
    w.act([{ do: 'yes' }])
    expect(machine(w.now.id).loads).not.toContain('knee')
    expect(w.now.state).toBe('todo')
  })
  it.each(['knee', 'back', 'shoulder', 'elbow', 'wrist', 'neck', 'hip', 'ankle'] as BodyPart[])('never gives a sore %s anything to do afterwards', (part) => {
    const { w } = start()
    w.act([{ do: 'pain', part }, { do: 'swap', why: 'other' }])
    for (let guard = 0; guard < 80 && w.stage !== 'done'; guard++) {
      expect(machine(w.now.id).loads, w.now.id).not.toContain(part)
      w.go(); w.tick(COUNT_MS); w.endSet(10)
    }
    expect(w.stage).toBe('done')
  })
  it('does not ask what was said in the same breath', () => {
    const { w, keys, clear } = start()
    clear()
    w.act([{ do: 'pain', part: 'knee' }, { do: 'swap', why: 'other' }])
    expect(keys()).toEqual(['say_pain', 'say_instead', 'say_plan', 'say_first_time'])
  })
  it('goes on with the same machine only when told twice', () => {
    const { w } = start()
    w.act([{ do: 'pain', part: 'knee' }])
    w.act([{ do: 'resume' }])
    expect([w.stage, w.asked]).toEqual(['ready', 'swap'])
    w.act([{ do: 'resume' }])
    expect(w.stage).toBe('count')
    expect(w.sore).toEqual([])
  })
  it('ends everything when someone feels unwell, whatever else they say', () => {
    const { w, run } = start()
    w.go(); run(COUNT_MS + REP)
    w.act([{ do: 'harder' }, { do: 'unwell' }])
    expect(w.stage).toBe('unwell')
    run(200_000)
    w.act([{ do: 'resume' }]); w.act([{ do: 'yes' }]); w.go()
    expect(w.stage).toBe('unwell')
    w.carryOn()
    expect(w.stage).toBe('ready')
  })
})

describe('changes of plan', () => {
  it('comes back to a taken machine once, then takes another', () => {
    const { w } = start()
    w.act([{ do: 'swap', why: 'taken' }])
    expect(w.now.id).toBe('seated_chest_press_machine')
    expect(w.items.at(-1)?.id).toBe('leg_press_horizontal')
    while (w.now.id !== 'leg_press_horizontal') w.act([{ do: 'skip' }])
    w.act([{ do: 'swap', why: 'taken' }])
    expect(w.now.id).toBe('leg_press_45')
  })
  it('fits into the minutes that are left', () => {
    for (const n of [30, 20, 15, 10, 6]) {
      const { w } = start()
      w.act([{ do: 'time', n }])
      expect(w.remaining() / 60_000, `${n} min`).toBeLessThanOrEqual(n)
      expect(w.now.state).toBe('todo')
    }
    const { w } = start()
    w.act([{ do: 'time', n: 20 }])
    expect(w.items.filter((x) => x.state === 'todo').length).toBeGreaterThanOrEqual(3)
  })
  it('takes it easier on a tired day', () => {
    const { w } = start()
    w.act([{ do: 'tired' }])
    expect(w.items.map((x) => x.sets)).toEqual([2, 2, 2, 1, 1])
    expect(w.now.load).toBe(30)
  })
  it('changes sets, rest and repetitions', () => {
    const { w, set } = start()
    w.act([{ do: 'sets', n: 2 }, { do: 'reps', n: 8 }, { do: 'rest', n: 120 }])
    set()
    expect(w.left).toBeGreaterThan(118_000)
    w.act([{ do: 'restMore' }])
    expect(w.left).toBeGreaterThan(148_000)
    w.act([{ do: 'restSkip' }])
    expect(w.phase).toBe('set')
    expect(w.now.reps).toBe(8)
  })
})

describe('machines', () => {
  it('has a 3D demonstration and words for every one', () => {
    for (const x of MACHINES) {
      expect(hasDemo(x.id), x.id).toBe(true)
      expect(en).toHaveProperty(`setup_${x.id}`)
      expect(en).toHaveProperty(`form_${x.id}`)
      expect(firstLoad(x, 60)).toBeLessThanOrEqual(35)
    }
  })
  it('replaces like with like', () => {
    expect(standIn('leg_press_horizontal', [], [])?.id).toBe('leg_press_45')
    expect(standIn('seated_chest_press_machine', [], ['shoulder'])?.id).toBe('triceps_extension_machine')
    expect(standIn('ab_crunch_machine', [], ['back'])).toBeNull()
  })
})

it.each(['machines', 'the body, sets', 'the body, circuit'] as const)('survives anything that can be said, in any order: %s', (what) => {
  const body = [['jumping_jack', 1, 30, 8, 'warm'], ['push_up', 3, 10, 45], ['split_squat', 3, 8, 45], ['pull_up', 2, 5, 60], ['side_plank', 2, 20, 20], ['tuck_front_lever', 2, 8, 90]].map(([id, sets, reps, rest, role]) => ({ id, sets, reps, rest, role })) as Options['plan'] & { id: string }[]
  const all: Action[] = [
    ...(['easier', 'harder', 'good', 'slower', 'faster', 'pause', 'resume', 'restMore', 'restSkip', 'skip', 'tired', 'stop', 'repeat', 'yes', 'no', 'none', 'unwell'] as const).map((d) => ({ do: d })),
    ...(['weight', 'weightBy', 'reps', 'sets', 'rest', 'time'] as const).flatMap((d) => [0, 1, 3, 12, 45, 200, 999].map((n) => ({ do: d, n }))), { do: 'weightBy', n: -200 },
    { do: 'swap', why: 'taken' }, { do: 'swap', why: 'other' }, { do: 'pain', part: 'knee' }, { do: 'pain', part: 'back' }, { do: 'pain', part: 'other' }, { do: 'pain', part: 'shoulder' },
    ...(['muscles', 'setup', 'form', 'left', 'why', 'weight'] as const).map((about) => ({ do: 'ask' as const, about })),
  ]
  let seed = 7
  const r = (n: number): number => { seed = (seed * 1103515245 + 12345) % 2147483648; return Math.floor((seed / 2147483648) * n) }
  for (let game = 0; game < 250; game++) {
    const seen: Line[] = []
    const w = new Workout(what === 'machines' ? { plan: FIRST_WORKOUT, say: (l) => seen.push(l) } : { plan: body, style: what === 'the body, sets' ? 'sets' : 'circuit', around: { gear: ['bar', 'chair', 'wall'], quiet: game % 2 === 0, passed: new Set(['push_up', 'pull_up']) }, say: (l) => seen.push(l) })
    w.begin()
    for (let i = 0; i < 120; i++) {
      const pick = r(10)
      // The endings are left out most of the time, so that the games get somewhere.
      const a = all[r(all.length)]
      if (pick < 6 && (game % 5 === 0 || (a.do !== 'stop' && a.do !== 'unwell'))) w.act([a])
      else if (pick === 6) w.go()
      else if (pick === 7) w.endSet()
      else if (pick === 8) w.carryOn()
      for (let t = 0, end = r(60); t < end; t++) w.tick(500)
      const it = w.now
      expect(it, 'a machine is current').toBeDefined()
      expect(Number.isFinite(it.load) && it.load >= 0 && it.load <= 500).toBe(true)
      expect(it.reps, JSON.stringify([it, a, seen.slice(-4)])).toBeGreaterThan(0)
      expect(it.reps).toBeLessThanOrEqual(thing(it.id).unit === 'secs' ? 600 : 45)
      expect(w.moment).toBeGreaterThanOrEqual(0)
      expect(w.moment).toBeLessThan(1)
      if (w.stage === 'set' || w.stage === 'count' || w.stage === 'ready') {
        expect(it.state, `${w.stage} on ${it.id}`).toBe('todo')
        if (w.stage !== 'ready') for (const p of w.sore) expect(thing(it.id).loads).not.toContain(p)
      }
      expect(new Set(w.items.map((x) => x.id)).size).toBe(w.items.length)
    }
    for (const l of seen) if (!/^(setup|form)_/.test(l.key) || !hasMove(l.key.replace(/^\w+?_/, ''))) expect(en, l.key).toHaveProperty(l.key)
  }
}, 30_000)
