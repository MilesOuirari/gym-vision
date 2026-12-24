/**
 * What the live coach is told, and what the app decides itself. The voice model is good at
 * talking and bad at knowing: so facts come from here, changes to the plan are recognised by the
 * same rules as in "Tell your coach", and anything that sounds dangerous is never left to it.
 * All of it is English, because the model is.
 */
import type { MuscleId } from '../contracts/body'
import { wayTo } from '../moves/ladders'
import { MOVES } from '../moves/list'
import { moveName, moveText } from '../moves/words'
import { dayStart } from '../person/log'
import { change, people, person, type Place } from '../person/person'
import { carryOut, listen, plain, type Wish } from '../person/tell'
import { type Today, todayNow } from '../person/use'
import { type DayFocus, own } from '../person/week'
import { personWords } from '../person/words'
import { meaningOf, muscleTitle } from '../screens/person/names'
import { MACHINES } from '../train/machines'
import { thing } from '../train/things'
import { machineName } from '../train/words'

const p = personWords('en')
const nameOf = (id: string): string => (MACHINES.some((m) => m.id === id) ? machineName(id, 'en') : moveName(id, 'en'))
const list = (xs: readonly string[]): string => new Intl.ListFormat('en', { type: 'conjunction' }).format(xs)
/** The person's own words, safe to put into a sentence for the model. */
const clean = (s: string): string => s.replace(/[^\p{L}\p{N} .'-]/gu, '').trim().slice(0, 30)
const who = (t: Today): string => clean(t.person.name) || 'the athlete'

const PLACE: Record<Place, string> = { gym: 'at the gym', home: 'at home', park: 'in the park' }
const DOING: Record<DayFocus, string> = {
  full: 'your whole body', upper: 'your upper body', lower: 'your legs and hips', push: 'pushing: chest, shoulders and triceps', pull: 'pulling: back and biceps',
  skill: 'your skill', core: 'your core', light: 'an easy session to loosen up', cardio_easy: 'easy cardio', cardio_hard: 'hard cardio',
}
const spoken = (id: string): string => nameOf(id).replace(/^./, (c) => c.toLowerCase()).replace(/^t-bar/, 'T-bar')

/** Today in two or three sentences, the way a coach would say it. */
export function todayLine(t: Today): string {
  const { focus, place, status } = t.week.today
  if (status === 'done') return 'You have already done today’s training. Rest well.'
  if (!focus || !place) return 'Today is a rest day.'
  const head = `Today it’s ${DOING[focus]}, ${t.lasts} minutes ${PLACE[place]}.`
  if (t.cardio) return `${head} ${p(`act_${t.cardio.activity}`)}: ${p(`st_${t.cardio.style}`).toLowerCase()}.`
  const steps = t.session?.steps.filter((s) => s.role !== 'warm') ?? []
  if (!steps.length) return head
  const first = steps[0]
  const more = [...new Set(steps.slice(1).map((s) => spoken(s.id)))]
  return `${head} We start with the ${spoken(first.id)}: ${first.sets} ${first.sets === 1 ? 'set' : 'sets'} of ${first.reps}${thing(first.id).unit === 'secs' ? ' seconds' : ''}.${more.length ? ` Then ${list(more.slice(0, 3))}${more.length > 3 ? ', and a little more' : ''}.` : ''}`
}

export function whyLine(t: Today): string {
  const w = t.week.today.why.find((x) => x.k !== 'done')
  if (!w || !t.week.today.focus) return ''
  return w.k === 'aim' ? p(`why_aim_${w.aim}`) : 'muscle' in w ? p(`why_${w.k}`, { muscle: muscleTitle(w.muscle, 'en') }) : p(`why_${w.k}` as 'why_aim_muscle')
}

function lastLine(t: Today): string {
  const last = t.log[0]
  if (!last) return 'You have not written down any training yet.'
  const ago = Math.round((dayStart(Date.now()) - dayStart(last.at)) / 86400000)
  const when = ago === 0 ? 'Today' : ago === 1 ? 'Yesterday' : `${ago} days ago`
  const what = last.items.length ? `: ${list([...new Set(last.items.map((x) => spoken(x.id)))].slice(0, 4))}` : last.kind === 'cardio' ? ' of cardio' : ''
  const week = t.week.days.reduce((n, d) => n + d.done.length, 0)
  return `${when} you trained ${Math.round(last.minutes)} minutes${what}. This week you have trained ${week === 1 ? 'once' : `${week} times`}.`
}

function goalLine(t: Today): string {
  const d = t.person
  if (!d.skill) return `Your aim: ${list(d.aims.map((a) => p(`aim_${a}`).toLowerCase()))}.`
  const whole = wayTo(d.skill, new Set())
  const left = wayTo(d.skill, new Set(d.passed))
  const name = spoken(d.skill)
  return left.length ? `You have done ${whole.length - left.length} steps on the way to the ${name}, and ${left.length} are left. The next one is the ${spoken(left[0])}. Nobody can say how many weeks it takes.` : `You have passed every step to the ${name}.`
}

export function instructions(t: Today): string {
  const d = t.person
  const n = who(t)
  return [
    `You are the coach in a gym app. You talk with ${n}. Answer in one or two short, warm sentences, in plain words. Respond with interleaved text and audio.`,
    `${n} trains for: ${list(d.aims.map((a) => p(`aim_${a}`).toLowerCase()))}.${d.sore.length ? ` Hurts at the moment: ${list(d.sore)}.` : ''}${d.care ? ` ${n} has a health condition: only gentle work.` : ''}`,
    `Facts in brackets come from the app: use them. For general questions about training, food and sleep, use what you know. Never invent numbers about ${n}. If ${n} has pain: stop that exercise, and see a doctor if it stays.`,
  ].join('\n')
}

const singular = (s: string): string => plain(s).replace(/\b(\w+[^s\W])s\b/g, '$1').replace(/\b(chin|pull|push|sit|muscle|step)up\b/g, '$1 up')
/** Every movement by its English name, the longest first: "bulgarian split squat" before "squat". */
const NAMES = MOVES.map((m) => ({ id: m.id, name: singular(moveName(m.id, 'en')) })).sort((a, b) => b.name.length - a.name.length)
export function movementIn(text: string): string | null {
  const s = ` ${singular(text).replace(/[^a-z0-9 ]/g, '')} `
  return NAMES.find((m) => s.includes(` ${m.name} `))?.id ?? null
}

export interface Known {
  /** The answer itself, to be said word for word: the small model mixes up numbers. */
  say: string
  /** Or something for the model to put into its own words. */
  note: string
  heat: Partial<Record<MuscleId, number>>
}
/** What the app knows about a question; both texts are "" when that is nothing. */
export function factFor(text: string): Known {
  const s = plain(text)
  const t = todayNow()
  const has = (r: RegExp): boolean => r.test(s)
  const id = movementIn(text)
  const heat: Partial<Record<MuscleId, number>> = {}
  let say = ''
  let note = ''
  if (has(/\byesterday\b|\blast (?:time|week|workout|training|session)|\bdid i\b|\bhave i (?:trained|done)/)) say = lastLine(t)
  else if (t.person.skill && (id === t.person.skill || has(/\b(?:my goal|skill)\b/)) && has(/how (?:far|long|soon|close|many)|when|goal|step|next|ready/)) say = goalLine(t)
  else if (has(/\bmy goal\b/)) say = goalLine(t)
  else if (id) {
    const m = moveText(id, 'en')
    note = `\n(Fact from the app: ${m.name}. ${m.setup} ${m.form} ${m.avoid})`
    thing(id).main.forEach((x, i) => { heat[x] = Math.max(0.4, 1 - i * 0.25) })
  } else if (has(/\bwhy\b/) && has(/today|\bnot\b|\blegs?\b|\bback\b|chest|\barms?\b|\bthis\b|cardio|\brest\b|(?:are|do) we|am i|should i|train/)) say = [whyLine(t), todayLine(t)].filter(Boolean).join(' ')
  else if (has(/\btoday\b|\b(?:my|the) (?:plan|session|workout|training)\b|what (?:are we|do we|should i|am i|s) (?:do|doing|train|training|next)/)) say = todayLine(t)
  return { say, note, heat }
}

/** Signs that need a person or an ambulance, not a coach. Returns what to say, word for word. */
export function urgent(text: string): string | null {
  const s = plain(text)
  const not = String.raw`(?:\b(?:not|no|never|without|don t have|isn t|doesn t)\s+(?:\w+\s+){0,2})`
  const is = (r: string): boolean => new RegExp(r, 'u').test(s) && !new RegExp(not + `(?:${r})`, 'u').test(s)
  const heart = is(String.raw`chest\s+(?:\w+\s+){0,3}(?:hurt|pain|tight|pressure|squeez|burn)`) || is(String.raw`(?:pain|pressure|tightness|squeezing)\s+(?:\w+\s+){0,2}(?:in|on)\s+(?:my |the )?(?:chest|left arm|jaw)`)
    || is(String.raw`heart\s+(?:\w+\s+){0,2}(?:skip|stumbl|irregular|hurt)`)
  if (heart || is(String.raw`(?:can t|cannot|can not|hard to|struggling to|trouble)\s+(?:breath|catch my breath)`) || is(String.raw`(?:passed out|passing out|faint(?:ed|ing)?\b|black(?:ed|ing) out|numb)`))
    return 'Stop right now and sit down. This can be serious. If it is strong, or not gone in a few minutes, call the emergency number. No more training today.'
  if (is(String.raw`(?:dizzy|dizziness|light ?headed|room is spinning|about to throw up)`))
    return 'Stop and sit or lie down. Drink a little water. If it does not pass soon, or comes with chest pain, get medical help. No more training today.'
  return null
}

const ASKS = /^(?:so |and |but |hey |hi |coach |ok(?:ay)? )*(?:what|why|how|when|which|who|where|should|do|does|did|is|are|am|was|will|would|may|has|have you|tell me)\b/
const WANTS = /\b(?:want|like to|let s|let us|can we|could we|can you|instead|rather|only|just|switch|change|make it|goal|learn|work on|train for|focus on|give me)\b/

/** The changes somebody asks for in passing. Questions change nothing, nor does merely naming something. */
export function wishes(text: string): Wish[] {
  const said = (text.match(/[^.!?]+[.!?]*/g) ?? []).filter((x) => {
    const s = plain(x).replace(/^[^\p{L}\p{N}]+/u, '')
    return !ASKS.test(s) && (!x.trim().endsWith('?') || WANTS.test(s))
  }).join(' ')
  const loose: ReadonlyArray<Wish['k']> = ['focus', 'aim', 'skill']
  return listen(said).filter((w) => !loose.includes(w.k) || WANTS.test(plain(said)))
}

export interface Done { wishes: Wish[]; undo: () => void }

/** Carries them out, and can take them back. */
export function doIt(ws: Wish[]): Done {
  const before = { person: people.get(), own: own.get() }
  carryOut(ws)
  return { wishes: ws, undo: () => { if (before.person) change(before.person); else people.set(null); own.set(before.own) } }
}

/** What was changed, said word for word: a confirmation has to be right. */
export function confirm(ws: readonly Wish[]): string {
  const t = todayNow()
  const did = ws.map((w) => meaningOf(w, p, 'en', 'kg' in w ? `${w.kg} kilos` : '')).filter((x) => !/^Today:|today$/.test(x))
  const sore = ws.some((w) => w.k === 'sore')
  return [
    'Okay.', ...did.map((x) => `${x.replace(/\.$/, '')}.`),
    sore ? 'If something hurts, stop. If it stays, see a doctor.' : '',
    ws.some((w) => !['fine', 'weight', 'days', 'skill', 'aim'].includes(w.k)) ? todayLine(t) : '',
  ].filter(Boolean).join(' ')
}

export const greeting = (): string => {
  const name = clean(person()?.name ?? '')
  return name ? `Hi ${name}. I’m listening.` : 'Hi. I’m listening.'
}

const MENTION: ReadonlyArray<[RegExp, readonly MuscleId[]]> = [
  [/\blegs?\b/, ['quads', 'hamstrings', 'calves', 'glutes']], [/\b(?:squat|lunge|quad|thigh)s?/, ['quads', 'glutes']], [/\b(?:hips?|glutes?|butt)\b/, ['glutes', 'hip_flexors']],
  [/\bhamstrings?/, ['hamstrings']], [/\b(?:calf|calves)/, ['calves']], [/\b(?:pull ?ups?|chin ?ups?|lats?|rows?)\b/, ['lats', 'mid_back', 'biceps']], [/\bback\b/, ['lats', 'mid_back', 'lower_back']],
  [/\b(?:push ?ups?|chest|bench press)\b/, ['chest', 'front_delts', 'triceps']], [/\bdips?\b/, ['chest', 'triceps']], [/\bshoulders?\b/, ['front_delts', 'side_delts', 'rear_delts']],
  [/\b(?:core|abs|planks?|belly|stomach)\b/, ['abs', 'obliques']], [/\bbiceps\b/, ['biceps']], [/\btriceps\b/, ['triceps']], [/\b(?:grip|forearms?)\b/, ['forearms']],
]
/** The muscles the coach is talking about, for the figure to show. The last sentence counts. */
export function talkedOf(text: string): Partial<Record<MuscleId, number>> {
  const last = plain((text.match(/[^.!?]+/g) ?? []).filter((x) => x.trim()).at(-1) ?? '')
  const out: Partial<Record<MuscleId, number>> = {}
  for (const [r, ms] of MENTION) if (r.test(last)) ms.forEach((m, i) => { out[m] = Math.max(out[m] ?? 0, 1 - i * 0.2) })
  return out
}
