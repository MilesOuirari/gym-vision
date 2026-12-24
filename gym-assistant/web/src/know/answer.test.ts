import { describe, expect, it } from 'vitest'
import { hasMove, move } from '../moves/list'
import { answer, fits, search } from './answer'
import { jointsOf, jointsUnknown, needsOf } from './graph'
import { AREAS, GEAR_NAMES, JOINT_NAMES, TOPICS } from './query'

describe('answers from the graph', () => {
  it('never offers what loads a sore joint, whatever is asked for', () => {
    for (const j of JOINT_NAMES) for (const muscle of [undefined, ...AREAS]) for (const lang of ['en', 'ar'] as const) {
      const a = answer({ ask: 'find', spare: [j], ...(muscle ? { muscle } : {}) }, lang)
      for (const id of a.items) { expect(jointsOf(id), `${j} ${id}`).not.toContain(j); expect(jointsUnknown.has(id), id).toBe(false) }
      expect(a.care).toBeTruthy()
    }
  })
  it('keeps to the equipment that is there', () => {
    for (const g of GEAR_NAMES) for (const id of search({ with: [g] })) expect(needsOf(id).every((x) => x === g || x === 'wall'), `${g} ${id}`).toBe(true)
    for (const id of search({ muscle: 'back', with: [] })) expect(hasMove(id)).toBe(true)
  })
  it('keeps to easy, hard and quiet', () => {
    for (const id of search({ muscle: 'legs', level: 'easy', quiet: true })) { expect(move(id).level).toBeLessThanOrEqual(2); expect(move(id).jump).toBe(false) }
    for (const id of search({ muscle: 'core', level: 'hard' })) expect(move(id).level).toBeGreaterThanOrEqual(5)
  })
  it('says so when a machine’s joints are not known', () => { expect(answer({ ask: 'joints', of: 'hack_squat', part: 'knee' }, 'en').facts[0]).toMatch(/does not know/); expect(fits('hack_squat', { spare: ['wrist'] })).toBe(false) })
  it('replaces dips for a sore shoulder with something that spares it', () => { for (const id of answer({ ask: 'instead', of: 'dip', spare: ['shoulder'] }, 'de').items) expect(jointsOf(id)).not.toContain('shoulder') })
  it('says itself what is easier, so nothing gets mixed up', () => {
    const a = answer({ ask: 'easier', of: 'push_up' }, 'fr')
    expect(a.say).toMatch(/^Essayez ceci: Pompe sur les genoux\. .+ Si c’est encore trop dur: Pompe mains surélevées\.$/)
  })
  it('has a text for every topic', () => { for (const t of TOPICS) expect(answer({ ask: 'topic', topic: t }, 'en').facts[0].length).toBeGreaterThan(60) })
})
