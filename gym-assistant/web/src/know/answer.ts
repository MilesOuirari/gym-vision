/**
 * Answers a query from the graph. `say` is the finished answer in the person's language.
 */
import { equipmentById } from '../app/catalogue'
import type { MuscleId } from '../contracts/body'
import type { Lang } from '../contracts/catalogue'
import { muscleList } from '../i18n'
import { easier, harder, wayTo } from '../moves/ladders'
import { hasMove, move } from '../moves/list'
import { moveText } from '../moves/words'
import type { Need } from '../moves/types'
import { personWords } from '../person/words'
import type { BodyPart } from '../train/machines'
import { machineName } from '../train/words'
import { load } from '../screens/fuel/store'
import { foodDay, mine } from './mine'
import { machineHow } from './machineWords'
import { listed, speech } from './speech'
import { topicText } from './topicWords'
import { aboutSubstance, substanceName } from './substances'
import { allDoing, AREA, from, jointsOf, jointsUnknown, kindOf, musclesOf, needsOf } from './graph'
import type { Find, Query } from './query'

export interface Answer {
  /** What the graph found, one fact a line, in plain English: the tests look at it. */
  facts: string[]
  /** The movements and machines in it, best first: the screen can show them. */
  items: string[]
  /** The same in the person's language, as it is said. */
  say: string
  /** What to light up on the body when there is no movement to show. */
  heat?: Partial<Record<MuscleId, number>>
  /** The screen that has more about it. */
  go?: string
  /** The person's own numbers, said after it. */
  own?: string
  /** Said after the answer, word for word. */
  care?: string
}

const PAIN: Record<Lang, string> = {
  en: 'If it hurts, stop. If the pain stays, see a doctor.', de: 'Wenn es wehtut, hör auf. Bleibt der Schmerz, geh zum Arzt.',
  fr: 'Si ça fait mal, arrêtez. Si la douleur reste, consultez un médecin.', ar: 'إذا شعرت بألم فتوقف. وإذا استمر الألم فراجع الطبيب.',
}
const HEALTH: Record<Lang, string> = {
  en: 'If you have an illness or take medication, ask your doctor first.', de: 'Wenn du krank bist oder Medikamente nimmst, frag vorher deinen Arzt.',
  fr: 'Si vous avez une maladie ou prenez des médicaments, demandez d’abord à votre médecin.', ar: 'إذا كنت مريضًا أو تتناول أدوية، فاسأل طبيبك أولًا.',
}
/** Fixed sentences: with two exercises in the facts the model gave the one the other's instructions. */
const TRY: Record<Lang, [string, string]> = { en: ['Try this', 'If that is still too hard'], de: ['Versuch das', 'Wenn das noch zu schwer ist'], fr: ['Essayez ceci', 'Si c’est encore trop dur'], ar: ['جرّب هذا', 'إذا كان ذلك ما زال صعبًا'] }
const CAREFUL = new Set(['protein', 'losing_fat', 'heart_zones', 'ill', 'breathing', 'calories'])

const bare = (id: string): string => id.replace(/^machine:/, '')
export const nameOf = (id: string, lang: Lang): string => machineName(bare(id), lang)
const level = (id: string): number => (hasMove(id) ? move(id).level : 0)
const HARD = ['', 'very easy', 'easy', 'fairly easy', 'medium', 'medium to hard', 'hard', 'hard', 'very hard', 'very hard', 'extremely hard']

/** Does it fit everything that was asked for? Machines whose joints are not known never pass a sore joint. */
export function fits(id: string, q: Omit<Find, 'ask'>): boolean {
  const k = kindOf(id)
  if (q.kind === 'machine' ? k !== 'machine' : q.kind === 'cardio' ? !(hasMove(id) ? move(id).job === 'cardio' : equipmentById(bare(id))?.category === 'cardio') : false) return false
  const ms = q.muscle ? (AREA[q.muscle] ?? [q.muscle as MuscleId]) : null
  if (ms && !musclesOf(id).some((m) => m.w >= 0.6 && ms.includes(m.id))) return false
  if (q.spare?.length && (jointsUnknown.has(id) || jointsOf(id).some((j) => q.spare!.includes(j)))) return false
  // A wall is everywhere.
  if (q.with && (k === 'machine' || needsOf(id).some((g) => g !== 'wall' && !q.with!.includes(g)))) return false
  if (q.quiet && hasMove(id) && move(id).jump) return false
  if (q.level === 'easy' && hasMove(id) && level(id) > 2) return false
  if (q.level === 'hard' && (k === 'machine' || level(id) < 5)) return false
  return true
}

