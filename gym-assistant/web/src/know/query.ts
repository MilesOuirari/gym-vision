/**
 * The question as the graph understands it (tools/know/SPEC.md). The language model writes it as
 * one short line, held to `GRAMMAR`; it never writes a fact.
 */
import type { MuscleId } from '../contracts/body'
import { MUSCLES } from '../contracts/body'
import { SKILLS, type SkillId } from '../moves/ladders'
import type { Need } from '../moves/types'
import type { BodyPart } from '../train/machines'
import { inSessions, orderGrammar, orderOf } from '../person/orders'
import { partsIn, plain, SKILL_WORDS, type Wish } from '../person/tell'
import { SUBSTANCES, substancesIn } from './substances'
import { gearIn } from './words'
import { ENGLISH, namedIn, resolve, wordName } from './names'

export const JOINT_NAMES = ['knee', 'back', 'shoulder', 'elbow', 'wrist', 'neck', 'hip', 'ankle'] as const satisfies readonly BodyPart[]
export const GEAR_NAMES = ['bar', 'low_bar', 'dip_bars', 'parallettes', 'rings', 'pole', 'wall', 'chair', 'table', 'anchor', 'band', 'dumbbells', 'backpack', 'rope'] as const satisfies readonly Need[]
export const TOPICS = ['protein', 'calories', 'water', 'before_training', 'after_training', 'sleep', 'warm_up', 'soreness', 'rest_between_sets', 'how_often', 'how_many_reps', 'heart_zones', 'losing_fat', 'building_muscle', 'cardio_amount', 'breathing', 'stretching', 'ill'] as const
export const MINE = ['today', 'why', 'last', 'week', 'goal', 'food', 'vitamins'] as const
export const AREAS = ['legs', 'back', 'shoulders', 'arms', 'core'] as const
export type Topic = (typeof TOPICS)[number]
export type Mine = (typeof MINE)[number]
export type Where = MuscleId | (typeof AREAS)[number]

export interface Find { ask: 'find'; muscle?: Where; spare?: BodyPart[]; with?: Need[]; level?: 'easy' | 'hard'; quiet?: true; kind?: 'machine' | 'cardio' }
export type Query =
  | { ask: 'how' | 'muscles' | 'easier' | 'harder' | 'needs'; of: string }
  | Find
  | { ask: 'instead'; of: string; spare?: BodyPart[]; with?: Need[] }
  | { ask: 'joints'; of: string; part?: BodyPart }
  | { ask: 'way'; of: SkillId }
  | { ask: 'compare'; of: string; and: string }
  | { ask: 'topic'; topic: Topic }
  | { ask: 'mine'; what: Mine }
  /** A supplement, vitamin or mineral (substances.ts). */
  | { ask: 'substance'; of: string }
  | { do: string[] }
  | { ask: 'danger' }
  | { ask: 'other' }
  /** Understood, but the thing that was named is not in the graph. */
  | { ask: 'unknown'; name: string }

/** The words the model writes, where a plainer one than the query's works better. */
const LINE: Readonly<Record<string, string>> = { howto: 'how', steps_to: 'way' }

const THINGS = new Set(['pull_up_bar', 'gymnastic_rings', 'dumbbell', 'dumbbells', 'resistance_band', 'functional_training_rig', 'step_platform', 'dip_station', 'dip_bars', 'olympic_barbell'])
/** Words that point back to what was just talked about. */
const BACK = /(?:^| )(?:it|that|this|one|them|those|its|es|das|dies(?:e[srnm]?)?|die|davon|dabei|damit|dafur|dazu|sie|ca|cela|le|la|les|l|en|celui|celle|(?:هذا|هذه|هاد|هيدا|ده|دي|ذلك|هو|هي)|\p{Script=Arabic}{2,}(?:ه|ها))(?= |$|[?.!,])/u
/** The things a sentence is about: what it names, or, when it names nothing but points back, the last one. */
export function meant(text: string, last?: string): string[] {
  // "I only have dumbbells" is about what there is, not about an exercise.
  const all = namedIn(text)
  const real = all.filter((x) => !THINGS.has(x.replace('machine:', '')))
  const names = gearIn(text).length || real.length ? real : all
  return names.length || !last || substancesIn(text).length || !BACK.test(plain(text)) ? names : [last]
}

const alt = (xs: readonly string[]): string => xs.map((x) => `"${x}"`).join(' | ')
/**
 * GBNF: only sentences of the query language can come out, and only with what the question has in
 * it: where the graph finds exercises, joints, equipment or skills by name, the model has to choose
 * among those. Where it finds none, everything is open.
 */
