import { describe, expect, it } from 'vitest'
import { hurts } from '../person/tell'
import { check } from './check'
import { allDoing } from './graph'
import { resolve, wordName } from './names'
import { grammarFor, type Query } from './query'

describe('what the model wrote, held against what was said', () => {
  it.each<[string, Query, Query]>([
    ['leg exercises, my knee hurts', { ask: 'find', muscle: 'legs' }, { ask: 'find', muscle: 'legs', spare: ['knee'] }],
    ['Übungen, die weder Knie noch Handgelenke belasten', { ask: 'find', spare: ['knee', 'shoulder'] }, { ask: 'find', spare: ['wrist', 'knee'] }],
    ['something for my shoulders', { ask: 'find', muscle: 'shoulders' }, { ask: 'find', muscle: 'shoulders' }],
    ['something instead of running, my knees cant take it', { ask: 'instead', of: 'run' }, { ask: 'instead', of: 'run', spare: ['knee'] }],
    ['mein rücken zwickt, was geht für die beine', { ask: 'find', muscle: 'legs' }, { ask: 'find', muscle: 'legs', spare: ['back'] }],
    ['my shoulder hurts, exercises for my shoulders', { ask: 'find', muscle: 'shoulders' }, { ask: 'find', muscle: 'shoulders', spare: ['shoulder'] }],
    ['mein knie tut weh', { ask: 'find', muscle: 'quads', spare: ['knee'] }, { do: ['sore knee'] }],
    ['was für den bizeps', { ask: 'find', muscle: 'biceps', with: ['backpack'], level: 'easy' }, { ask: 'find', muscle: 'biceps' }],
    ['des exos pour le dos sans matériel', { ask: 'find', muscle: 'back' }, { ask: 'find', muscle: 'back', with: [] }],
    ['ich hab nur ein band, was für die beine', { ask: 'find', muscle: 'legs' }, { ask: 'find', muscle: 'legs', with: ['band'] }],
    ['ich wiege jetzt 82 kilo', { ask: 'mine', what: 'last' }, { do: ['weight 82'] }],
    ['what is planned for today?', { ask: 'mine', what: 'today' }, { ask: 'mine', what: 'today' }],
    ['كتفي مبقاش يوجعني', { do: ['sore shoulder'] }, { do: ['fine shoulder'] }],
    ['رقبتي بتوجعني ومعي بس نص ساعة', { do: ['sore neck'] }, { do: ['sore neck', 'minutes 30'] }],
  ])('%s', (text, model, right) => expect(check(model, text)).toEqual(right))
  it('knows when it no longer hurts', () => { expect(hurts('my knee is fine again')).toBe(false); expect(hurts('mein Knie tut weh')).toBe(true) })
})
describe('the grammar', () => {
  it('lets only named exercises through', () => {
    const g = grammarFor('le superman c’est bon pour quoi')
    expect(g).toContain('x ::= " exercise=" ("superman")')
    expect(g).not.toContain('steps_to')
    expect(grammarFor('how do I get to a muscle up')).toContain('skill ::= "muscle_up"')
  })
  it('has a name for everything that leads back to it', () => { expect(allDoing().filter((id) => id !== 'skipping_rope' && resolve(wordName(id)) !== id && wordName(resolve(wordName(id)) ?? '') !== wordName(id)).slice(0, 10)).toEqual([]) })
})
