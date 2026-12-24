/**
 * The coach's week: what to train on which day, what to change today, and why. Rules that can be
 * read and tested, no language model: the reasons given are the reasons it was decided by.
 */
import type { MuscleId } from '../contracts/body'
import { persisted, useStore } from '../app/store'
import type { Focus } from '../session/build'
import { addDays, dayStart, type Entry, mondayOf, setsPerMuscle, tired, weekday, within } from './log'
import type { Aim, Person, Place } from './person'

export type DayFocus = Focus | 'cardio_easy' | 'cardio_hard'
export const isCardio = (f: DayFocus): boolean => f === 'cardio_easy' || f === 'cardio_hard'

// ---------------------------------------------------------------- how today feels

export type Mark = 1 | 2 | 3
/** Each 1 bad … 3 good; `sore`: 3 is not sore at all. */
export interface CheckIn { day: number; sleep: Mark; energy: Mark; sore: Mark }
export const checkIn = persisted<CheckIn | null>('gym.checkin.v1', null, (v) => {
  const o = v as CheckIn | null
  const ok = (n: unknown): boolean => n === 1 || n === 2 || n === 3
  return o && typeof o.day === 'number' && ok(o.sleep) && ok(o.energy) && ok(o.sore) ? o : null
})
export const useCheckIn = (now = Date.now()): CheckIn | null => { const c = useStore(checkIn); return c && c.day === dayStart(now) ? c : null }
export type Ready = 'full' | 'less' | 'light'
export function readiness(c: CheckIn | null): Ready {
  if (!c) return 'full'
  const sum = c.sleep + c.energy + c.sore
  if (sum <= 4) return 'light'
  return sum <= 6 || Math.min(c.sleep, c.energy, c.sore) === 1 ? 'less' : 'full'
}

// ---------------------------------------------------------------- what a week needs

/** What someone with this aim trains, the most important first; a week takes the first n. */
const NEEDS: Readonly<Record<Aim, readonly DayFocus[]>> = {
  muscle: ['full', 'full', 'upper', 'lower', 'cardio_easy', 'upper'],
  strength: ['full', 'full', 'upper', 'lower', 'cardio_easy', 'full'],
  fat: ['full', 'cardio_easy', 'full', 'cardio_hard', 'full', 'cardio_easy'],
  endurance: ['cardio_easy', 'cardio_hard', 'full', 'cardio_easy', 'cardio_easy', 'full'],
  skills: ['skill', 'skill', 'full', 'skill', 'lower', 'cardio_easy'],
  health: ['full', 'cardio_easy', 'full', 'cardio_easy', 'full', 'cardio_easy'],
}
/** Whole-body work is split once there are days enough that it would repeat too soon. */
const SPLIT: Readonly<Record<number, readonly DayFocus[]>> = { 4: ['upper', 'lower', 'upper', 'lower'], 5: ['push', 'pull', 'lower', 'upper', 'lower'], 6: ['push', 'pull', 'lower', 'push', 'pull', 'lower'] }

export function needsOf(p: Person): DayFocus[] {
  const n = Math.min(6, p.days.length)
  const [first, second] = p.aims
  const strong = first === 'muscle' || first === 'strength'
  let out: DayFocus[] = strong && n >= 4 ? SPLIT[n].slice() as DayFocus[] : NEEDS[first].slice(0, n) as DayFocus[]
  if (second && n >= 2) {
    // the second aim gets about one day in three, in place of the least important ones
    const share = Math.max(1, Math.round(n / 3))
    const typical = NEEDS[second].filter((f) => (second === 'skills' ? f === 'skill' : second === 'endurance' || second === 'fat' ? isCardio(f) : second === 'health' ? f === 'cardio_easy' : !isCardio(f) && f !== 'skill'))
    const has = out.filter((f) => typical.includes(f)).length
    const add = Array.from({ length: Math.max(0, share - has) }, (_, i) => typical[i % typical.length])
    if (add.length) out = [...out.slice(0, n - add.length), ...add]
  }
  if (p.care) out = out.map((f) => (f === 'cardio_hard' ? 'cardio_easy' : f))
  if (p.since === 'new') out = out.map((f) => (f === 'cardio_hard' ? 'cardio_easy' : f === 'push' || f === 'pull' ? 'upper' : f))
  // no skill work without a skill to work on
  if (!p.skill) out = out.map((f) => (f === 'skill' && first !== 'skills' ? 'full' : f))
  // on seven days one is for loosening up
  if (p.days.length === 7) out.push('light')
  return out
}

