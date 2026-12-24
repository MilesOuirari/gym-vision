/** When an understood question counts as right. */
import type { Lang } from '../src/contracts/catalogue'
import { resolve } from '../src/know/names'
import type { Query } from '../src/know/query'

export interface Item { id: string; lang: Lang; text: string; gold: Query; alt?: Query[] }
/** Things a person names with the same word: any of them is right. Fixed before the test was run. */
const SAME: Record<string, string> = {
  skipping_rope: 'jump_rope', leg_press_horizontal: 'leg_press_45', leg_press_vertical: 'leg_press_45', flat_bench: 'olympic_flat_bench', indoor_cycle: 'upright_bike', recumbent_bike: 'upright_bike',
  // a squat is a squat, a lunge is a lunge
  bodyweight_squat: 'squat', walking_lunge: 'lunge', reverse_lunge: 'lunge', dumbbell_deadlift: 'deadlift', barbell_deadlift: 'deadlift',
  lying_leg_curl: 'seated_leg_curl', standing_leg_curl: 'seated_leg_curl', kneeling_leg_curl: 'seated_leg_curl', plate_loaded_lat_pulldown: 'lat_pulldown', seated_row_machine: 'seated_cable_row', plate_loaded_seated_row: 'seated_cable_row',
  plate_loaded_chest_press: 'seated_chest_press_machine', pec_fly_rear_delt_machine: 'pec_deck_machine', plate_loaded_shoulder_press: 'shoulder_press_machine', adjustable_dumbbell: 'dumbbell', curved_treadmill: 'treadmill', stepper: 'stair_climber',
}
const canon = (id: string): string => { const x = id.replace(/^machine:/, ''); return SAME[x] ?? x }
/** What was eaten is found by the app itself; a squat is a squat. */
const act = (a: string): string => { const [w, ...x] = a.split(' '); return w === 'ate' ? 'ate' : ['never', 'allow', 'swap'].includes(w) ? `${w} ${canon(resolve(x.join(' ')) ?? x.join(' '))}` : a }
export function key(q: Query): string {
  if ('do' in q) return `do ${q.do.map(act).sort().join('; ')}`
  // Until 2.7 creatine was one of the topics.
  if (q.ask === 'topic' && (q.topic as string) === 'creatine') return key({ ask: 'substance', of: 'creatine' })
  if (q.ask === 'way') return `do skill ${q.of}`
  const o: Record<string, unknown> = { ...q }
  for (const k of ['of', 'and']) if (typeof o[k] === 'string') o[k] = canon(o[k] as string)
  if (q.ask === 'compare') { const [a, b] = [o.of, o.and].sort(); o.of = a; o.and = b }
  for (const k of ['spare', 'with']) if (Array.isArray(o[k])) o[k] = [...(o[k] as string[])].sort().join()
  return Object.keys(o).sort().map((k) => `${k}=${String(o[k])}`).join(' ')
}
export const right = (i: Item, q: Query | null): boolean => !!q && [i.gold, ...(i.alt ?? [])].some((g) => key(g) === key(q))

