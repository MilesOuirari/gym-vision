/**
 * From what a person said to what the workout does. The language model on the phone reads the
 * sentence; the key words watch for warning signs beside it and take over where it cannot run.
 */
import { type Action, type Asked, type Phase, readActions } from './actions'
import { PIN_KG } from './finding'
import { alarm, byRules, howManyMore, plain } from './rules'
import { KG_PER_LB, type LoadUnit } from './words'

export interface Heard { actions: Action[]; /** How sure the model was; 1 for the key words. */ sureness: number; by: 'model' | 'rules' }

/** The same line as in tools/coach/common.py: the model was trained on exactly this. "How many more" came later; its answers are numbers too. */
export const promptFor = (phase: Phase, asked: Asked, text: string): string => `${phase} ${asked === 'more' ? 'reps' : asked}: ${text.trim()}\n`

/** Below this the coach asks "Did you mean …?" instead of doing it. Chosen on 575 sentences
 *  held back in training: at 0.8, of what is done unasked 89 % is right (at 0.6: 85 %). */
export const SURE = 0.8

const IN_KILOS = /kilo|kg|كيلو|كجم|كغ/u

/** Numbers are meant in the person's unit; the engine counts in kilograms. */
function inKilos(actions: Action[], text: string, units: LoadUnit): Action[] {
  if (units === 'kg' || IN_KILOS.test(plain(text))) return actions
  return actions.map((a) => (a.do === 'weight' || a.do === 'weightBy' ? { ...a, n: Math.round(a.n * (units === 'pins' ? PIN_KG : KG_PER_LB) * 100) / 100 } : a))
}

/**
 * `answer` is what the model said, null when there is no model or it did not answer in time.
 * A warning sign in the words is kept even if the model missed it.
 */
export function understand(text: string, asked: Asked, units: LoadUnit, answer: { text: string; sureness: number } | null): Heard {
  const read = answer ? readActions(answer.text) : null
  const heard: Heard = read && answer
    ? { actions: read, sureness: answer.sureness, by: 'model' }
    : { actions: byRules(text, asked), sureness: 1, by: 'rules' }
  const sign = alarm(text)
  if (sign === 'unwell') {
    // The words of a warning in a sentence that the model surely reads as something else ("my friend felt dizzy"):
    // never ignored, but asked about. In every other case the workout stops at once.
    const otherwise = heard.by === 'model' && heard.sureness >= SURE && !heard.actions.some((a) => a.do === 'unwell')
    return { ...heard, actions: [{ do: 'unwell' }], sureness: otherwise ? 0 : 1 }
  }
  // "None", "three or so", "loads": the model never learnt this question, and the words for it are few.
  const left = asked === 'more' && !sign ? howManyMore(text) : null
  if (left !== null) return { actions: [{ do: 'reps', n: left }], sureness: 1, by: 'rules' }
  if (sign && !heard.actions.some((a) => a.do === 'pain' || a.do === 'unwell')) return { ...heard, actions: [{ do: 'pain', part: sign }, ...heard.actions.filter((a) => a.do !== 'none')], sureness: 1 }
  return { ...heard, actions: inKilos(heard.actions, text, units) }
}

/**
 * Whether to ask before doing it. Stopping for pain is never held up by a question. For a possible
 * "I feel unwell" the workout is held while the question stands.
 */
export const needsAsking = (h: Heard): boolean =>
  h.by === 'model' && h.sureness < SURE && !h.actions.some((a) => a.do === 'pain' || a.do === 'none' || a.do === 'ask' || a.do === 'pause')
