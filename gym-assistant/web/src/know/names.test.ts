import { describe, expect, it } from 'vitest'
import { allDoing, jointsOf, jointsUnknown, musclesOf, needsOf, size, to } from './graph'
import { MOVES } from '../moves/list'
import { moveName } from '../moves/words'
import { resolve } from './names'

describe('the graph', () => {
  it('holds everything the app can train', () => {
    expect(allDoing().length).toBeGreaterThanOrEqual(101 + 190)
    expect(size.edges).toBeGreaterThan(1500)
    for (const m of MOVES) { expect(musclesOf(m.id).map((x) => x.id)).toEqual([...m.main]); expect(jointsOf(m.id).sort()).toEqual([...m.loads].sort()); expect(needsOf(m.id).sort()).toEqual([...m.needs].sort()) }
    expect(allDoing().filter((id) => !musclesOf(id).length).length).toBeLessThan(15) // racks, collars, gloves
  })
  it('says which machines it has no joints for', () => { expect(jointsUnknown.has('leg_extension')).toBe(false); expect(jointsUnknown.has('hack_squat')).toBe(true) })
  it('finds what trains a muscle', () => { expect(to('muscle:hamstrings', 'trains').slice(0, 12).map((e) => e.from)).toContain('nordic_curl') })
})

describe('names', () => {
  it('knows every movement by its own name in every language', () => {
    const wrong = MOVES.flatMap((m) => (['en', 'de', 'fr', 'ar'] as const).filter((l) => { const r = resolve(moveName(m.id, l)); return !r || (r !== m.id && moveName(r, l) !== moveName(m.id, l)) }).map((l) => `${l} ${m.id} → ${resolve(moveName(m.id, l))}`))
    expect(wrong).toEqual([])
  })
  it.each([
    ['push-ups', 'push_up'], ['pullups', 'pull_up'], ['chins', 'chin_up'], ['bulgarian split squats', 'bulgarian_split_squat'], ['bench press', 'olympic_flat_bench'], ['leg press', 'leg_press_45'],
    ['Liegestütze', 'push_up'], ['Klimmzüge', 'pull_up'], ['Beinpresse', 'leg_press_45'], ['pompes', 'push_up'], ['tractions', 'pull_up'], ['lunges', 'reverse_lunge'], ['treadmill', 'treadmill'], ['rower', 'rowing_machine'],
    ['muscle up', 'muscle_up'], ['nordic curls', 'nordic_curl'], ['lat pull down', 'lat_pulldown'], ['skipping rope', 'jump_rope'], ['hip thrusts', 'hip_thrust_machine'], ['deadlift', 'dumbbell_deadlift'],
  ])('%s', (said, id) => expect(resolve(said)).toBe(id))
  it('does not guess at nonsense', () => { for (const s of ['pizza', 'my cousin', 'underwater basket weaving']) expect(resolve(s), s).toBeNull() })
})
