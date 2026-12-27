/** The test sets as steps: how heavy each was, how much was left after it, and where the weight lies. */
import { motion } from 'motion/react'
import { useReducedMotion } from '../app/settings'
import type { Finding } from './engine'
import { MORE } from './finding'
import { EASE } from '../ui/motion'
import type { W } from './words'
import type { WordKey } from './words/en'

const HIGH = 62

/** The answer in the words of the buttons. */
const answer = (more: number): WordKey => `more_${MORE.reduce<number>((best, m, i) => (Math.abs(m - more) < Math.abs(MORE[best]! - more) ? i : best), 0)}` as WordKey

export function FindChart({ find, next, format, left, found }: { find: Finding; next: number; format: (kg: number) => string; left: W; found?: boolean }) {
  const reduced = useReducedMotion()
  const steps = [...find.tries.filter((t) => t.more !== null).map((t) => ({ load: t.load, note: left('left_n', { n: left(answer(t.more!)) }), now: false })), { load: next, note: found ? '' : left('test_next'), now: true }]
  const top = Math.max(...steps.map((s) => s.load))
  return (
    <ol className={`find-steps ${found ? 'found' : ''}`}>
      {steps.map((s, i) => (
        <li key={i} className={s.now ? 'now' : ''}>
          <b className="num ltr">{format(s.load)}</b>
          <motion.i style={{ height: Math.max(8, (s.load / top) * HIGH) }} initial={s.now && !reduced ? { scaleY: 0 } : false} animate={{ scaleY: 1 }} transition={{ duration: 0.45, ease: EASE.out }} />
          <small>{s.note}</small>
        </li>
      ))}
    </ol>
  )
}
