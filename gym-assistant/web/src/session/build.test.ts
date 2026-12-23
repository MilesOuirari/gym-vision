import { describe, expect, it } from 'vitest'
import { move, hasMove } from '../moves/list'
import { stateOf } from '../moves/ladders'
import { type BodyPart } from '../train/machines'
import { thing } from '../train/things'
import { type Aim, AIMS, FRESH, GEAR, gearAt, type Person, type Place, rungsFrom, type Since, validPerson } from '../person/person'
import { bestAt, buildSession, type Focus, FOCUSES, minutesOf, newlyPassed, validSession } from './build'

const who = (x: Partial<Person>): Person => validPerson({ ...FRESH, ...x })!
const all: { p: Person; place: Place; focus: Focus; minutes: number }[] = []
for (const since of ['new', 'some', 'years'] as Since[]) for (const aim of AIMS as Aim[]) for (const place of ['gym', 'home', 'park'] as Place[]) for (const focus of FOCUSES) for (const minutes of [10, 20, 30, 45, 60]) {
  const best = since === 'new' ? { push: 2, pull: 0, squat: 10, plank: 15 } : since === 'some' ? { push: 15, pull: 4, squat: 30, plank: 50 } : { push: 35, pull: 12, squat: 60, plank: 120 }
  all.push({ p: who({ since, aims: [aim], best, passed: rungsFrom(best, since), gear: since === 'some' ? [...GEAR] : [], skill: 'front_lever' }), place, focus, minutes })
}
const name = (x: (typeof all)[number]): string => `${x.p.since} ${x.p.aims[0]} ${x.place} ${x.focus} ${x.minutes}`

describe('sessions for all sorts of people', () => {
  it('fill the time without running over', () => {
    for (const x of all) {
      const s = buildSession(x.p, x)
      const m = minutesOf(s)
      expect(m, name(x)).toBeLessThanOrEqual(x.minutes + 3)
      expect(m, `${name(x)}: ${s.steps.map((y) => `${y.id} ${y.sets}×${y.reps}`).join(', ')}`).toBeGreaterThanOrEqual(x.focus === 'core' ? Math.min(x.minutes * 0.6, 16) : Math.min(x.minutes * 0.6, 22))
    }
  })
  it('have a warm-up and at least two movements, none twice, all possible there', () => {
    for (const x of all) {
      const s = buildSession(x.p, x)
      const ids = s.steps.map((y) => y.id)
      expect(new Set(ids).size, `${name(x)} ${ids}`).toBe(ids.length)
      expect(s.steps.filter((y) => y.role === 'main').length, name(x)).toBeGreaterThanOrEqual(2)
      if (x.focus !== 'light') expect(s.steps[0].role, name(x)).toBe('warm')
      const gear = gearAt(x.p, x.place)
      for (const id of ids) if (hasMove(id)) for (const n of move(id).needs) expect(gear, `${name(x)}: ${id}`).toContain(n)
      expect(validSession(s)).toEqual(s)
    }
  })
  it('never put a locked skill in front of anyone', () => {
    for (const x of all) for (const y of buildSession(x.p, x).steps) if (hasMove(y.id)) expect(stateOf(y.id, new Set(x.p.passed)) === 'locked' && move(y.id).level > 5, `${name(x)}: ${y.id}`).toBe(false)
  })
  it('spare whatever hurts, keep quiet when asked, and stay gentle when a doctor should be asked', () => {
    for (const part of ['knee', 'back', 'shoulder', 'wrist', 'elbow'] as BodyPart[]) for (const x of all.filter((_, i) => i % 5 === 0)) {
      const s = buildSession({ ...x.p, sore: [part] }, x)
      for (const y of s.steps) expect(thing(y.id).loads, `${name(x)}: ${y.id}`).not.toContain(part)
    }
    for (const x of all) {
      for (const y of buildSession(x.p, { ...x, quiet: true }).steps) if (hasMove(y.id)) expect(move(y.id).jump, y.id).toBe(false)
      if (x.place !== 'gym') for (const y of buildSession({ ...x.p, care: true }, x).steps) expect(move(y.id).level, `${name(x)}: ${y.id}`).toBeLessThanOrEqual(x.focus === 'skill' ? 8 : 2)
    }
  })
  it('push and pull are both there when the whole body is trained and there is something to pull on', () => {
    for (const x of all.filter((y) => y.focus === 'full' && y.minutes >= 30)) {
      const jobs = buildSession(x.p, x).steps.map((y) => thing(y.id).job)
      expect(jobs.includes('push') || jobs.includes('overhead') || jobs.includes('dip'), name(x)).toBe(true)
      expect(jobs.includes('pull') || jobs.includes('row'), `${name(x)} ${jobs}`).toBe(true)
      expect(jobs.includes('legs'), name(x)).toBe(true)
    }
  })
  it('work on the way to the skill first', () => {
    const p = who({ since: 'some', aims: ['skills'], skill: 'full_planche', places: ['park'], passed: ['push_up'] })
    const first = buildSession(p, { focus: 'skill', place: 'park', minutes: 45 }).steps.filter((x) => x.role === 'main')[0]
    expect(['frog_stand', 'planche_lean', 'support_hold', 'decline_push_up']).toContain(first.id)
  })
  it('never asks for more push-ups, pull-ups, squats or seconds than the level check showed', () => {
    for (const x of all) for (const y of buildSession(x.p, x).steps) { const best = bestAt(x.p, y.id); if (best !== undefined) expect(y.reps, `${name(x)}: ${y.id}`).toBeLessThanOrEqual(best) }
  })
  it('less on a tired day', () => {
    const p = who({ since: 'some', aims: ['muscle'] })
    const sets = (amount: number): number => buildSession(p, { focus: 'full', place: 'gym', minutes: 45, amount }).steps.reduce((a, x) => a + x.sets, 0)
    expect(sets(0.7)).toBeLessThan(sets(1))
  })
})

it('a rung is passed by enough clean sets, not by one good one or by the last strength', () => {
  const it0 = { id: 'push_up', role: 'main' as const, sets: 3, reps: 12, load: 0, why: 'last' as const, rest: 60, state: 'done' as const, fresh: false }
  const d = (...n: number[]) => n.map((reps) => ({ reps, load: 0 }))
  expect(newlyPassed([{ ...it0, done: d(12, 12, 13) }], [])).toEqual(['push_up'])
  expect(newlyPassed([{ ...it0, done: d(15, 12) }], [])).toEqual([])
  expect(newlyPassed([{ ...it0, done: [...d(12, 12), { reps: 12, load: 0, feel: 'hard' as const }] }], [])).toEqual([])
  expect(newlyPassed([{ ...it0, done: d(12, 12, 13) }], ['diamond_push_up'])).toEqual([])
})