const WORKS: Readonly<Record<DayFocus, readonly MuscleId[]>> = {
  full: ['quads', 'chest', 'lats'], upper: ['chest', 'lats', 'front_delts'], lower: ['quads', 'hamstrings', 'glutes'], push: ['chest', 'triceps', 'front_delts'],
  pull: ['lats', 'mid_back', 'biceps'], skill: ['front_delts', 'lats', 'abs'], core: ['abs', 'obliques'], light: [], cardio_easy: [], cardio_hard: ['quads', 'calves'],
}
export const worksOf = (f: DayFocus): readonly MuscleId[] => WORKS[f]
/** How much two sessions get in each other's way on days that follow. */
const clash = (a: DayFocus, b: DayFocus): number => {
  if (a === b) return isCardio(a) && a === 'cardio_easy' ? 0.4 : 5
  const both = WORKS[a].filter((m) => WORKS[b].includes(m)).length
  return both + ((a === 'full' && b !== 'light' && !isCardio(b)) || (b === 'full' && a !== 'light' && !isCardio(a)) ? 1 : 0)
}

/** The order of `list` on the given days that leaves the most rest between what is alike. */
function arrange(list: readonly DayFocus[], days: readonly number[], cost0: (f: DayFocus) => number): DayFocus[] {
  let best: DayFocus[] = [...list], low = Infinity
  const go = (left: DayFocus[], done: DayFocus[], cost: number): void => {
    if (cost >= low) return
    if (!left.length) { low = cost; best = done; return }
    const i = done.length
    const tried = new Set<DayFocus>()
    left.forEach((f, at) => {
      if (tried.has(f)) return
      tried.add(f)
      let c = i === 0 ? cost0(f) : clash(done[i - 1], f) / Math.max(1, days[i] - days[i - 1]) ** 1.5
      // what matters most comes early in the week, a little
      c += list.indexOf(f) * i * 0.01
      go([...left.slice(0, at), ...left.slice(at + 1)], [...done, f], cost + c)
    })
  }
  go([...list], [], 0)
  return best
}

// ---------------------------------------------------------------- the week

export type Why =
  | { k: 'aim'; aim: Aim } | { k: 'missed' } | { k: 'fresh'; muscle: MuscleId } | { k: 'less' } | { k: 'light' } | { k: 'lighter_week' }
  | { k: 'care' } | { k: 'sore' } | { k: 'behind'; muscle: MuscleId } | { k: 'first' } | { k: 'rest' } | { k: 'done' } | { k: 'yours' } | { k: 'off' }
export interface Day {
  at: number
  status: 'done' | 'missed' | 'today' | 'plan' | 'rest'
  /** A training day the person cannot train on. */
  off?: true
  focus: DayFocus | null
  place: Place | null
  done: Entry[]
  why: Why[]
}
export interface Week { days: Day[]; today: Day; amount: number; lighter: boolean; ready: Ready; needs: DayFocus[] }

/** What the person has changed for one day themselves: something else, somewhere else, less time. */
export interface Own { day: number; focus?: DayFocus | 'rest'; place?: Place; minutes?: number; /** Exercises not wanted today. */ skip?: string[] }
export const own = persisted<Own | null>('gym.today.v1', null, (v) => (v && typeof v === 'object' && typeof (v as Own).day === 'number' ? (v as Own) : null))
export const useOwn = (now = Date.now()): Own | null => { const o = useStore(own); return o && o.day === dayStart(now) ? o : null }
export const setOwn = (part: Omit<Own, 'day'>, now = Date.now()): void => own.set((o) => ({ ...(o && o.day === dayStart(now) ? o : {}), ...part, day: dayStart(now) }))

export const focusOfEntry = (e: Entry): DayFocus => (e.kind === 'cardio' ? ((e.zones ? e.zones[3] + e.zones[4] : 0) > 240 ? 'cardio_hard' : 'cardio_easy') : ((e.focus as DayFocus | undefined) ?? 'full'))

/** Every fourth week in a row of real training is lighter: that is when the body catches up. */
export function lighterWeek(l: readonly Entry[], now: number, perWeek: number): boolean {
  const monday = mondayOf(now)
  for (let i = 1; i <= 3; i++) if (within(l, addDays(monday, -7 * i), addDays(monday, -7 * (i - 1))).length < Math.max(2, perWeek * 0.7)) return false
  // count the busy weeks before this one: the 3rd, 6th … is followed by a light one, and a light week itself has fewer sets
  let run = 0
  for (let i = 1; i <= 16; i++) { if (within(l, addDays(monday, -7 * i), addDays(monday, -7 * (i - 1))).length >= Math.max(2, perWeek * 0.7)) run++; else break }
  return run % 4 === 3
}