export function grammarFor(text: string, last?: string): string {
  const s = plain(text)
  const names = meant(text, last)
  const pills = substancesIn(text)
  const skills = [...new Set([...names.filter((x) => (SKILLS as readonly string[]).includes(x)), ...SKILL_WORDS.filter(([, r]) => r.test(s)).map(([k]) => k)])]
  const parts = partsIn(text)
  const gear = gearIn(text)
  const more = orderGrammar(alt)
  return `root ::= ("howto" | "muscles" | "easier" | "harder" | "needs") x | "find" muscle? spare? with? level? quiet? kind? | "instead" x spare? with? | "joints" x (" part=" joint)? | ${skills.length ? '"steps_to " skill | ' : ''} "compare " name " / " name | "topic " topic | "substance " substance | "mine " mine | "do " act ("; " act)? ("; " act)? | "danger" | "other"
x ::= " exercise=" ${names.length ? `(${alt(names.map(wordName))})` : 'name'}
name ::= ${alt(ENGLISH)}
muscle ::= " muscle=" (${alt(['neck', ...MUSCLES.filter((m) => m !== 'neck'), ...AREAS])})
spare ::= " spare=" joint ("," joint)?
with ::= " with=" ("none" | gear ("," gear){0,3})
level ::= " level=" ("easy" | "hard")
quiet ::= " quiet"
kind ::= " kind=" ("machine" | "cardio")
joint ::= ${alt(parts.length ? parts : JOINT_NAMES)}
gear ::= ${alt(gear.length ? gear : GEAR_NAMES)}
skill ::= ${alt(skills.length ? skills : SKILLS)}
topic ::= ${alt(TOPICS)}
substance ::= ${alt((pills.length ? pills : SUBSTANCES).map((x) => x.replaceAll('_', ' ')))}
mine ::= ${alt(MINE)}
act ::= ("sore " | "fine ") joint | ("minutes " | "minutes_always " | "weight ") [1-9] [0-9]{0,2} | "place " ("home" | "gym" | "park") | ("have " | "havenot ") gear | "tired" | "rest" | "focus " ("full" | "upper" | "lower" | "core" | "cardio_easy") | "days " [1-7] | "quiet" | "aim " ("muscle" | "strength" | "fat" | "endurance") | "skill " skill | "loud" | ${more.act}
it ::= ${names.length ? alt(names.map(wordName)) : 'name'}
${more.rules}
`
}

/** The line as a query; null if it is not one. Names are looked up in the graph. */
export function readQuery(line: string): Query | null {
  const s = line.trim()
  const [said] = s.split(' ', 1)
  const rest = s.slice(said.length).trim()
  const word = LINE[said] ?? said
  if (word === 'danger' || word === 'other') return { ask: word }
  if (word === 'topic') return (TOPICS as readonly string[]).includes(rest) ? { ask: 'topic', topic: rest as Topic } : null
  if (word === 'substance') { const id = rest.replaceAll(' ', '_'); return SUBSTANCES.includes(id) ? { ask: 'substance', of: id } : null }
  if (word === 'mine') return (MINE as readonly string[]).includes(rest) ? { ask: 'mine', what: rest as Mine } : null
  if (word === 'way') return (SKILLS as readonly string[]).includes(rest) ? { ask: 'way', of: rest as SkillId } : null
  if (word === 'do') return rest ? { do: rest.split('; ') } : null
  const more: Record<string, string> = {}
  const name = rest.replace(/(?:^| )exercise=/, ' ').replace(/(?:^| )(muscle|spare|with|level|kind|part)=(\S+)/g, (_, k: string, v: string) => { more[k] = v; return '' }).replace(/(?:^| )quiet$|^quiet /, () => { more.quiet = '1'; return '' }).trim()
  const spare = more.spare ? { spare: more.spare.split(',') as BodyPart[] } : {}
  const gear = more.with ? { with: (more.with === 'none' ? [] : more.with.split(',')) as Need[] } : {}
  if (word === 'find') return { ask: 'find', ...(more.muscle ? { muscle: more.muscle as Where } : {}), ...spare, ...gear, ...(more.level ? { level: more.level as 'easy' } : {}), ...(more.quiet ? { quiet: true as const } : {}), ...(more.kind ? { kind: more.kind as 'cardio' } : {}) }
  if (word === 'compare') {
    const [a, b] = name.split(' / ')
    const x = resolve(a ?? '')
    const y = resolve(b ?? '')
    return x && y ? { ask: 'compare', of: x, and: y } : { ask: 'unknown', name: x ? b : a }
  }
  if (!['how', 'muscles', 'easier', 'harder', 'needs', 'instead', 'joints'].includes(word)) return null
  const of = resolve(name)
  if (!of) return { ask: 'unknown', name }
  if (word === 'instead') return { ask: 'instead', of, ...spare, ...gear }
  if (word === 'joints') return { ask: 'joints', of, ...(more.part ? { part: more.part as BodyPart } : {}) }
  return { ask: word as 'how', of }
}

/** A movement or machine that can be in a session, by its name. */
const thing = (name: string): string | null => { const id = resolve(name)?.replace('machine:', ''); return id && inSessions(id) ? id : null }
/** The things to do as the app's own wishes, so that both ways of understanding end in the same place. */
export function wishesOf(acts: readonly string[]): Wish[] {
  return acts.flatMap((a): Wish[] => {
    const [w, x] = a.split(' ')
    switch (w) {
      case 'sore': case 'fine': return [{ k: w, part: x as BodyPart }]
      case 'minutes': return [{ k: 'minutes_today', n: Math.min(90, Math.max(10, Number(x))) }]
      case 'minutes_always': return [{ k: 'minutes', n: Math.min(90, Math.max(10, Number(x))) }]
      case 'place': return [{ k: 'place', place: x as 'home' }]
      case 'have': case 'havenot': return [{ k: w, thing: x as Need }]
      case 'tired': case 'rest': case 'quiet': return [{ k: w }]
      case 'focus': return [{ k: 'focus', focus: x as 'full' }]
      case 'days': return [{ k: 'days', n: Number(x) }]
      case 'weight': return Number(x) >= 35 && Number(x) <= 220 ? [{ k: 'weight', kg: Number(x) }] : []
      case 'aim': return [{ k: 'aim', aim: x as 'fat' }]
      case 'skill': return [{ k: 'skill', skill: x as SkillId }]
      case 'loud': return [{ k: 'loud' }]
      default: { const o = orderOf(a, thing); return o ? [o] : [] }
    }
  })
}
