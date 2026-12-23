/** Pieces shared by the coach, the profile, calisthenics, home training and cardio. */
import { motion } from 'motion/react'
import { type ReactNode, useEffect, useState } from 'react'
import type { MuscleId } from '../../contracts/body'
import { useReducedMotion } from '../../app/settings'
import { muscleName, useI18n } from '../../i18n'
import { MachinePlayer } from '../../machines/MachinePlayer'
import { hasMove } from '../../moves/list'
import type { Need } from '../../moves/types'
import { moveName } from '../../moves/words'
import { pictureOf, useDemo } from '../../moves/useDemo'
import type { Place } from '../../person/person'
import type { DayFocus } from '../../person/week'
import { type P, usePersonWords } from '../../person/words'
import { DUR, EASE } from '../../ui/motion'

export const capital = (s: string): string => s.charAt(0).toUpperCase() + s.slice(1)
export const muscleTitle = (m: MuscleId, lang: Parameters<typeof muscleName>[1]): string => capital(muscleName(m, lang))
export const focusName = (p: P, f: DayFocus | null): string => p(f ? `focus_${f}` : 'focus_rest')
export const placeName = (p: P, x: Place): string => p(`place_${x}`)
export const gearName = (p: P, n: Need): string => p(`gear_${n}`)

/** One movement, played in 3D on the dark stage. */
export function MoveStage({ id, className, orbit = 'horizontal', speed = 1, mirror }: { id: string; className?: string; orbit?: 'free' | 'horizontal' | false; speed?: number; mirror?: boolean }) {
  const demo = useDemo(id)
  const reduced = useReducedMotion()
  const { lang } = useI18n()
  return (
    <div className={`move-stage ${className ?? ''} ${mirror ? 'mirror' : ''}`} role="img" aria-label={hasMove(id) ? moveName(id, lang) : undefined}>
      {demo && <motion.div key={demo.id} className="fill" initial={{ opacity: 0 }} animate={{ opacity: 1 }} transition={{ duration: DUR.sheet, ease: EASE.out }}>
        <MachinePlayer demo={demo} picture grounded speed={speed} orbit={orbit} reducedMotion={reduced} showPath={false} className="fill" />
      </motion.div>}
    </div>
  )
}

export function Picture({ id, size = 84, className }: { id: string; size?: number; className?: string }) {
  return <img className={`mpic ${className ?? ''}`} src={pictureOf(id)} alt="" width={size} height={size} decoding="async" loading="lazy" />
}

/** One of several, as words in a wrapping line of buttons. */
export function Pick<T extends string | number>({ label, options, value, onChange, hide, className }: { className?: string; label: string; options: ReadonlyArray<{ value: T; label: ReactNode }>; value: T | null; onChange: (v: T) => void; hide?: boolean }) {
  return (
    <div className={`pick ${className ?? ''}`}>
      <h3 className={hide ? 'sr-only' : ''}>{label}</h3>
      <div role="radiogroup" aria-label={label}>
        {options.map((o) => <button key={o.value} type="button" role="radio" aria-checked={o.value === value} onClick={() => onChange(o.value)}>{o.label}</button>)}
      </div>
    </div>
  )
}
/** Any number of several. */
export function Many<T extends string | number>({ label, options, value, onChange, max, hide }: { label: string; options: ReadonlyArray<{ value: T; label: ReactNode }>; value: readonly T[]; onChange: (v: T[]) => void; max?: number; hide?: boolean }) {
  const tap = (v: T): void => {
    if (value.includes(v)) onChange(value.filter((x) => x !== v))
    else onChange([...(max && value.length >= max ? value.slice(-(max - 1)) : value), v])
  }
  return (
    <div className="pick">
      <h3 className={hide ? 'sr-only' : ''}>{label}</h3>
      <div role="group" aria-label={label}>
        {options.map((o) => <button key={o.value} type="button" aria-pressed={value.includes(o.value)} onClick={() => tap(o.value)}>{o.label}{max && max > 1 && value.length > 1 && value.includes(o.value) ? <sup className="num">{value.indexOf(o.value) + 1}</sup> : null}</button>)}
      </div>
    </div>
  )
}

export function Switch({ label, sub, on, onChange }: { label: string; sub?: string; on: boolean; onChange: (on: boolean) => void }) {
  return (
    <button type="button" role="switch" aria-checked={on} className="switch-row" onClick={() => onChange(!on)}>
      <span><b>{label}</b>{sub && <small>{sub}</small>}</span>
      <i aria-hidden="true"><motion.u animate={{ x: on ? 22 : 0 }} transition={{ duration: DUR.std, ease: EASE.out }} /></i>
    </button>
  )
}

/** A number with its unit, changed by a slider that can also be stepped: big enough to use with sweaty hands. */
export function Dial({ label, value, min, max, step = 1, text, onChange }: { label: string; value: number; min: number; max: number; step?: number; text: ReactNode; onChange: (n: number) => void }) {
  const p = usePersonWords()
  const [raw, setRaw] = useState(value)
  useEffect(() => setRaw(value), [value])
  const set = (n: number): void => { const x = Math.min(max, Math.max(min, Math.round(n / step) * step)); setRaw(x); onChange(x) }
  return (
    <div className="dial">
      <div className="dial-top"><span>{label}</span><b className="num ltr">{text}</b></div>
      <div className="dial-row">
        <button type="button" aria-label={p('less')} onClick={() => set(value - step)}>−</button>
        <input type="range" aria-label={label} min={min} max={max} step={step} value={raw} style={{ '--at': `${((raw - min) / (max - min)) * 100}%` } as React.CSSProperties} onChange={(e) => set(Number(e.target.value))} />
        <button type="button" aria-label={p('more')} onClick={() => set(value + step)}>+</button>
      </div>
    </div>
  )
}

/** Goes from one number to the next instead of jumping. */
export function useCounted(to: number, ms = 700): number {
  const reduced = useReducedMotion()
  const [n, setN] = useState(reduced ? to : 0)
  useEffect(() => {
    if (reduced) { setN(to); return }
    let frame = 0
    let from: number | null = null
    let t0 = 0
    const run = (now: number): void => {
      if (from === null) { t0 = now; setN((x) => { from = x; return x }) }
      const k = Math.min(1, (now - t0) / ms)
      setN(Math.round((from ?? 0) + (to - (from ?? 0)) * (1 - (1 - k) ** 3)))
      if (k < 1) frame = requestAnimationFrame(run)
    }
    frame = requestAnimationFrame(run)
    return () => cancelAnimationFrame(frame)
  }, [to, ms, reduced])
  return n
}
