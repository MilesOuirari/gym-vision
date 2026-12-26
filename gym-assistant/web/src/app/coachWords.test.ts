import { describe, expect, it } from 'vitest'
import type { SetRecord } from '../contracts/bridge'
import { sampleSet } from '../native/sample'
import { coachSays, inLanguage } from './coachWords'
import { nextSteps, praise } from './report'

const set: SetRecord = {
  ...sampleSet('en', 0),
  exercise: 'SQUAT', exerciseTitle: 'Squat',
  verdict: 'A good set with a few things to tighten up.',
  works: ['Standing up: stands fully up between reps'],
  nextSteps: ['Sit deeper, until your thighs are parallel to the floor. Now 59°, 61°; aim for 72° or more.', 'Stand all the way up before the next rep.', 'Lower more slowly: take a full second or more on the way down. Now 0.7 s; aim for 1.0 s or more.'],
  notes: ['Best rep: 1 (100). Weakest: 3 (69).', 'The way up took 24% longer by rep 8 than in rep 1: a sign of fatigue.', 'The strike took 21% longer in the second half of the set: a sign of fatigue.'],
  checks: [
    { id: 'squat_depth', title: 'Depth', aim: '72° or more', grade: 'fix', conclusion: 'fix in reps 3, 4', values: ['92°', '59°'], grades: ['on_target', 'fix'], joints: [] },
    { id: 'squat_stand', title: 'Standing up', aim: null, grade: 'on_target', conclusion: 'on target, stands fully up between reps', values: ['yes', 'no'], grades: ['on_target', 'on_target'], joints: [] },
  ],
}

describe('the set report in the language of the app', () => {
  it('leaves English alone', () => { expect(inLanguage(set, 'en')).toBe(set) })

  it('leaves no English in German, French or Arabic', () => {
    for (const lang of ['de', 'fr', 'ar'] as const) {
      const r = inLanguage(set, lang)
      const said = [r.exerciseTitle === 'Squat' ? '' : r.exerciseTitle, r.verdict, ...r.works, ...r.nextSteps, ...r.notes, ...r.checks.flatMap((c) => [c.title, c.aim ?? '', c.conclusion, ...c.values])].join(' ')
      expect(said, lang).not.toMatch(/\b(the|reps?|now|aim|more|less|fix|yes|took|best|your)\b/i)
      if (lang === 'ar') expect(said).not.toMatch(/[a-z]{2,}/i)
      for (const n of ['59°', '61°', '72°', '0.7 s', '100', '69', '24', '21']) expect(said, `${lang} ${n}`).toContain(n)
    }
  })

  it('still splits into headline and detail, and pairs each step with its check', () => {
    const [deeper, up] = nextSteps(inLanguage(set, 'de'))
    expect(deeper).toMatchObject({ title: 'Geh tiefer, bis die Oberschenkel waagerecht sind', detail: 'Jetzt 59°, 61°; Ziel: 72° oder mehr', checkId: 'squat_depth' })
    expect(up.title).toBe('Steh vor der nächsten Wdh.\u00a0ganz auf')
    expect(up.detail).toBe('')
    expect(praise(inLanguage(set, 'de').works[0])).toBe('Richtet sich zwischen den Wdh.\u00a0ganz auf')
  })

  it('passes on what it does not know', () => { expect(coachSays('Something new', 'fr')).toBe('Something new') })
})
