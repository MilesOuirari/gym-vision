import { animate, AnimatePresence, motion, useReducedMotion } from 'motion/react'
import { createContext, useCallback, useContext, useEffect, useId, useRef, useState } from 'react'
import type { ReactNode } from 'react'
import { pushOverlay } from '../../app/router'
import type { Lang, T } from './strings'
import { warningText } from './warnings'

export interface Ctx {
  t: T
  lang: Lang
  rtl: boolean
  reduce: boolean
}
export const FuelCtx = createContext<Ctx | null>(null)
export function useFuel(): Ctx {
  const c = useContext(FuelCtx)
  if (!c) throw new Error('FuelCtx missing')
  return c
}
export function useMotionOk(): boolean {
  return !useReducedMotion()
}

export const EASE = [0.22, 1, 0.36, 1] as const
export const SPRING = { type: 'spring', stiffness: 320, damping: 30, mass: 1 } as const

// ---- icons: 1.75 px line drawings --------------------------------------------------------
type IconName = 'swap' | 'camera' | 'plus' | 'minus' | 'x' | 'chevron' | 'back' | 'check' | 'search' | 'warn' | 'diamond' | 'user' | 'calendar' | 'list' | 'spark' | 'log'
const PATHS: Record<IconName, ReactNode> = {
  swap: (
    <>
      <path d="M4 8h14M14 4l4 4-4 4" />
      <path d="M20 16H6M10 12l-4 4 4 4" />
    </>
  ),
  camera: (
    <>
      <path d="M4 8.5A1.5 1.5 0 0 1 5.5 7H8l1.2-2h5.6L16 7h2.5A1.5 1.5 0 0 1 20 8.5v9A1.5 1.5 0 0 1 18.5 19h-13A1.5 1.5 0 0 1 4 17.5z" />
      <circle cx="12" cy="13" r="3.6" />
    </>
  ),
  plus: <path d="M12 5v14M5 12h14" />,
  minus: <path d="M5 12h14" />,
  x: <path d="M6 6l12 12M18 6L6 18" />,
  chevron: <path d="M9 5l7 7-7 7" />,
  back: <path d="M15 5l-7 7 7 7" />,
  check: <path d="M5 12.5l4.5 4.5L19 7.5" />,
  search: (
    <>
      <circle cx="11" cy="11" r="6.5" />
      <path d="M16 16l4 4" />
    </>
  ),
  warn: <path d="M12 4.5L21 19H3z" />,
  diamond: <path d="M12 3.5l8 8.5-8 8.5L4 12z" />,
  user: (
    <>
      <circle cx="12" cy="8.5" r="3.6" />
      <path d="M5 20c.8-3.6 3.6-5.4 7-5.4s6.2 1.8 7 5.4" />
    </>
  ),
  calendar: (
    <>
      <rect x="4" y="5.5" width="16" height="14" rx="2.5" />
      <path d="M4 10h16M8.5 3.5v4M15.5 3.5v4" />
    </>
  ),
  list: <path d="M9 7h11M9 12h11M9 17h11M4.5 7h.01M4.5 12h.01M4.5 17h.01" />,
  spark: <path d="M12 4v4M12 16v4M4 12h4M16 12h4M7 7l2.5 2.5M14.5 14.5L17 17M17 7l-2.5 2.5M9.5 14.5L7 17" />,
  log: (
    <>
      <path d="M6 4.5h12v15H6z" />
      <path d="M9 9h6M9 13h6" />
    </>
  ),
}
export function Icon({ name, size = 20, className }: { name: IconName; size?: number; className?: string }) {
  return (
    <svg className={className} width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={1.75} strokeLinecap="round" strokeLinejoin="round" aria-hidden="true" focusable="false">
      {PATHS[name]}
    </svg>
  )
}

// ---- numbers that count up ----------------------------------------------------------------
export function CountUp({ value, format, duration = 0.9 }: { value: number; format?: (n: number) => string; duration?: number }) {
  const { reduce } = useFuel()
  const [shown, setShown] = useState(reduce ? value : 0)
  const from = useRef(reduce ? value : 0)
  useEffect(() => {
    if (reduce) {
      setShown(value)
      from.current = value
      return
    }
    const c = animate(from.current, value, {
      duration,
      ease: EASE,
      onUpdate: (v) => {
        from.current = v
        setShown(v)
      },
    })
    return () => c.stop()
  }, [value, reduce, duration])
  return <>{format ? format(shown) : Math.round(shown)}</>
}

/** A bone bar that grows from the left. Gauges never mirror. */
export function Bar({ value, delay = 0, height = 8 }: { value: number; delay?: number; height?: number }) {
  const { reduce } = useFuel()
  return (
    <span className="fx-track" style={{ height }} aria-hidden="true">
      <motion.i initial={reduce ? false : { scaleX: 0 }} animate={{ scaleX: value }} transition={reduce ? { duration: 0 } : { duration: 0.9, ease: EASE, delay }} />
    </span>
  )
}

