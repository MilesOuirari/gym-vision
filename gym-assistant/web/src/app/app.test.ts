import { describe, expect, it } from 'vitest'
import { sampleSet } from '../native/sample'
import { EQUIPMENT_EXERCISES } from '../data/equipmentExercises'
import { equipmentById, equipmentInArea, searchEquipment } from './catalogue'
import { EXERCISES, exerciseById } from './exercises'
import { dayHeat, TEMPLATES } from './programme'
import { angleFact, bestRep, nextSteps, repGrades } from './report'
import { parse } from './router'

describe('routes', () => {
  it('parses every screen', () => {
    expect(parse('#/today')).toEqual({ name: 'today' })
    expect(parse('')).toEqual({ name: 'today' })
    expect(parse('#/library/back')).toMatchObject({ name: 'library', area: 'back' })
    expect(parse('#/equipment/lat_pulldown?from=find')).toEqual({ name: 'equipment', id: 'lat_pulldown', from: 'find' })
    expect(parse('#/replay/abc/7?check=squat_depth')).toEqual({ name: 'replay', setId: 'abc', rep: 7, check: 'squat_depth' })
    expect(parse('#/nope')).toEqual({ name: 'notFound' })
  })
})

describe('catalogue', () => {
  it('maps equipment only to exercises the app has', () => {
    for (const [eq, ids] of Object.entries(EQUIPMENT_EXERCISES)) {
      expect(equipmentById(eq), eq).toBeDefined()
      for (const id of ids) expect(exerciseById(id), `${eq} → ${id}`).toBeDefined()
    }
  })
  it('programmes use only real exercises', () => {
    for (const t of TEMPLATES) for (const d of t.days) for (const it of d.items) expect(exerciseById(it.exercise), it.exercise).toBeDefined()
  })
  it('the 13 coached exercises are all there', () => {
    expect(EXERCISES.filter((x) => x.liveCoaching).map((x) => x.liveCoaching).sort()).toEqual([
      'BENT_OVER_ROW', 'BICEP_CURL', 'BOXING', 'DEADLIFT', 'GLUTE_BRIDGE', 'JUMPING_JACK', 'LATERAL_RAISE', 'LUNGE', 'PLANK', 'PUSH_UP', 'SHOULDER_PRESS', 'SIT_UP', 'SQUAT',
    ])
  })
  it('filters and searches', () => {
    expect(equipmentInArea('back').length).toBeGreaterThan(10)
    expect(searchEquipment('latzug')[0]?.id).toBe('lat_pulldown')
  })
  it('day heat is relative to the hardest-working muscle', () => {
    const h = dayHeat(TEMPLATES[1].days[1])
    expect(Math.max(...Object.values(h).map(Number))).toBe(1)
  })
})

describe('report', () => {
  const r = sampleSet('en', 0)
  it('reads the sample set', () => {
    expect(r.score).toBe(84)
    expect(bestRep(r)).toEqual({ number: 3, score: 94 })
    expect(repGrades(r).slice(6)).toEqual(['fix', 'borderline', 'fix', 'borderline'])
    expect(angleFact(r)?.title).toBe('Depth')
  })
  it('splits next steps and pairs them with their check', () => {
    const s = nextSteps(r)
    expect(s[0]).toMatchObject({ grade: 'fix', checkId: 'squat_depth', rep: 7 })
    expect(s[0].detail).toContain('aim for 90°')
    expect(s[1]).toMatchObject({ grade: 'borderline', checkId: 'squat_torso' })
  })
})
