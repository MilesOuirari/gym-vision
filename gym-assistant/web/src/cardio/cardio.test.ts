import { describe, expect, it } from 'vitest'
import { FRESH, type Person, validPerson } from '../person/person'
import type { Line } from '../train/engine'
import { hasMove, move } from '../moves/list'
import { Session } from './engine'
import { activitiesFor, ACTIVITY_IDS, buildCardio, RUN_STEPS, stylesFor, totalSecs, validCardio, LONGEST } from './plan'
import { pulseFromTaps, pulseIn, zoneOf, ZONES } from './zones'

const who = (x: Partial<Person>): Person => validPerson({ ...FRESH, ...x })!

describe('zones', () => {
  it('follow on from each other without gaps, with and without a resting pulse', () => {
    for (const age of [18, 35, 60, 80]) for (const rest of [null, 45, 60, 80]) for (const z of ZONES) {
      const [lo, hi] = pulseIn(z, age, rest)
      expect(hi).toBeGreaterThan(lo)
      if (z < 5) expect(pulseIn((z + 1) as 2, age, rest)[0]).toBe(hi + 1)
      expect(zoneOf(lo, age, rest)).toBe(z)
      expect(zoneOf(hi, age, rest)).toBe(z)
    }
  })
  it('hears a pulse in taps, and nothing in a mess', () => {
    const steady = Array.from({ length: 12 }, (_, i) => i * 1000 + (i % 2) * 20)
    expect(pulseFromTaps(steady)).toBeGreaterThan(57)
    expect(pulseFromTaps(steady)).toBeLessThan(63)
    expect(pulseFromTaps([0, 900])).toBeNull()
    expect(pulseFromTaps([0, 300, 1500, 1900, 3500, 3900, 5600, 6000])).toBeNull()
  })
})

describe('plans', () => {
  it('last about as long as asked, warm up and cool down', () => {
    for (const since of ['new', 'some', 'years'] as const) for (const care of [false, true]) for (const place of ['gym', 'home', 'park'] as const) {
      const p = who({ since, care, gear: ['rope'] })
      for (const a of activitiesFor(p, place)) for (const s of stylesFor(p, a)) for (const min of [15, 20, 30, 45]) {
        const plan = buildCardio(p, a, s, min, place)
        const label = `${since} ${care} ${place} ${a} ${s} ${min}: ${totalSecs(plan) / 60}`
        expect(plan.stretches[0].part, label).toBe('warm')
        expect(plan.stretches.at(-1)!.part, label).toBe('cool')
        expect(plan.stretches.some((x) => x.part === 'work'), label).toBe(true)
        expect(plan.stretches.every((x) => x.secs > 0), label).toBe(true)
        expect(totalSecs(plan) / 60, label).toBeLessThanOrEqual(min + 4)
        if (s !== 'walk_run' && s !== 'short') expect(totalSecs(plan) / 60, label).toBeGreaterThanOrEqual(Math.min(min, LONGEST[s]) - 6)
        if (care) expect(Math.max(...plan.stretches.map((x) => x.zone)), label).toBeLessThanOrEqual(2 + (s === 'walk_run' ? 1 : 0))
        for (const x of plan.stretches) if (x.move) expect(hasMove(x.move), label).toBe(true)
        expect(validCardio(plan)).toBe(plan)
      }
    }
  })
  it('there is something for everyone everywhere, sore or not', () => {
    for (const place of ['gym', 'home', 'park'] as const) expect(activitiesFor(who({ sore: ['knee', 'ankle', 'back'], quiet: true }), place).length).toBeGreaterThan(0)
    expect(ACTIVITY_IDS.length).toBe(8)
  })
  it('a quiet circuit has no jumps', () => {
    for (const since of ['new', 'some', 'years'] as const) for (const x of buildCardio(who({ since, quiet: true }), 'body', 'circuit', 20, 'home').stretches) if (x.move) expect(move(x.move).jump).toBe(false)
  })
  it('running time never grows by more than half from one step to the next, and ends at 30 minutes', () => {
    const run = RUN_STEPS.map(([r, , n]) => r * n)
    for (let i = 1; i < run.length; i++) expect(run[i] / run[i - 1]).toBeLessThanOrEqual(1.5)
    expect(run.at(-1)).toBe(1800)
  })
})

describe('leading a session', () => {
  const go = (min = 20) => {
    const lines: Line[] = []
    const s = new Session(buildCardio(who({ since: 'some' }), 'run', 'four', min, 'park'), (l) => lines.push(l))
    s.start()
    return { s, lines, run: (ms: number) => { for (let t = 0; t < ms; t += 200) s.tick(200) } }
  }
  it('goes through every stretch and counts the time in each zone', () => {
    const { s, run } = go()
    run(3000 + totalSecs(s.plan) * 1000 + 1000)
    expect(s.state).toBe('done')
    expect(Math.round(s.zones.reduce((a, b) => a + b, 0))).toBe(totalSecs(s.plan))
    expect(s.kcal(70)).toBeGreaterThan(120)
    expect(s.kcal(70)).toBeLessThan(320)
  })
  it('is right again after the phone was asleep over several stretches', () => {
    const { s } = go()
    s.tick(3000)
    s.tick(600_000)
    expect(Math.round(s.along)).toBe(600)
    expect(Math.round(s.elapsed / 1000)).toBe(600)
  })
  it('too hard: breathe now, and the hard parts to come are shorter and easier', () => {
    const { s, run } = go(45)
    run(3200)
    while (s.now.part !== 'work') run(1000)
    run(30_000)
    s.ease()
    expect(s.now.part).toBe('easy')
    for (const x of s.stretches.slice(s.at).filter((y) => y.part === 'work')) { expect(x.secs).toBe(180); expect(x.zone).toBe(3) }
  })
  it('stands still in a pause', () => {
    const { s, run } = go()
    run(10_000)
    const t = s.elapsed
    s.pause(); run(5000)
    expect(s.elapsed).toBe(t)
    s.pause(); run(1000)
    expect(s.elapsed).toBeGreaterThan(t)
  })
})
