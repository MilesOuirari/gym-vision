/** Which supplements are worth a look for this person, and why. Few on purpose: food comes first. */
import type { Profile } from '../contracts/nutrition'
import type { Row } from './micros'

export interface Advice { id: string; why: 'r_vegan_b12' | 'r_strength' | 'r_winter' | 'r_no_fish' | 'r_no_dairy' | 'r_iodine' | 'r_iron' | 'r_short' | 'r_sweat' }
export function advise(x: { profile: Profile; rows: readonly Row[]; strength: boolean; long: boolean; month: number }): Advice[] {
  const { diet, avoid } = x.profile
  const out: Advice[] = []
  const short = (id: Row['id'], below: number): boolean => { const r = x.rows.find((y) => y.id === id); return !!r && r.known >= 0.75 && r.share < below }
  const noDairy = diet === 'vegan' || avoid.includes('dairy')
  const noFish = diet === 'vegan' || diet === 'vegetarian' || avoid.includes('fish')
  if (diet === 'vegan') out.push({ id: 'vitamin_b12', why: 'r_vegan_b12' })
  if (x.month >= 9 || x.month <= 2) out.push({ id: 'vitamin_d', why: 'r_winter' })
  if (x.strength) out.push({ id: 'creatine', why: 'r_strength' })
  if (noFish) out.push({ id: 'omega3', why: 'r_no_fish' })
  if (noFish && noDairy) out.push({ id: 'iodine', why: 'r_iodine' })
  if (noDairy && short('calcium', 0.7)) out.push({ id: 'calcium', why: 'r_no_dairy' })
  if (short('iron', 0.7)) out.push({ id: 'iron', why: 'r_iron' })
  if (short('magnesium', 0.7)) out.push({ id: 'magnesium', why: 'r_short' })
  if (x.long) out.push({ id: 'electrolytes', why: 'r_sweat' })
  return out
}