/** The best few, one after the other as different from each other as the graph allows. */
export function search(q: Omit<Find, 'ask'>, most = 4, not: readonly string[] = []): string[] {
  const ms = q.muscle ? (AREA[q.muscle] ?? [q.muscle as MuscleId]) : null
  const score = (id: string): number => {
    const hit = ms ? Math.max(...musclesOf(id).filter((m) => ms.includes(m.id)).map((m) => m.w)) : 0.5
    const used = q.with?.length ? (needsOf(id).some((g) => q.with!.includes(g)) ? 0.35 : 0) : 0
    const usual = hasMove(id) ? (move(id).job === 'warm' ? -0.6 : move(id).job === 'skill' ? -0.4 : 0) - (q.level === 'hard' ? Math.abs(level(id) - 6) : q.level === 'easy' ? 0 : Math.max(0, level(id) - 4)) * 0.08 : q.kind ? 0 : -0.15
    const known = !hasMove(id) && !jointsUnknown.has(id) ? 0.1 : 0
    return hit + used + usual + known
  }
  const left = allDoing().filter((id) => !not.includes(id) && fits(id, q)).map((id) => ({ id, s: score(id) })).sort((a, b) => b.s - a.s)
  const out: string[] = []
  const groups = new Map<string, number>()
  while (out.length < most && left.length) {
    // The same muscle or the same family again counts a little less each time.
    const worth = (x: { id: string; s: number }): number => x.s - 0.3 * (groups.get(musclesOf(x.id)[0]?.id ?? '') ?? 0) - 0.25 * (groups.get(family(x.id)) ?? 0)
    left.sort((a, b) => worth(b) - worth(a))
    const { id } = left.shift()!
    out.push(id)
    for (const g of [musclesOf(id)[0]?.id ?? '', family(id)]) groups.set(g, (groups.get(g) ?? 0) + 1)
  }
  return out
}
const family = (id: string): string => (hasMove(id) ? (easier(id) ?? harder(id) ?? id) : equipmentById(bare(id))?.category ?? id)

/** What to do in place of something: the same job first, then the same muscle. */
export function insteadOf(id: string, spare: readonly BodyPart[] = [], gear?: readonly Need[]): string[] {
  const q = { ...(spare.length ? { spare: [...spare] } : {}), ...(gear ? { with: [...gear] } : {}) }
  const like = from(id, 'like').map((e) => e.to).filter((x) => fits(x, q)).sort((a, b) => Math.abs(level(a) - level(id)) - Math.abs(level(b) - level(id)))
  const main = musclesOf(id)[0]?.id
  return [...new Set([...like.slice(0, 2), ...(main ? search({ ...q, muscle: main }, 4, [id]) : [])])].filter((x) => x !== id).slice(0, 3)
}

const HOLD = (id: string): string => (hasMove(id) ? `${move(id).range[0]} to ${move(id).range[1]} ${move(id).timed ? 'seconds' : 'repetitions'}${move(id).sides ? ' per side' : ''}` : '')

