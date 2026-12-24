/** What things are called, for screens and for the live coach. */
import type { MuscleId } from '../../contracts/body'
import { muscleName } from '../../i18n'
import type { Need } from '../../moves/types'
import { moveName } from '../../moves/words'
import type { Place } from '../../person/person'
import { sayOrder } from '../../person/orderWords'
import type { Wish } from '../../person/tell'
import type { DayFocus, Why } from '../../person/week'
import type { P, PKey } from '../../person/words'

export const capital = (s: string): string => s.charAt(0).toUpperCase() + s.slice(1)
export const muscleTitle = (m: MuscleId, lang: Parameters<typeof muscleName>[1]): string => capital(muscleName(m, lang))
export const focusName = (p: P, f: DayFocus | null): string => p(f ? `focus_${f}` : 'focus_rest')
export const placeName = (p: P, x: Place): string => p(`place_${x}`)
export const gearName = (p: P, n: Need): string => p(`gear_${n}`)

export const whyText = (p: P, w: Why, lang: Parameters<typeof muscleTitle>[1]): string =>
  w.k === 'aim' ? p(`why_aim_${w.aim}`) : w.k === 'done' ? '' : 'muscle' in w ? p(`why_${w.k}`, { muscle: muscleTitle(w.muscle, lang) }) : p(`why_${w.k}` as PKey)

/** One understood wish, as the app says it back. */
export function meaningOf(x: Wish, p: P, lang: Parameters<typeof moveName>[1], weight: (kg: number) => string): string {
  switch (x.k) {
    case 'sore': return p('set_sore', { part: p(`part_${x.part}` as 'part_knee') })
    case 'fine': return p('set_fine', { part: p(`part_${x.part}` as 'part_knee') })
    case 'minutes_today': return p('set_minutes_today', { n: x.n })
    case 'minutes': return p('set_minutes', { n: x.n })
    case 'place': return p('set_place', { place: placeName(p, x.place) })
    case 'have': return p('set_have', { thing: gearName(p, x.thing) })
    case 'havenot': return p('set_havenot', { thing: gearName(p, x.thing) })
    case 'tired': return p('set_tired')
    case 'rest': return p('set_rest')
    case 'focus': return p('set_focus', { focus: focusName(p, x.focus) })
    case 'days': return p('set_days', { n: x.n })
    case 'quiet': return p('set_quiet')
    case 'loud': return p('set_loud')
    case 'weight': return p('set_weight', { n: weight(x.kg) })
    case 'aim': return p('set_aim', { aim: p(`aim_${x.aim}`) })
    case 'skill': return p('set_skill', { skill: moveName(x.skill, lang) })
    default: return sayOrder(x, lang, weight)
  }
}
