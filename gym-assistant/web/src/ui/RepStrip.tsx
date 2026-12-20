/**
 * The rep strip: one bar per rep. Height is the score, the cap shape is the grade, a ring marks
 * the best rep; it reads in greyscale. In Arabic it runs right to left (rep 1 on the right),
 * which the document direction does by itself. Bars rise in rep order.
 */
import { motion } from 'motion/react'
import type { Grade } from '../contracts/bridge'
import { useI18n } from '../i18n'
import { GradeMark, gradeKey } from './grade'
import { DUR, EASE } from './motion'

export interface RepBar { number: number; score: number; grade: Grade; best?: boolean }

const heightOf = (score: number): number => Math.max(0.12, Math.min(1, (score - 58) / 38))

export function RepStrip({ reps, selected, onSelect, numbers = true, height = 74, reduced = false, delay = 0.25 }: {
  reps: readonly RepBar[]
  selected?: number
  onSelect?: (rep: number) => void
  numbers?: boolean
  height?: number
  reduced?: boolean
  delay?: number
}) {
  const { t } = useI18n()
  return (
    <div className="trace" style={{ height: height + (numbers ? 18 : 0) }} role={onSelect ? 'group' : 'img'}
      aria-label={onSelect ? undefined : reps.map((r) => t('rep_n_score', { n: r.number, s: r.score, grade: t(gradeKey(r.grade)) })).join('. ')}>
      {reps.map((r, i) => {
        const inner = (
          <>
            <span className="cap">
              {r.best ? <GradeMark grade="ring" size={12} /> : r.grade !== 'on_target' ? <GradeMark grade={r.grade} size={12} /> : null}
            </span>
            <span className="bar-col">
              <motion.span
                className="b"
                style={{ height: `${heightOf(r.score) * 100}%` }}
                initial={reduced ? { opacity: 0 } : { scaleY: 0 }}
                animate={reduced ? { opacity: 1 } : { scaleY: 1 }}
                transition={{ duration: DUR.sheet, ease: EASE.out, delay: delay + i * 0.06 }}
              />
            </span>
            {numbers && <span className="n">{r.number}</span>}
          </>
        )
        const common = { 'data-g': r.grade === 'on_target' ? 'on' : r.grade === 'borderline' ? 'near' : 'fix', 'data-best': r.best ? '' : undefined, 'data-sel': selected === r.number ? '' : undefined }
        return onSelect ? (
          <button key={r.number} type="button" className="rep" {...common} onClick={() => onSelect(r.number)}
            aria-label={t('rep_n_score', { n: r.number, s: r.score, grade: t(gradeKey(r.grade)) })} aria-pressed={selected === r.number}>
            {inner}
          </button>
        ) : (
          <span key={r.number} className="rep" {...common}>{inner}</span>
        )
      })}
    </div>
  )
}
