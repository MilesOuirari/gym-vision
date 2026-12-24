import { useMemo } from 'react'
import type { MuscleId } from '../../../contracts/body'
import type { DietDay } from '../../../diet/today'
import { type D, dietWords } from '../../../diet/words'
import { ACTIVITIES } from '../../../cardio/plan'
import { useToday } from '../../../person/use'
import type { DayFocus } from '../../../person/week'
import { personWords } from '../../../person/words'
import { heatOf } from '../../../session/build'
import { focusName } from '../../person/parts'
import { useFuel } from '../parts'

export function useD(): D {
  const { lang } = useFuel()
  return useMemo(() => dietWords(lang), [lang])
}
export function useFocusName(): (f: DayFocus) => string {
  const { lang } = useFuel()
  return useMemo(() => { const p = personWords(lang); return (f) => focusName(p, f) }, [lang])
}
/** "3 h 20 min", "45 min". */
export function span(d: D, minutes: number): string {
  const m = Math.max(0, Math.round(minutes)), h = Math.floor(m / 60), r = m % 60
  return h === 0 ? d('dur_m', { m: r }) : r === 0 ? d('dur_h', { h }) : d('dur_hm', { h, m: r })
}
const EXAMPLE: Partial<Record<MuscleId, number>> = { quads: 1, chest: 0.85, front_delts: 0.6, glutes: 0.8, lats: 0.7, triceps: 0.5, abs: 0.45 }
/** The muscles today's training works, or has worked; with `always` an example on days without. */
export function useDayHeat(always = false): Partial<Record<MuscleId, number>> {
  const { session, cardio, week } = useToday()
  return useMemo(() => {
    if (week.today.done.length) return heatOf(week.today.done.flatMap((e) => e.items.map((x) => ({ id: x.id, sets: x.sets.length }))))
    if (session) return heatOf(session.steps)
    if (cardio) return Object.fromEntries(ACTIVITIES[cardio.activity].main.map((m, i) => [m, 1 - i * 0.25]))
    return always ? EXAMPLE : {}
  }, [session, cardio, week, always])
}
export const minuteOfDay = (d = new Date()): number => d.getHours() * 60 + d.getMinutes()
export type { DietDay }