function placeFor(p: Person, f: DayFocus, i: number): Place {
  const has = (x: Place): boolean => p.places.includes(x)
  if (isCardio(f)) return has('park') && !p.sore.includes('knee') ? 'park' : has('gym') ? 'gym' : p.places[0]
  if (f === 'skill') return has('park') ? 'park' : has('home') && p.gear.includes('bar') ? 'home' : p.places[0]
  if (f === 'light') return has('home') ? 'home' : p.places[0]
  if ((p.aims[0] === 'muscle' || p.aims[0] === 'strength') && has('gym')) return 'gym'
  // otherwise take turns, so that every place the person likes is used
  return p.places[i % p.places.length]
}

export function planWeek(p: Person, l: readonly Entry[], now: number, c: CheckIn | null = null, mine: Own | null = null): Week {
  const monday = mondayOf(now)
  const todayAt = dayStart(now)
  const wd = weekday(now)
  const needs = needsOf(p)
  const week = within(l, monday, addDays(monday, 7))
  const lighter = lighterWeek(l, now, p.days.length)
  const ready = readiness(c)
  const doneToday = week.filter((e) => dayStart(e.at) === todayAt)

  // take away what has been done; something of one's own counts for the nearest thing
  const left = [...needs]
  for (const e of [...week].reverse()) {
    const f = focusOfEntry(e)
    let at = left.indexOf(f)
    if (at < 0) at = left.findIndex((x) => isCardio(x) === isCardio(f) && x !== 'light')
    if (at >= 0) left.splice(at, 1)
  }
  const isOff = (d: number): boolean => p.off.includes(addDays(monday, d - 1))
  const joined = dayStart(p.since_at || now)
  const missedDays = p.days.filter((d) => d < wd && !isOff(d) && addDays(monday, d - 1) >= joined && !week.some((e) => weekday(e.at) === d))
  const ahead = p.days.filter((d) => !isOff(d) && (d > wd || (d === wd && !doneToday.length)))
  const chosen = left.slice(0, ahead.length)
  const sleepy = tired(l, now)
  const tiredness = (f: DayFocus): number => (ahead[0] === wd ? Math.max(0, ...WORKS[f].map((m) => sleepy[m] ?? 0)) * 6 : 0)
  // Before the first day there may be yesterday's work; after that the days only have to suit each other.
  const order = arrange(chosen, ahead, tiredness)
  const usual = arrange(chosen, ahead, () => 0)

  const sets = setsPerMuscle(within(l, addDays(todayAt, -10), now + 1))
  const behind = (['chest', 'lats', 'quads', 'hamstrings', 'abs'] as MuscleId[]).filter((m) => (sets[m] ?? 0) === 0)
  const mainDays = p.days.filter((d) => d <= wd).length

  const days: Day[] = [1, 2, 3, 4, 5, 6, 7].map((d) => {
    const at = addDays(monday, d - 1)
    const done = week.filter((e) => weekday(e.at) === d)
    if (done.length) return { at, status: 'done', focus: focusOfEntry(done[0]), place: null, done, why: [{ k: 'done' }] }
    if (d < wd) return { at, status: missedDays.includes(d) ? 'missed' : 'rest', focus: null, place: null, done, why: [] }
    if (isOff(d)) return { at, status: d === wd ? 'today' : 'rest', off: true, focus: null, place: null, done, why: [{ k: 'off' }] }
    const i = ahead.indexOf(d)
    const f = i < 0 ? undefined : order[i]
    if (!f) return { at, status: d === wd ? 'today' : 'rest', focus: null, place: null, done, why: [{ k: 'rest' }] }
    const why: Why[] = []
    if (d === wd) {
      if (!l.length) why.push({ k: 'first' })
      if (usual[0] && usual[0] !== f) { const m = WORKS[usual[0]].reduce((a, b) => ((sleepy[b] ?? 0) > (sleepy[a] ?? 0) ? b : a)); if ((sleepy[m] ?? 0) > 0.2) why.push({ k: 'fresh', muscle: m }) }
      if (l.length > 3) { const m = behind.find((x) => WORKS[f].includes(x)); if (m) why.push({ k: 'behind', muscle: m }) }
    }
    if (missedDays.length && i === 0) why.push({ k: 'missed' })
    if (lighter) why.push({ k: 'lighter_week' })
    if (p.sore.length && !isCardio(f)) why.push({ k: 'sore' })
    if (p.care) why.push({ k: 'care' })
    why.push({ k: 'aim', aim: p.aims[0] })
    return { at, status: d === wd ? 'today' : 'plan', focus: f, place: placeFor(p, f, mainDays + i), done, why }
  })

  let today = days[wd - 1]
  if (today.status === 'today') {
    if (today.focus && ready === 'light') today = { ...today, focus: 'light', why: [{ k: 'light' }] }
    else if (today.focus && ready === 'less') today = { ...today, focus: today.focus === 'cardio_hard' ? 'cardio_easy' : today.focus, why: [{ k: 'less' }, ...today.why] }
    if (mine?.focus === 'rest') today = { ...today, focus: null, place: null, why: [{ k: 'yours' }] }
    else if (mine?.focus) today = { ...today, focus: mine.focus, place: mine.place ?? placeFor(p, mine.focus, mainDays), why: [{ k: 'yours' }] }
    if (mine?.place && today.focus) today = { ...today, place: mine.place }
    days[wd - 1] = today
  }
  return { days, today, amount: (lighter ? 0.7 : 1) * (ready === 'less' ? 0.75 : 1), lighter, ready, needs }
}

