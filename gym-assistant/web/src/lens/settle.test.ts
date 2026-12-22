import { describe, expect, it } from 'vitest'
import { type Finding, NOTHING, settle } from './settle'

const see = (ids: string[], sure = false) => ({ known: ids.length > 0, sure, matches: ids.map((id, i) => ({ id, confidence: 0.5 / (i + 1) })) })
const play = (f: Finding, frames: Array<[number, ReturnType<typeof see>]>) => frames.reduce((a, [t, s]) => settle(a, s, t), f)

describe('settle', () => {
  it('shows a sure machine after a quarter of a second, a doubtful one later', () => {
    const sure = play(NOTHING, [[0, see(['a'], true)], [130, see(['a'], true)], [260, see(['a'], true)]])
    expect(sure.shown?.matches[0].id).toBe('a')
    const maybe = play(NOTHING, [[0, see(['a'])], [260, see(['a'])], [520, see(['a'])]])
    expect(maybe.shown).toBeNull()
    expect(settle(maybe, see(['a']), 710).shown?.sure).toBe(false)
  })

  it('does not flicker between two names, or drop one for a single empty look', () => {
    let f = play(NOTHING, [[0, see(['a'])], [800, see(['a'])]])
    for (let i = 0; i < 16; i++) f = settle(f, see([i % 2 ? 'a' : 'b']), 900 + i * 130)
    expect(f.shown?.matches[0].id).toBe('a')
    f = play(f, [[3100, see([])], [3230, see(['a'])], [3360, see([])]])
    expect(f.shown?.matches[0].id).toBe('a')
    expect(play(f, [[3490, see([])], [4600, see([])]]).shown).toBeNull()
  })

  it('stays sure of the same machine and keeps the alternatives fresh', () => {
    const f = play(NOTHING, [[0, see(['a', 'b'], true)], [300, see(['a', 'b'], true)], [430, see(['a', 'c'])]])
    expect(f.shown).toMatchObject({ sure: true })
    expect(f.shown?.matches[1].id).toBe('c')
  })
})
