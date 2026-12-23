/** What a cardio session is made of: stretches of time, each with how hard it should feel. */
import type { MuscleId } from '../contracts/body'
import { move, MOVES } from '../moves/list'
import type { Need } from '../moves/types'
import type { Person, Place } from '../person/person'
import type { BodyPart } from '../train/machines'
import { possible } from '../train/things'
import type { Zone } from './zones'

export type Activity = 'run' | 'walk' | 'bike' | 'row' | 'elliptical' | 'stairs' | 'rope' | 'body'
export type Style = 'easy' | 'walk_run' | 'tempo' | 'four' | 'short' | 'circuit'
export type Part = 'warm' | 'work' | 'easy' | 'cool'

export interface Stretch { part: Part; zone: Zone; secs: number; /** The movement of a circuit. */ move?: string }
export interface CardioPlan { v: 1; activity: Activity; style: Style; stretches: Stretch[]; place: Place; /** By the coach's week, with this focus. */ focus?: string }

interface About { places: readonly Place[]; /** MET in each zone. */ met: readonly [number, number, number, number, number]; loads: readonly BodyPart[]; jump: boolean; demo: { move?: string; equipment?: string }; needs?: Need; main: readonly MuscleId[] }
/** MET values by effort from the 2024 Adult Compendium, at the speeds these zones usually mean. */
export const ACTIVITIES: Readonly<Record<Activity, About>> = {
  walk: { places: ['park', 'gym'], met: [3, 4.3, 5.5, 7, 8], loads: [], jump: false, demo: { move: 'walk' }, main: ['calves', 'glutes', 'quads'] },
  run: { places: ['park', 'gym'], met: [4.3, 7.5, 9.3, 11, 12.5], loads: ['knee', 'ankle', 'hip'], jump: true, demo: { move: 'run' }, main: ['quads', 'hamstrings', 'calves'] },
  bike: { places: ['gym', 'park'], met: [3.5, 5.8, 7.5, 9.5, 12], loads: [], jump: false, demo: { equipment: 'upright_bike' }, main: ['quads', 'glutes', 'hamstrings'] },
  row: { places: ['gym'], met: [3.5, 5, 7.5, 9.5, 12], loads: ['back'], jump: false, demo: { equipment: 'rowing_machine' }, main: ['mid_back', 'quads', 'lats'] },
  elliptical: { places: ['gym'], met: [3.5, 5, 7, 8.5, 10], loads: [], jump: false, demo: { equipment: 'elliptical' }, main: ['quads', 'glutes'] },
  stairs: { places: ['gym'], met: [4, 6, 8, 9.3, 11], loads: ['knee'], jump: false, demo: { equipment: 'stair_climber' }, main: ['quads', 'glutes', 'calves'] },
  rope: { places: ['home', 'park', 'gym'], met: [4, 8, 10, 11.5, 12.5], loads: ['knee', 'ankle'], jump: true, demo: { move: 'jump_rope' }, needs: 'rope', main: ['calves', 'forearms'] },
  body: { places: ['home', 'park', 'gym'], met: [3.5, 5, 7, 8, 9.5], loads: [], jump: false, demo: { move: 'high_knees' }, main: ['quads', 'abs', 'calves'] },
}
export const ACTIVITY_IDS = Object.keys(ACTIVITIES) as Activity[]

export const totalSecs = (p: CardioPlan): number => p.stretches.reduce((a, s) => a + s.secs, 0)
export const metOf = (a: Activity, s: Stretch): number => (s.move && s.part === 'work' ? move(s.move).met : ACTIVITIES[a].met[s.zone - 1])

/** What this person can do here without loading what hurts, the most fitting first. */
export function activitiesFor(p: Person, place: Place): Activity[] {
  return ACTIVITY_IDS.filter((a) => {
    const x = ACTIVITIES[a]
    if (!x.places.includes(place)) return false
    if (x.needs && place === 'home' && !p.gear.includes(x.needs)) return false
    if (x.jump && place === 'home' && p.quiet) return false
    return !x.loads.some((l) => p.sore.includes(l))
  })
}

/**
 * From walking to half an hour of running, one step at a time: seconds running, seconds walking, how
 * often. A step is repeated until it no longer feels hard. (Our own progression: running time per
 * session grows by roughly 10–25 % a step.)
 */
export const RUN_STEPS: ReadonlyArray<readonly [number, number, number]> = [
  [30, 90, 8], [45, 90, 8], [60, 90, 8], [90, 90, 7], [120, 90, 6], [150, 75, 6], [180, 75, 6], [240, 90, 5], [300, 90, 4], [420, 90, 3], [600, 90, 2], [720, 60, 2], [1500, 0, 1], [1800, 0, 1],
]

const gentle = (p: Person): boolean => p.care
/** Which styles make sense for someone: nothing hard for beginners or when a doctor should be asked first. */
export function stylesFor(p: Person, a: Activity): Style[] {
  if (a === 'body') return ['circuit']
  const out: Style[] = ['easy']
  if (a === 'run') out.unshift('walk_run')
  if (gentle(p) || a === 'walk') return a === 'run' ? out : ['easy']
  if (p.since !== 'new' || p.runStep >= 6) out.push('tempo', 'four')
  if (p.since !== 'new') out.push('short')
  return a === 'run' && p.since === 'new' && p.runStep < 6 ? ['walk_run', 'easy'] : out
}