// ---- warnings: a shape and a word, never colour alone -------------------------------------
export function Warnings({ items, title }: { items: string[]; title: string }) {
  const { lang } = useFuel()
  if (items.length === 0) return null
  return (
    <section className="fx-warns" aria-label={title}>
      <h3 className="fx-h">{title}</h3>
      <ul>
        {items.map((w, i) => (
          <li key={i}>
            <Icon name="warn" size={18} className="fx-tri" />
            <span>{warningText(w, lang)}</span>
          </li>
        ))}
      </ul>
    </section>
  )
}

// ---- controls ------------------------------------------------------------------------------
export function Segmented<V extends string | number>({
  label,
  value,
  options,
  onChange,
  cols,
}: {
  label: string
  value: V
  options: { value: V; label: string; hint?: string }[]
  onChange: (v: V) => void
  cols?: number
}) {
  const id = useId()
  return (
    <div role="radiogroup" aria-labelledby={id} className="fx-field">
      <div id={id} className="fx-label">
        {label}
      </div>
      <div className="fx-seg" style={cols ? { gridTemplateColumns: `repeat(${cols}, 1fr)` } : undefined}>
        {options.map((o) => (
          <button key={String(o.value)} type="button" role="radio" aria-checked={o.value === value} className="fx-opt" onClick={() => onChange(o.value)}>
            <span>{o.label}</span>
            {o.hint ? <small>{o.hint}</small> : null}
          </button>
        ))}
      </div>
    </div>
  )
}

/** Stacked choices with a description, for activity and goal. */
export function Choice<V extends string>({ label, value, options, onChange }: { label: string; value: V; options: { value: V; label: string; hint: string }[]; onChange: (v: V) => void }) {
  const id = useId()
  return (
    <div role="radiogroup" aria-labelledby={id} className="fx-field">
      <div id={id} className="fx-label">
        {label}
      </div>
      <div className="fx-choice">
        {options.map((o) => (
          <button key={o.value} type="button" role="radio" aria-checked={o.value === value} className="fx-row-opt" onClick={() => onChange(o.value)}>
            <span className="fx-dot" aria-hidden="true">
              {o.value === value ? <Icon name="check" size={14} /> : null}
            </span>
            <span className="fx-row-text">
              <b>{o.label}</b>
              <small>{o.hint}</small>
            </span>
          </button>
        ))}
      </div>
    </div>
  )
}

export function Chips({ label, note, options, value, onToggle }: { label: string; note?: string; options: { value: string; label: string }[]; value: string[]; onToggle: (v: string) => void }) {
  return (
    <div className="fx-field" role="group" aria-label={label}>
      <div className="fx-label">{label}</div>
      {note ? <p className="fx-note">{note}</p> : null}
      <div className="fx-chips">
        {options.map((o) => {
          const on = value.includes(o.value)
          return (
            <button key={o.value} type="button" aria-pressed={on} className="fx-chip" onClick={() => onToggle(o.value)}>
              {on ? <Icon name="check" size={14} /> : null}
              {o.label}
            </button>
          )
        })}
      </div>
    </div>
  )
}

/**
 * Big number with minus and plus (press and hold repeats), a typed value and a slider.
 * `draft` is the text in the box; an empty or invalid box is passed on so the engine can say why.
 */