// ---------------------------------------------------------------- looking back

export type Fact =
  | { k: 'better'; id: string; from: number; to: number; weeks: number }
  | { k: 'heavier'; id: string; from: number; to: number; weeks: number }
  | { k: 'low'; muscle: MuscleId; sets: number }
  | { k: 'active'; minutes: number; goal: number }
  | { k: 'streak'; weeks: number }
  | { k: 'all_hard' } | { k: 'pause'; days: number }

/** Minutes of moderate activity this week; hard ones count twice, as the WHO counts them. */
export function activeMinutes(entries: readonly Entry[]): number {
  let m = 0
  for (const e of entries) {
    if (e.kind === 'cardio' && e.zones) m += (e.zones[1] + e.zones[2]) / 60 + ((e.zones[3] + e.zones[4]) / 60) * 2 + (e.zones[0] / 60) * 0.5
    else m += e.minutes * (e.kind === 'cardio' ? 1 : 0.5)
  }
  return Math.round(m)
}

/** Weeks in a row, up to now, with at least two sessions. This week counts as soon as it has them. */
export function streak(l: readonly Entry[], now: number): number {
  const monday = mondayOf(now)
  let n = within(l, monday, addDays(monday, 7)).length >= 2 ? 1 : 0
  for (let i = 1; i < 60; i++) { if (within(l, addDays(monday, -7 * i), addDays(monday, -7 * (i - 1))).length >= 2) n++; else break }
  return n
}

export function facts(p: Person, l: readonly Entry[], now: number): Fact[] {
  const out: Fact[] = []
  const lastAt = l[0]?.at
  if (lastAt && now - lastAt > 8 * 86_400_000) out.push({ k: 'pause', days: Math.round((now - lastAt) / 86_400_000) })
  const recent = l.slice(0, 3)
  if (recent.length === 3 && recent.every((e) => e.feel === 'hard' || (e.items.filter((d) => d.feel).length > 0 && e.items.filter((d) => d.feel).every((d) => d.feel === 'hard')))) out.push({ k: 'all_hard' })
  // what has got better: the best set of the last ten days against the first ones
  const best = new Map<string, { at: number; n: number; kg: number }[]>()
  for (const e of [...within(l, addDays(now, -70), now + 1)].reverse()) for (const d of e.items) if (d.sets.length) {
    const top = d.sets.reduce((a, s) => (s.kg > a.kg || (s.kg === a.kg && s.n > a.n) ? s : a))
    best.set(d.id, [...(best.get(d.id) ?? []), { at: e.at, n: top.n, kg: top.kg }])
  }
  const gains: { fact: Fact; by: number }[] = []
  for (const [id, xs] of best) {
    const a = xs[0], b = xs[xs.length - 1]
    const weeks = Math.round((b.at - a.at) / (7 * 86_400_000))
    if (weeks < 1) continue
    if (b.kg > a.kg) gains.push({ fact: { k: 'heavier', id, from: a.kg, to: b.kg, weeks }, by: b.kg / Math.max(1, a.kg) })
    else if (b.kg === a.kg && b.n > a.n) gains.push({ fact: { k: 'better', id, from: a.n, to: b.n, weeks }, by: b.n / a.n })
  }
  gains.sort((x, y) => y.by - x.by).slice(0, 2).forEach((g) => out.push(g.fact))
  const s = streak(l, now)
  if (s >= 2) out.push({ k: 'streak', weeks: s })
  // two weeks of data before anything is called too little
  const two = within(l, addDays(now, -14), now + 1)
  if (two.length >= 4 && l.some((e) => now - e.at > 12 * 86_400_000)) {
    const sets = setsPerMuscle(two)
    const low = (['chest', 'lats', 'quads', 'hamstrings', 'abs', 'front_delts'] as MuscleId[]).map((m) => ({ m, n: (sets[m] ?? 0) / 2 })).sort((x, y) => x.n - y.n)[0]
    if (low.n < 4 && p.aims[0] !== 'endurance') out.push({ k: 'low', muscle: low.m, sets: Math.round(low.n) })
  }
  const monday = mondayOf(now)
  out.push({ k: 'active', minutes: activeMinutes(within(l, monday, addDays(monday, 7))), goal: 150 })
  return out
}
