/** The coach's day, put together from everything known: what the Today, week and cardio screens show. */
import { useMemo } from 'react'
import { activitiesFor, buildCardio, type CardioPlan, stylesFor, totalSecs } from '../cardio/plan'
import { buildSession, type Focus, minutesOf, type Session } from '../session/build'
import { useMemory } from '../train/memory'
import { dayStart, type Entry, log, tired, useLog } from './log'
import { FRESH, gearAt, type Person, usePerson } from './person'
import { isCardio, type Own, planWeek, useCheckIn, useOwn, type Week } from './week'

export interface Today { person: Person; log: Entry[]; week: Week; own: Own | null; minutes: number; session: Session | null; cardio: CardioPlan | null; lasts: number }

/** The strength session for a day of the week. */
export function sessionFor(p: Person, week: Week, l: readonly Entry[], known: Readonly<Record<string, { reps: number }>>, minutes: number): Session | null {
  const { focus, place } = week.today
  if (!focus || !place || isCardio(focus)) return null
  return buildSession(p, { focus: focus as Focus, place, minutes, amount: week.amount, known, tired: tired(l, Date.now()), turn: l.length })
}
export function cardioFor(p: Person, week: Week, minutes: number): CardioPlan | null {
  const { focus, place } = week.today
  if (!focus || !place || !isCardio(focus)) return null
  const activity = activitiesFor(p, place)[place === 'park' && p.aims[0] === 'health' && p.since === 'new' ? 0 : place === 'park' ? Math.min(1, activitiesFor(p, place).length - 1) : 0]
  const styles = stylesFor(p, activity)
  const style = focus === 'cardio_hard' ? (styles.includes('four') ? 'four' : styles[0]) : styles.includes('walk_run') && p.runStep < 13 ? 'walk_run' : styles[0]
  return { ...buildCardio(p, activity, style, minutes, place, gearAt(p, place)), focus }
}

export function useToday(): Today {
  const p = usePerson() ?? FRESH
  const l = useLog()
  const checkIn = useCheckIn()
  const own = useOwn()
  const { machines } = useMemory()
  const day = dayStart(Date.now())
  return useMemo(() => {
    const week = planWeek(p, l, Date.now(), checkIn, own)
    const minutes = own?.minutes ?? (week.today.focus === 'light' ? Math.min(20, p.minutes) : p.minutes)
    const session = sessionFor(p, week, l, machines, minutes)
    const cardio = cardioFor(p, week, minutes)
    return { person: p, log: l, week, own, minutes, session, cardio, lasts: session ? minutesOf(session) : cardio ? Math.round(totalSecs(cardio) / 60) : 0 }
    // the day is part of the answer: after midnight it is another one
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [p, l, checkIn, own, machines, day])
}
export { log }
