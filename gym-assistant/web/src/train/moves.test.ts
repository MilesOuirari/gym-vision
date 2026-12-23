import { describe, expect, it } from 'vitest'
import { MOVES } from '../moves/list'
import { LADDERS, missing, stateOf, wayTo } from '../moves/ladders'
import { COUNT_MS, type Line, nextSet, type Options, SWITCH_MS, Workout } from './engine'
import { MACHINES } from './machines'
import { ANYWHERE, instead, neighbour, possible } from './things'
import { move } from '../moves/list'

const REP = 3000
const around = { gear: ['bar', 'chair', 'dip_bars'] as const, quiet: false, passed: new Set(['push_up', 'chin_up', 'dip']) }
function start(plan: Options['plan'], o: Partial<Options> = {}) {
  const lines: Line[] = []
  const w = new Workout({ plan, around: { ...around, gear: [...around.gear] }, say: (l) => lines.push(l), ...o })
  w.setTiming({ repMs: REP, peak: 0.4 })
  w.begin()
  const run = (ms: number): void => { for (let t = 0; t < ms; t += 50) w.tick(50) }
  return { w, lines, run, keys: () => lines.map((l) => l.key), clear: () => { lines.length = 0 } }
}
const p = (id: string, sets: number, reps: number, rest = 60, role?: 'warm' | 'main') => ({ id, sets, reps, rest, role })

describe('holds', () => {
  it('counts seconds, calls the last three and ends by itself', () => {
    const { w, run, keys, clear } = start([p('plank', 2, 20)])
    w.go(); run(COUNT_MS + 100); clear()
    run(9000)
    expect(w.rep).toBe(9)
    run(11_500)
    expect(keys().filter((k) => /^say_\d$/.test(k))).toEqual(['say_3', 'say_2', 'say_1'])
    expect(keys()).toContain('say_ten_left')
    expect(w.stage).toBe('rest')
    expect(w.now.done).toEqual([{ reps: 20, load: 0 }])
  })
  it('notes a hold given up early as what it was', () => {
    const { w, run, keys } = start([p('plank', 2, 40)])
    w.go(); run(COUNT_MS + 17_200)
    w.endSet()
    expect(w.now.done[0].reps).toBe(17)
    expect(keys()).toContain('say_hold_short')
  })
})

describe('one side after the other', () => {
  it('changes sides with time to turn round, and counts what both managed', () => {
    const { w, run, keys } = start([p('split_squat', 2, 8)])
    w.go(); run(COUNT_MS + 8 * REP + 100)
    expect(w.otherSide).toBe(true)
    expect(w.stage).toBe('count')
    expect(keys()).toContain('say_other_side')
    expect(w.now.done).toHaveLength(0)
    run(SWITCH_MS + 5 * REP + 200)
    w.endSet()
    expect(w.now.done).toEqual([{ reps: 5, load: 0 }])
    expect(w.stage).toBe('rest')
  })
  it('keeps the first side if the second is not done', () => {
    const { w, run } = start([p('side_plank', 1, 20), p('squat', 1, 10)])
    w.go(); run(COUNT_MS + 20_100)
    w.endSet()
    expect(w.items[0].done).toEqual([{ reps: 20, load: 0 }])
  })
})

describe('without machines the workout flows', () => {
  it('goes on to the next movement by itself after the rest, and has said how to get into place', () => {
    const { w, run, lines } = start([p('push_up', 1, 5, 45), p('squat', 1, 5)])
    w.go(); run(COUNT_MS + 5 * REP + 100)
    expect(w.stage).toBe('rest')
    expect(w.next?.id).toBe('squat')
    expect(w.changing).toBe(true)
    expect(lines.map((l) => l.key)).toContain('setup_squat')
    run(45_100)
    expect(w.now.id).toBe('squat')
    expect(w.stage).toBe('count')
  })
  it('a circuit takes one set of each in turn', () => {
    const { w, run } = start([p('squat', 3, 2, 20), p('push_up', 3, 2, 20), p('plank', 2, 5, 20)], { style: 'circuit' })
    const order: string[] = []
    w.go()
    for (let i = 0; i < 40 && w.stage !== 'done'; i++) { run(COUNT_MS + 100); order.push(w.now.id); run(100); while (w.stage === 'set') run(500); while (w.stage === 'rest') run(500) }
    expect(order).toEqual(['squat', 'push_up', 'plank', 'squat', 'push_up', 'plank', 'squat', 'push_up'])
    expect(w.stage).toBe('done')
    expect(w.amount).toEqual({ reps: 12, secs: 10 })
  })
  it('does not ask how a warm-up felt', () => {
    const { w, run } = start([p('arm_circles', 1, 20, 10, 'warm'), p('squat', 2, 5)])
    w.go(); run(COUNT_MS + 20_100)
    expect(w.stage).toBe('rest')
    expect(w.asked).toBe('none')
  })
})

