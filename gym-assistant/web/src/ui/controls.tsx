/** Buttons, the segmented control, the stepper and the top bar of pushed screens. */
import { navigate } from '../app/router'
import { usePersonWords } from '../person/words'
import { motion } from 'motion/react'
import { type ButtonHTMLAttributes, type ReactNode, useId } from 'react'
import { back } from '../app/router'
import { useI18n } from '../i18n'
import { Icon } from './icons'
import { DUR, EASE, SPRING } from './motion'

type BtnProps = ButtonHTMLAttributes<HTMLButtonElement> & { children?: ReactNode }

/** The primary action: bone on graphite, 64 px. Presses in on tap. */
export function Pill({ className, children, small, ...rest }: BtnProps & { small?: boolean }) {
  return (
    <motion.button
      type="button"
      className={`pill ${small ? 'small' : ''} ${className ?? ''}`}
      whileTap={{ scale: 0.975 }}
      transition={{ duration: DUR.tap, ease: EASE.out }}
      {...(rest as object)}
    >
      {children}
    </motion.button>
  )
}

export function GhostButton({ className, children, ...rest }: BtnProps) {
  return (
    <motion.button type="button" className={`ghostbtn ${className ?? ''}`} whileTap={{ scale: 0.97 }} transition={{ duration: DUR.tap }} {...(rest as object)}>
      {children}
    </motion.button>
  )
}

export function RoundButton({ className, children, label, ...rest }: BtnProps & { label: string }) {
  return (
    <motion.button type="button" aria-label={label} className={`round ${className ?? ''}`} whileTap={{ scale: 0.92 }} transition={{ duration: DUR.tap }} {...(rest as object)}>
      {children}
    </motion.button>
  )
}

export interface SegOption<T extends string> { value: T; label: ReactNode }

/** Two or three choices; the knob slides to the chosen one. */
export function Segmented<T extends string>({ options, value, onChange, label, small, className }: {
  options: ReadonlyArray<SegOption<T>>
  value: T
  onChange: (v: T) => void
  label: string
  small?: boolean
  className?: string
}) {
  const id = useId()
  return (
    <div className={`seg ${small ? 'sm' : ''} ${className ?? ''}`} role="group" aria-label={label}>
      {options.map((o) => (
        <button key={o.value} type="button" aria-pressed={o.value === value} onClick={() => onChange(o.value)}>
          {o.value === value && <motion.i className="knob" layoutId={`seg-${id}`} transition={SPRING.ui} />}
          <span>{o.label}</span>
        </button>
      ))}
    </div>
  )
}

export function Stepper({ value, onChange, min = 0, max = 999, step = 1, format, labelLess, labelMore }: {
  value: number
  onChange: (v: number) => void
  min?: number
  max?: number
  step?: number
  format?: (v: number) => string
  labelLess: string
  labelMore: string
}) {
  const set = (v: number): void => onChange(Math.min(max, Math.max(min, Math.round(v * 100) / 100)))
  return (
    <div className="stepper">
      <button type="button" aria-label={labelLess} onClick={() => set(value - step)} disabled={value <= min}><Icon name="minus" /></button>
      <motion.b key={value} initial={{ opacity: 0.4, y: 4 }} animate={{ opacity: 1, y: 0 }} transition={SPRING.count}>
        {format ? format(value) : value}
      </motion.b>
      <button type="button" aria-label={labelMore} onClick={() => set(value + step)} disabled={value >= max}><Icon name="plus" /></button>
    </div>
  )
}

/** Back button, a two-line title, and an optional trailing slot. */
/** The one way to the coach, the same on every page. */
export function CoachButton({ className }: { className?: string }) {
  const p = usePersonWords()
  return <RoundButton className={`coach-btn ${className ?? ''}`} label={p('tell')} onClick={() => navigate('/ask')}><Icon name="coach" /></RoundButton>
}

export function TopBar({ title, sub, trailing, onBack, titleId, coach = true }: { coach?: boolean; title?: ReactNode; sub?: ReactNode; trailing?: ReactNode; onBack?: () => void; titleId?: string }) {
  const { t } = useI18n()
  return (
    <div className="bar">
      <RoundButton label={t('back')} onClick={onBack ?? (() => back())}>
        <Icon name="back" className="flip-rtl" />
      </RoundButton>
      <h2 id={titleId}>{title}{sub && <small>{sub}</small>}</h2>
      <div className="bar-end">{trailing}{coach && <CoachButton />}</div>
    </div>
  )
}