export function Stepper({
  label,
  unit,
  draft,
  onDraft,
  min,
  max,
  step,
  error,
  note,
  decimals = 0,
}: {
  label: string
  unit: string
  draft: string
  onDraft: (s: string) => void
  min: number
  max: number
  step: number
  error?: string
  note?: string
  decimals?: number
}) {
  const id = useId()
  const num = Number(draft.replace(',', '.'))
  const valid = draft.trim() !== '' && Number.isFinite(num)
  const cur = useRef(num)
  cur.current = valid ? num : min
  const timer = useRef<number | undefined>(undefined)
  const bump = useCallback(
    (dir: 1 | -1) => {
      const next = Math.min(max, Math.max(min, Math.round((cur.current + dir * step) / step) * step))
      cur.current = next
      onDraft(next.toFixed(decimals))
    },
    [max, min, step, decimals, onDraft],
  )
  const stop = () => window.clearTimeout(timer.current)
  const hold = (dir: 1 | -1) => {
    bump(dir)
    let wait = 380
    const tick = () => {
      bump(dir)
      wait = Math.max(60, wait * 0.8)
      timer.current = window.setTimeout(tick, wait)
    }
    timer.current = window.setTimeout(tick, wait)
  }
  useEffect(() => stop, [])
  const pct = valid ? Math.min(100, Math.max(0, ((num - min) / (max - min)) * 100)) : 0
  return (
    <div className={`fx-field fx-stepper${error ? ' is-bad' : ''}`}>
      <label className="fx-label" htmlFor={id}>
        {label}
      </label>
      <div className="fx-step-row">
        <button type="button" className="fx-round" aria-label={`${label} −`} onPointerDown={(e) => { e.preventDefault(); hold(-1) }} onPointerUp={stop} onPointerLeave={stop} onPointerCancel={stop} onKeyDown={(e) => { if (e.key === 'Enter' || e.key === ' ') bump(-1) }}>
          <Icon name="minus" size={22} />
        </button>
        <div className="fx-num-box">
          <input id={id} inputMode="decimal" autoComplete="off" value={draft} aria-invalid={!!error} aria-describedby={error ? `${id}-e` : undefined} onChange={(e) => onDraft(e.target.value.replace(/[^0-9.,]/g, ''))} />
          <span className="fx-unit">{unit}</span>
        </div>
        <button type="button" className="fx-round" aria-label={`${label} +`} onPointerDown={(e) => { e.preventDefault(); hold(1) }} onPointerUp={stop} onPointerLeave={stop} onPointerCancel={stop} onKeyDown={(e) => { if (e.key === 'Enter' || e.key === ' ') bump(1) }}>
          <Icon name="plus" size={22} />
        </button>
      </div>
      <input className="fx-range" type="range" min={min} max={max} step={step} value={valid ? Math.min(max, Math.max(min, num)) : min} style={{ ['--p' as string]: `${pct}%` }} aria-label={label} onChange={(e) => onDraft(Number(e.target.value).toFixed(decimals))} />
      {error ? (
        <p id={`${id}-e`} className="fx-err" role="alert">
          <Icon name="diamond" size={16} className="fx-dia" /> {error}
        </p>
      ) : note ? (
        <p className="fx-note">{note}</p>
      ) : null}
    </div>
  )
}

// ---- sheet ---------------------------------------------------------------------------------
export function Sheet({ open, onClose, title, children }: { open: boolean; onClose: () => void; title: string; children: ReactNode }) {
  const { reduce, t } = useFuel()
  const shut = useRef(onClose)
  shut.current = onClose
  useEffect(() => (open ? pushOverlay(() => shut.current()) : undefined), [open])
  return (
    <AnimatePresence>
      {open ? (
        <div className="fx-sheet-wrap" key="sheet">
          <motion.div className="fx-scrim" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} transition={{ duration: reduce ? 0 : 0.24 }} onClick={onClose} />
          <motion.div
            className="fx-sheet"
            role="dialog"
            aria-modal="true"
            aria-label={title}
            initial={reduce ? { opacity: 0 } : { y: '100%' }}
            animate={reduce ? { opacity: 1 } : { y: 0 }}
            exit={reduce ? { opacity: 0 } : { y: '100%' }}
            transition={reduce ? { duration: 0 } : SPRING}
            drag={reduce ? false : 'y'}
            dragConstraints={{ top: 0, bottom: 0 }}
            dragElastic={{ top: 0, bottom: 0.6 }}
            onDragEnd={(_, i) => {
              if (i.offset.y > 110 || i.velocity.y > 600) onClose()
            }}
          >
            <div className="fx-grab" aria-hidden="true" />
            <header className="fx-sheet-h">
              <h2>{title}</h2>
              <button type="button" className="fx-icon-btn" onClick={onClose} aria-label={t('close')}>
                <Icon name="x" />
              </button>
            </header>
            <div className="fx-sheet-body">{children}</div>
          </motion.div>
        </div>
      ) : null}
    </AnimatePresence>
  )
}

/** A full-height layer that slides in from the end side. */
export function Page({ children, label }: { children: ReactNode; label: string }) {
  const { reduce, rtl } = useFuel()
  const x = rtl ? '-100%' : '100%'
  return (
    <motion.section
      className="fx-page"
      aria-label={label}
      initial={reduce ? { opacity: 0 } : { x }}
      animate={reduce ? { opacity: 1 } : { x: 0 }}
      exit={reduce ? { opacity: 0 } : { x }}
      transition={reduce ? { duration: 0 } : SPRING}
    >
      {children}
    </motion.section>
  )
}

export function PageHeader({ title, sub, onBack, right }: { title: string; sub?: string; onBack: () => void; right?: ReactNode }) {
  const { t, rtl } = useFuel()
  return (
    <header className="fx-ph">
      <button type="button" className="fx-icon-btn" onClick={onBack} aria-label={t('back')}>
        <span style={rtl ? { transform: 'scaleX(-1)', display: 'inline-flex' } : { display: 'inline-flex' }}>
          <Icon name="back" />
        </span>
      </button>
      <div className="fx-ph-t">
        <h2>{title}</h2>
        {sub ? <p>{sub}</p> : null}
      </div>
      {right}
    </header>
  )
}