describe('easier and harder with the body alone', () => {
  it('too hard: first fewer, then the easier movement, and the sets done stay noted', () => {
    const { w, run, keys } = start([p('push_up', 4, 10)])
    w.go(); run(COUNT_MS + 10 * REP + 100)
    w.act([{ do: 'easier' }])
    expect(w.now.id).toBe('push_up')
    expect(w.now.reps).toBe(8)
    w.act([{ do: 'restSkip' }]); run(COUNT_MS + 8 * REP + 100)
    w.act([{ do: 'easier' }])
    expect(w.next?.id).toBe('knee_push_up')
    expect(keys()).toContain('say_easier_move')
    expect(w.items.map((x) => [x.id, x.sets])).toEqual([['push_up', 2], ['knee_push_up', 2]])
    w.act([{ do: 'restSkip' }])
    expect(w.now.id).toBe('knee_push_up')
    expect(w.stage).toBe('count')
  })
  it('too easy: more, then the next rung of the ladder', () => {
    const { w, run } = start([p('push_up', 3, 15)])
    w.go(); run(COUNT_MS + 15 * REP + 100)
    w.act([{ do: 'harder' }])
    expect(w.next?.id).toBe('decline_push_up')
    expect(w.next?.reps).toBe(move('decline_push_up').range[0])
  })
  it('never jumps to a skill that is not open', () => {
    expect(neighbour('push_up', 'harder', { ...ANYWHERE, gear: [] }, [], ['decline_push_up', 'diamond_push_up'])).toBeNull()
    expect(neighbour('high_pull_up', 'harder', { ...ANYWHERE, gear: ['bar'] }, [], [])).toBeNull()
    expect(neighbour('high_pull_up', 'harder', { ...ANYWHERE, gear: ['bar'], passed: new Set(['dip']) }, [], [])).toBe('muscle_up')
  })
  it('a weight means nothing here and is said so', () => {
    const { w, keys } = start([p('push_up', 3, 10)])
    w.act([{ do: 'weight', n: 20 }])
    expect(keys()).toContain('say_no_weight')
    expect(w.now.load).toBe(0)
  })
  it('takes something else that is possible here and spares what hurts', () => {
    const { w } = start([p('pull_up', 3, 5), p('dip', 3, 5), p('push_up', 2, 8)])
    w.act([{ do: 'pain', part: 'shoulder' }])
    for (const x of w.items.slice(1)) if (x.state === 'todo') expect(move(x.id).loads).not.toContain('shoulder')
    expect(instead('jump_squat', [], [], { ...ANYWHERE, quiet: true })).not.toBeNull()
    expect(move(instead('jump_squat', [], [], { ...ANYWHERE, quiet: true })!).jump).toBe(false)
  })
})

it('what to try next time follows from today', () => {
  const it = (reps: number, done: number[], feel?: 'easy' | 'good' | 'hard') => ({ id: 'push_up', reps, done: done.map((r, i) => ({ reps: r, load: 0, feel: i === done.length - 1 ? feel : undefined })) })
  expect(nextSet(it(10, [10, 10, 10], 'good'))).toBe(11)
  expect(nextSet(it(10, [10, 10, 10], 'easy'))).toBe(12)
  expect(nextSet(it(10, [10, 8, 6], 'hard'))).toBe(9)
  expect(nextSet({ id: 'plank', reps: 40, done: [{ reps: 40, load: 0, feel: 'good' }] })).toBe(44)
})

describe('the lists', () => {
  it('no movement has the name of a machine', () => { expect(MOVES.filter((m) => MACHINES.some((x) => x.id === m.id))).toEqual([]) })
  it('every ladder gets harder and exists', () => {
    for (const l of LADDERS) for (const [i, r] of l.rungs.entries()) {
      const m = move(r.id)
      if (i) expect(m.level, `${l.id}: ${r.id}`).toBeGreaterThanOrEqual(move(l.rungs[i - 1].id).level)
      for (const a of r.after) expect(LADDERS.some((x) => x.rungs.some((y) => y.id === a)), a).toBe(true)
    }
  })
  it('there is a way to every rung that starts with something open', () => {
    const none = new Set<string>()
    for (const l of LADDERS) for (const r of l.rungs) {
      const way = wayTo(r.id, none)
      expect(way.at(-1)).toBe(r.id)
      const passed = new Set<string>()
      for (let guard = 0; guard < 60 && stateOf(r.id, passed) !== 'passed'; guard++) {
        const next = way.find((id) => stateOf(id, passed) === 'open')
        expect(next, `stuck on the way to ${r.id}: ${way.map((x) => `${x} needs ${missing(x, passed)}`).join('; ')}`).toBeDefined()
        passed.add(next!)
      }
    }
  })
  it('something can be trained for every job with nothing at all, except pulling down and dips', () => {
    const jobs = new Set(MOVES.filter((m) => possible(m, ANYWHERE)).map((m) => m.job))
    for (const j of ['push', 'overhead', 'core', 'legs', 'hinge', 'cardio', 'warm', 'skill'] as const) expect(jobs.has(j), j).toBe(true)
  })
})
