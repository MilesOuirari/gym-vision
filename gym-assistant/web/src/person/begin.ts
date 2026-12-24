/** Starts what is planned for today, from wherever that is asked for. */
import { cardioPlan } from '../cardio/current'
import { current } from '../session/current'
import { type Today, todayNow } from './use'

/** Puts today's session ready and gives the page that leads it; null if nothing is planned. */
export function ready(t: Pick<Today, 'session' | 'cardio'> = todayNow()): string | null {
  if (t.session) { current.set(t.session); return '/session' }
  if (t.cardio) { cardioPlan.set(t.cardio); return '/cardio/go' }
  return null
}
