/** The coach's small language: what a sentence can mean (tools/coach/SPEC.md), as values. */
import type { BodyPart } from './machines'

export type Ask = 'muscles' | 'setup' | 'form' | 'left' | 'why' | 'weight'
export type Asked = 'none' | 'effort' | 'weight' | 'reps' | 'swap' | 'more'
export type Phase = 'ready' | 'set' | 'rest'

export type Action =
  | { do: 'easier' | 'harder' | 'good' | 'slower' | 'faster' | 'pause' | 'resume' | 'restMore' | 'restSkip' | 'skip' | 'unwell' | 'tired' | 'stop' | 'repeat' | 'yes' | 'no' | 'none' }
  | { do: 'weight' | 'weightBy' | 'reps' | 'sets' | 'rest' | 'time'; n: number }
  | { do: 'swap'; why: 'taken' | 'other' }
  | { do: 'pain'; part: BodyPart }
  | { do: 'ask'; about: Ask }

const PARTS = ['knee', 'back', 'shoulder', 'elbow', 'wrist', 'neck', 'hip', 'ankle', 'other']
const ASKS = ['muscles', 'setup', 'form', 'left', 'why', 'weight']
const PLAIN = ['easier', 'harder', 'good', 'slower', 'faster', 'pause', 'resume', 'skip', 'unwell', 'tired', 'stop', 'repeat', 'yes', 'no', 'none']

function one(text: string): Action | null {
  const [word, arg, more] = text.trim().split(' ')
  if (more !== undefined) return null
  if (arg === undefined) return PLAIN.includes(word) ? ({ do: word } as Action) : null
  if (word === 'swap') return arg === 'taken' || arg === 'other' ? { do: 'swap', why: arg } : null
  if (word === 'pain') return PARTS.includes(arg) ? { do: 'pain', part: arg as BodyPart } : null
  if (word === 'ask') return ASKS.includes(arg) ? { do: 'ask', about: arg as Ask } : null
  if (word === 'rest' && arg === 'more') return { do: 'restMore' }
  if (word === 'rest' && arg === 'skip') return { do: 'restSkip' }
  if (!/^[+-]?\d{1,3}(\.\d{1,2})?$/.test(arg)) return null
  const n = Number(arg)
  if (word === 'weight') return { do: /^[+-]/.test(arg) ? 'weightBy' : 'weight', n }
  if (/^[+-]/.test(arg) || !Number.isInteger(n)) return null
  return word === 'reps' || word === 'sets' || word === 'rest' || word === 'time' ? { do: word, n } : null
}

/** Reads the model's answer. Null if any part of it is not in the language: then it is not used. */
export function readActions(text: string): Action[] | null {
  const parts = text.trim().split('; ').map(one)
  return parts.length >= 1 && parts.length <= 3 && parts.every((p) => p !== null) ? (parts as Action[]) : null
}

export function writeAction(a: Action): string {
  switch (a.do) {
    case 'weightBy': return `weight ${a.n < 0 ? '-' : '+'}${Math.abs(a.n)}`
    case 'weight': case 'reps': case 'sets': case 'rest': case 'time': return `${a.do} ${a.n}`
    case 'swap': return `swap ${a.why}`
    case 'pain': return `pain ${a.part}`
    case 'ask': return `ask ${a.about}`
    case 'restMore': return 'rest more'
    case 'restSkip': return 'rest skip'
    default: return a.do
  }
}