const round = (s: number): number => Math.max(30, Math.round(s / 30) * 30)

/** The movements of a cardio circuit: quiet ones only where jumping is not wanted, easy ones for beginners. */
export function circuitMoves(p: Person, gear: readonly Need[], quiet: boolean, count = 6): string[] {
  const most = p.care ? 1 : p.since === 'new' ? 2 : p.since === 'some' ? 4 : 5
  const free = MOVES.filter((m) => m.job === 'cardio' && !m.needs.length && m.level <= most && possible(m, { gear, quiet: quiet || p.care, passed: new Set() }, p.sore))
  // hard and easy ones in turn, so that the pulse stays up and the legs last
  const by = [...free].sort((a, b) => b.met - a.met)
  const out: string[] = []
  while (by.length && out.length < count) { out.push(by.shift()!.id); const easy = by.pop(); if (easy && out.length < count) out.push(easy.id) }
  return out
}

/** Longer than this a style is no longer what it says: nobody keeps up hard intervals for an hour. */
export const LONGEST: Readonly<Record<Style, number>> = { easy: 90, walk_run: 90, tempo: 60, four: 45, short: 30, circuit: 30 }

export function buildCardio(p: Person, activity: Activity, style: Style, minutes: number, place: Place, gear: readonly Need[] = p.gear, quiet = p.quiet && place === 'home'): CardioPlan {
  const total = Math.min(LONGEST[style], Math.max(8, minutes)) * 60
  const warm = round(Math.min(600, Math.max(150, total * (style === 'four' ? 0.22 : 0.15))))
  const cool = round(Math.min(300, Math.max(90, total * 0.1)))
  const main = total - warm - cool
  const w: Stretch = { part: 'warm', zone: 1, secs: warm }
  const c: Stretch = { part: 'cool', zone: 1, secs: cool }
  const rounds = (work: Stretch, easy: Stretch, n: number): Stretch[] => Array.from({ length: n }, (_, i) => (i < n - 1 && easy.secs ? [work, easy] : [work])).flat().map((s) => ({ ...s }))
  const of = (one: number, least: number, most: number): number => Math.min(most, Math.max(least, Math.round(main / one)))
  let mid: Stretch[]
  switch (style) {
    case 'walk_run': {
      const [run, walk, n] = RUN_STEPS[Math.min(p.runStep, RUN_STEPS.length - 1)]
      const fits = run + walk > 0 ? Math.min(n, Math.max(1, Math.floor((total - 180 - 90 + walk) / (run + walk)))) : n
      mid = rounds({ part: 'work', zone: p.runStep < 8 ? 3 : 2, secs: Math.min(run, Math.max(300, main)) }, { part: 'easy', zone: 1, secs: walk }, fits)
      return { v: 1, activity, style, place, stretches: [{ ...w, secs: Math.min(warm, 300) }, ...mid, c] }
    }
    case 'tempo': { const n = of(600, 1, 4); mid = rounds({ part: 'work', zone: 3, secs: round(main / n - 120) }, { part: 'easy', zone: 1, secs: 120 }, n); break }
    case 'four': { const n = of(420, 2, 5); mid = rounds({ part: 'work', zone: 4, secs: 240 }, { part: 'easy', zone: 2, secs: 180 }, n); break }
    case 'short': { const n = of(90, 4, 14); mid = rounds({ part: 'work', zone: 5, secs: 30 }, { part: 'easy', zone: 1, secs: 60 }, n); break }
    case 'circuit': {
      const moves = circuitMoves(p, gear, quiet)
      const [work, rest] = p.since === 'new' || p.care ? [30, 30] : p.since === 'some' ? [40, 20] : [45, 15]
      // a round is a minute for each movement and half a minute more to breathe; the warm-up and the end are fixed
      const n = Math.max(moves.length, Math.round((total - 210) / (60 + 30 / moves.length)))
      mid = Array.from({ length: n }, (_, i): Stretch[] => {
        const id = moves[i % moves.length]
        // a longer breath after each round
        const long = (i + 1) % moves.length === 0
        return [{ part: 'work', zone: p.care ? 2 : 4, secs: work, move: id }, ...(i < n - 1 ? [{ part: 'easy' as const, zone: 1 as const, secs: long ? rest + 30 : rest }] : [])]
      }).flat()
      return { v: 1, activity, style, place, stretches: [{ ...w, secs: 120, move: 'march' }, ...mid, { ...c, secs: 90, move: 'step_touch' }] }
    }
    default: mid = [{ part: 'work', zone: p.care ? 1 : 2, secs: round(main) }]
  }
  return { v: 1, activity, style, place, stretches: [w, ...mid, c] }
}

const PARTS: readonly Part[] = ['warm', 'work', 'easy', 'cool']
export function validCardio(v: unknown): CardioPlan | null {
  const o = v as Partial<CardioPlan> | null
  if (!o || o.v !== 1 || !ACTIVITY_IDS.includes(o.activity as Activity) || !Array.isArray(o.stretches) || !o.stretches.length) return null
  const ok = o.stretches.every((s) => s && PARTS.includes(s.part) && s.zone >= 1 && s.zone <= 5 && s.secs > 0 && s.secs <= 7200 && (s.move === undefined || MOVES.some((m) => m.id === s.move)))
  return ok ? (o as CardioPlan) : null
}