export function answer(q: Query, lang: Lang, passed: ReadonlySet<string> = new Set()): Answer {
  const n = (id: string): string => nameOf(id, lang)
  const p = personWords(lang)
  const joints = (js: readonly BodyPart[]): string => js.map((j) => (j === 'other' ? '' : p(`part_${j}`))).filter(Boolean).join(', ')
  const muscles = (id: string, least = 0.6): string => muscleList(musclesOf(id).filter((m) => m.w >= least).map((m) => m.id), lang)
  const gear = (gs: readonly Need[]): string => gs.map((g) => p(`gear_${g}`)).join(', ')
  const line = (id: string): string => `${n(id)}: ${muscles(id)}${hasMove(id) ? `; ${HARD[level(id)]}; ${needsOf(id).length ? `needs: ${gear(needsOf(id))}` : 'needs nothing'}; ${HOLD(id)}` : '; machine or equipment'}`
  const s = speech(lang)
  const all = (ids: readonly string[]): string => listed(ids.map(n), lang)
  if ('do' in q) return { facts: [], items: [], say: '' }
  switch (q.ask) {
    case 'how': {
      if (hasMove(q.of)) { const t = moveText(q.of, lang); return { facts: [`${t.name}. ${t.setup} ${t.form} ${t.avoid}`], items: [q.of], say: `${t.name}. ${t.setup} ${t.form} ${t.avoid}` } }
      const say = machineHow(bare(q.of), n(q.of), lang)
      return { facts: [machineHow(bare(q.of), n(q.of), 'en')], items: [q.of], say }
    }
    case 'muscles': { const helps = musclesOf(q.of).filter((m) => m.w < 0.6).map((m) => m.id).slice(0, 3); return { facts: [`${n(q.of)} trains mainly: ${muscles(q.of)}.`, ...(helps.length ? [`It also uses: ${muscleList(helps, lang)}.`] : [])], items: [q.of], say: [s('trains', { name: n(q.of), list: muscles(q.of) }), helps.length ? s('helps', { list: muscleList(helps, lang) }) : ''].filter(Boolean).join(' ') } }
    case 'find': {
      const found = search(q, q.muscle || q.kind ? 3 : 4)
      if (!found.length) return { facts: ['The app knows no exercise that fits all of this.'], items: [], say: s('fits_none') }
      return { facts: [`These fit${q.spare?.length ? ` and put no load on: ${joints(q.spare)}` : ''}:`, ...found.map((id) => `- ${line(id)}`)], items: found, say: s('fits', { list: all(found) }), ...(q.spare?.length ? { care: PAIN[lang] } : {}) }
    }
    case 'easier': case 'harder': {
      const next = hasMove(q.of) ? (q.ask === 'easier' ? easier(q.of) : harder(q.of)) : null
      if (next) {
        // Who cannot do one of these may not manage the next easier one either.
        const more = q.ask === 'easier' ? easier(next) : null
        const [first, then] = TRY[lang]
        const say = `${first}: ${n(next)}. ${moveText(next, lang).form}${more ? ` ${then}: ${n(more)}.` : ''}`
        return { say, facts: [`The next ${q.ask} step from ${n(q.of)} is ${n(next)}.`, `How to do ${n(next)}: ${moveText(next, lang).form}`, ...(more ? [`If that is still too hard: ${n(more)}.`] : [])], items: [next, ...(more ? [more] : []), q.of] }
      }
      if (!hasMove(q.of)) return { facts: [`On ${n(q.of)}: ${q.ask === 'easier' ? 'take less weight' : 'take a little more weight, the smallest step there is'}, and keep the movement clean.`], items: [q.of], say: s(q.ask === 'easier' ? 'less' : 'more', { name: n(q.of) }) }
      const main = musclesOf(q.of)[0].id
      const others = search({ muscle: main }, 12, [q.of]).filter((x) => hasMove(x) && (q.ask === 'easier' ? level(x) < level(q.of) : level(x) > level(q.of))).slice(0, 2)
      return others.length ? { facts: [`${q.ask === 'easier' ? 'Easier' : 'Harder'} than ${n(q.of)} for the same muscle: ${others.map(n).join(', ')}.`], items: others, say: s('other_ones', { list: all(others) }) }
        : { facts: [q.ask === 'easier' ? `${n(q.of)} is already among the easiest. Do fewer or shorter sets.` : `For ${n(q.of)} the app knows nothing harder. Do it more slowly or do more.`], items: [q.of], say: s(q.ask === 'easier' ? 'most' : 'hardest', { name: n(q.of) }) }
    }
    case 'instead': {
      const found = insteadOf(q.of, q.spare, q.with)
      return found.length ? { facts: [`In place of ${n(q.of)}${q.spare?.length ? `, without load on ${joints(q.spare)}` : ''}:`, ...found.map((id) => `- ${line(id)}`)], items: found, say: s('instead', { name: n(q.of), list: all(found) }), ...(q.spare?.length ? { care: PAIN[lang] } : {}) }
        : { facts: [`The app knows nothing that replaces ${n(q.of)} under these conditions.`], items: [], say: s('instead_none', { name: n(q.of) }) }
    }
    case 'joints': {
      if (jointsUnknown.has(q.of)) return { facts: [`The app does not know which joints ${n(q.of)} loads. Ask a trainer, and stop if it hurts.`], items: [q.of], say: s('loads_unknown', { name: n(q.of) }) }
      const js = jointsOf(q.of)
      if (!q.part) return { facts: [js.length ? `${n(q.of)} loads these joints: ${joints(js)}.` : `${n(q.of)} puts hardly any load on the joints.`], items: [q.of], say: js.length ? s('loads', { name: n(q.of), list: joints(js) }) : s('loads_none', { name: n(q.of) }) }
      const bad = js.includes(q.part)
      const other = bad ? insteadOf(q.of, [q.part]) : []
      return { facts: [bad ? `${n(q.of)} loads this joint: ${joints([q.part])}. Not a good idea while it hurts.` : `${n(q.of)} is fine: it puts no notable load on: ${joints([q.part])}.`, ...(other.length ? [`Better for now: ${other.slice(0, 2).map(n).join(', ')}.`] : [])], items: [q.of, ...other], say: [s(bad ? 'bad' : 'fine', { name: n(q.of), part: joints([q.part]) }), other.length ? s('better', { list: all(other.slice(0, 2)) }) : ''].filter(Boolean).join(' '), care: PAIN[lang] }
    }
    case 'needs': return { facts: [hasMove(q.of) ? (needsOf(q.of).length ? `${n(q.of)} needs: ${gear(needsOf(q.of))}.` : `${n(q.of)} needs no equipment.`) : `${n(q.of)} is a piece of gym equipment itself.`], items: [q.of], say: !hasMove(q.of) ? s('needs_machine', { name: n(q.of) }) : needsOf(q.of).length ? s('needs', { name: n(q.of), list: gear(needsOf(q.of)) }) : s('needs_none', { name: n(q.of) }) }
    case 'way': {
      const left = wayTo(q.of, passed)
      return { facts: left.length ? [`How to get to ${n(q.of)}${lang === 'en' ? '' : ` (${nameOf(q.of, 'en')})`}: ${left.length} steps are left. The next one is ${n(left[0])}${left.length > 2 ? `, then ${n(left[1])}` : ''}. The last one before it is ${n(left[Math.max(0, left.length - 2)])}.`, 'Nobody can say how many weeks it takes.'] : [`Every step to ${n(q.of)} is done already.`], items: left.slice(0, 1).concat(q.of), say: left.length ? s('way', { name: n(q.of), n: left.length, next: n(left[0]) }) : s('g_there', { name: n(q.of) }), go: '/calisthenics' }
    }
    case 'compare': {
      const both = [q.of, q.and]
      return { facts: both.map((id) => `${n(id)}: trains ${muscles(id)}${hasMove(id) ? `; ${HARD[level(id)]}` : ''}; ${jointsUnknown.has(id) ? 'joints not known' : jointsOf(id).length ? `loads ${joints(jointsOf(id))}` : 'hardly loads any joint'}.`).concat(['Neither is better in general: it depends on the aim. Doing both is fine.']), items: both, say: [...both.map((id) => s('trains', { name: n(id), list: muscles(id) })), s('neither')].join(' ') }
    }
    case 'topic': {
      // What the app has worked out for this person belongs to the general answer.
      const own = q.topic === 'protein' || q.topic === 'calories' || q.topic === 'losing_fat' ? foodDay(lang)?.line : undefined
      return { facts: [topicText(q.topic, 'en')], items: [], say: topicText(q.topic, lang), ...(own ? { own } : {}), ...(CAREFUL.has(q.topic) ? { care: HEALTH[lang] } : {}) }
    }
    case 'substance': {
      const a = aboutSubstance(q.of, lang, load().profile)
      const name = substanceName(q.of, lang)
      return { say: `${name}: ${a.say}`, facts: [`${name}: ${a.say}`], items: [], ...(a.care ? { care: a.care } : {}) }
    }
    case 'mine': return mine(q.what, lang)
    case 'unknown': return { facts: [`The app does not know "${q.name}".`], items: [], say: s('unknown', { name: q.name }) }
    case 'other': return { facts: [], items: [], say: s('other') }
    default: return { facts: [], items: [], say: s('other') }
  }
}
