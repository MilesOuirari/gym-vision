/**
 * Grade marks. A grade never relies on hue: on target is a ring with a tick, borderline a
 * triangle, fix a diamond; the best rep gets a plain ring.
 */
import type { Grade } from '../contracts/bridge'
import type { MessageKey } from '../i18n'

export type Mark = Grade | 'ring'

export const gradeClass = (g: Grade | null | undefined): string =>
  g === 'fix' ? 'g-fix' : g === 'borderline' ? 'g-near' : g === 'on_target' ? 'g-on' : 't3'

export const gradeKey = (g: Grade): MessageKey =>
  g === 'fix' ? 'grade_fix' : g === 'borderline' ? 'grade_borderline' : 'grade_on_target'

export const gradeRank = (g: Grade | null | undefined): number => (g === 'fix' ? 2 : g === 'borderline' ? 1 : 0)
export const worst = (grades: ReadonlyArray<Grade | null | undefined>): Grade =>
  grades.reduce<Grade>((w, g) => (gradeRank(g) > gradeRank(w) ? (g as Grade) : w), 'on_target')

export function GradeMark({ grade, size = 16, className, title }: { grade: Mark; size?: number; className?: string; title?: string }) {
  const cls = `g ${grade === 'ring' ? 'g-on' : gradeClass(grade)} ${className ?? ''}`
  return (
    <svg viewBox="0 0 16 16" width={size} height={size} className={cls} role={title ? 'img' : undefined} aria-label={title} aria-hidden={title ? undefined : true}>
      {grade === 'on_target' && (
        <>
          <circle cx="8" cy="8" r="6.3" fill="none" stroke="currentColor" strokeWidth="1.8" />
          <path d="M5 8.3l2.1 2.1L11.1 6" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" />
        </>
      )}
      {grade === 'ring' && <circle cx="8" cy="8" r="5.6" fill="none" stroke="currentColor" strokeWidth="2.4" />}
      {grade === 'borderline' && <path d="M8 2l6.6 11.6H1.4z" fill="currentColor" />}
      {grade === 'fix' && <path d="M8 .8L15.2 8 8 15.2.8 8z" fill="currentColor" />}
    </svg>
  )
}
