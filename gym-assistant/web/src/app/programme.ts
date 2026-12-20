/**
 * The training plan. There is no account, so the plan is a local programme picked from a few
 * sensible templates and edited on the phone. Every exercise in it is one the app really has.
 */
import type { MuscleId } from '../contracts/body'
import type { MessageKey } from '../i18n'
import { exerciseById } from './exercises'
import { persisted, useStore } from './store'

export interface PlanItem {
  exercise: string
  sets: number
  /** Repetitions, or seconds for a hold. */
  reps: number
  /** Kilograms; 0 = body weight. */
  load: number
}

export interface PlanDay { title: MessageKey; items: PlanItem[] }
export interface Template { id: string; name: MessageKey; desc: MessageKey; perWeek: number; days: PlanDay[] }

const i = (exercise: string, sets: number, reps: number, load = 0): PlanItem => ({ exercise, sets, reps, load })

export const TEMPLATES: readonly Template[] = [
  {
    id: 'full_body', name: 'tpl_full_body', desc: 'tpl_full_body_desc', perWeek: 3,
    days: [
      { title: 'day_full_a', items: [i('squat', 4, 8, 60), i('push_up', 3, 12), i('bent_over_row', 3, 10, 40), i('glute_bridge', 3, 12), i('plank', 3, 40)] },
      { title: 'day_full_b', items: [i('deadlift', 4, 6, 80), i('shoulder_press', 3, 10, 14), i('lunge', 3, 10, 12), i('bicep_curl', 3, 12, 10), i('sit_up', 3, 15)] },
      { title: 'day_full_c', items: [i('squat', 3, 10, 50), i('push_up', 3, 10), i('lateral_raise', 3, 15, 6), i('boxing', 3, 30), i('jumping_jack', 3, 40)] },
    ],
  },
  {
    id: 'upper_lower', name: 'tpl_upper_lower', desc: 'tpl_upper_lower_desc', perWeek: 4,
    days: [
      { title: 'day_upper', items: [i('push_up', 4, 12), i('bent_over_row', 4, 8, 45), i('shoulder_press', 3, 10, 14), i('lat_pulldown', 3, 10, 45), i('lateral_raise', 3, 15, 6), i('bicep_curl', 3, 12, 10)] },
      { title: 'day_lower', items: [i('squat', 4, 8, 60), i('deadlift', 3, 6, 80), i('lunge', 3, 10, 12), i('glute_bridge', 3, 12), i('plank', 3, 45)] },
    ],
  },
  {
    id: 'ppl', name: 'tpl_ppl', desc: 'tpl_ppl_desc', perWeek: 3,
    days: [
      { title: 'day_push', items: [i('push_up', 4, 12), i('shoulder_press', 4, 8, 16), i('lateral_raise', 3, 15, 6), i('boxing', 3, 30)] },
      { title: 'day_pull', items: [i('deadlift', 4, 5, 90), i('bent_over_row', 4, 8, 45), i('lat_pulldown', 3, 10, 45), i('bicep_curl', 3, 12, 10)] },
      { title: 'day_legs', items: [i('squat', 4, 8, 60), i('lunge', 3, 10, 12), i('glute_bridge', 3, 12), i('sit_up', 3, 15), i('plank', 3, 45)] },
    ],
  },
]

export interface Programme {
  templateId: string
  /** The day shown on Today. */
  dayIndex: number
  /** Edited days, by index; missing days use the template. */
  edits: Record<number, PlanItem[]>
  /** Sessions finished since the programme started, for "Week n of 8". */
  sessions: number
}

export const PROGRAMME_WEEKS = 8

export const programme = persisted<Programme>('gym.programme.v1', { templateId: 'full_body', dayIndex: 0, edits: {}, sessions: 0 }, (v) => {
  const o = (v ?? {}) as Partial<Programme>
  const tpl = TEMPLATES.find((x) => x.id === o.templateId) ?? TEMPLATES[0]
  const edits: Record<number, PlanItem[]> = {}
  for (const [k, items] of Object.entries(o.edits ?? {})) {
    if (Array.isArray(items)) edits[Number(k)] = items.filter((x) => x && exerciseById(x.exercise))
  }
  return {
    templateId: tpl.id,
    dayIndex: Math.min(Math.max(0, Number(o.dayIndex) || 0), tpl.days.length - 1),
    edits,
    sessions: Math.max(0, Number(o.sessions) || 0),
  }
})
export const useProgramme = (): Programme => useStore(programme)

export const templateOf = (p: Programme): Template => TEMPLATES.find((t) => t.id === p.templateId) ?? TEMPLATES[0]

export function dayOf(p: Programme, index = p.dayIndex): PlanDay {
  const tpl = templateOf(p)
  const day = tpl.days[index] ?? tpl.days[0]
  return { title: day.title, items: p.edits[index] ?? day.items }
}

export function setDayItems(index: number, items: PlanItem[]): void {
  programme.set((p) => ({ ...p, edits: { ...p.edits, [index]: items } }))
}

export function resetDay(index: number): void {
  programme.set((p) => {
    const edits = { ...p.edits }
    delete edits[index]
    return { ...p, edits }
  })
}

export function chooseTemplate(id: string): void {
  programme.set((p) => (p.templateId === id ? p : { templateId: id, dayIndex: 0, edits: {}, sessions: p.sessions }))
}

export function chooseDay(index: number): void {
  programme.set((p) => ({ ...p, dayIndex: index }))
}

export function finishSession(): void {
  programme.set((p) => ({ ...p, sessions: p.sessions + 1, dayIndex: (p.dayIndex + 1) % templateOf(p).days.length }))
}

export function weekOf(p: Programme): number {
  return Math.min(PROGRAMME_WEEKS, Math.floor(p.sessions / templateOf(p).perWeek) + 1)
}

/** About how long a day takes: work plus rest per set, rounded to 5 minutes. */
export function minutesOf(day: PlanDay): number {
  let s = 0
  for (const it of day.items) {
    const ex = exerciseById(it.exercise)
    const work = ex?.hold || it.exercise === 'boxing' || it.exercise === 'jumping_jack' ? it.reps : it.reps * 3.2
    s += it.sets * (work + 90) + 60
  }
  return Math.max(10, Math.round(s / 60 / 5) * 5)
}

/**
 * How hard each muscle works over the whole day: the work every exercise asks of it, weighted
 * by sets, relative to the hardest-working muscle. Muscles that only steady the body fade out.
 */
export function dayHeat(day: PlanDay): Partial<Record<MuscleId, number>> {
  const sum: Partial<Record<MuscleId, number>> = {}
  for (const it of day.items) {
    const ex = exerciseById(it.exercise)
    if (!ex) continue
    for (const [m, v] of Object.entries(ex.heat) as [MuscleId, number][]) sum[m] = (sum[m] ?? 0) + v * v * it.sets
  }
  const top = Math.max(0, ...Object.values(sum).map((v) => v ?? 0))
  const heat: Partial<Record<MuscleId, number>> = {}
  if (!top) return heat
  for (const [m, v] of Object.entries(sum) as [MuscleId, number][]) {
    const h = Math.sqrt(v / top)
    if (h >= 0.3) heat[m] = Math.round(h * 100) / 100
  }
  return heat
}

/** Is this a timed item (hold, punches or jacks for a number of seconds)? */
export const isTimed = (it: PlanItem): boolean => !!exerciseById(it.exercise)?.hold || it.exercise === 'boxing' || it.exercise === 'jumping_jack'
