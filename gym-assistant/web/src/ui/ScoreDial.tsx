/**
 * The form score dial: a 270° gauge that sweeps once, with the number counting up inside.
 * Gauges do not mirror in Arabic: it always fills clockwise.
 */
import { animate, motion, useMotionValue, useTransform } from 'motion/react'
import { useEffect } from 'react'
import { DUR, EASE } from './motion'

const R = 76
const C = 88
const START = 135 // degrees, clockwise from 3 o'clock
const SWEEP = 270

const pt = (deg: number, r: number): [number, number] => {
  const a = (deg * Math.PI) / 180
  return [C + Math.cos(a) * r, C + Math.sin(a) * r]
}

function arc(fromDeg: number, toDeg: number, r: number): string {
  const [x0, y0] = pt(fromDeg, r)
  const [x1, y1] = pt(toDeg, r)
  const large = toDeg - fromDeg > 180 ? 1 : 0
  return `M${x0.toFixed(2)} ${y0.toFixed(2)}A${r} ${r} 0 ${large} 1 ${x1.toFixed(2)} ${y1.toFixed(2)}`
}

export function ScoreDial({ score, label, size = 176, reduced = false, ariaLabel }: { score: number; label: string; size?: number; reduced?: boolean; ariaLabel: string }) {
  const frac = Math.max(0, Math.min(1, score / 100))
  const n = useMotionValue(reduced ? score : 0)
  const shown = useTransform(n, (v) => Math.round(v).toString())
  useEffect(() => {
    if (reduced) { n.set(score); return }
    const c = animate(n, score, { duration: DUR.heat, ease: EASE.out, delay: 0.15 })
    return () => c.stop()
  }, [score, reduced, n])
  const ticks = Array.from({ length: 11 }, (_, i) => START + (SWEEP * i) / 10)
  return (
    <div className="dial ltr" style={{ width: size, height: size }} role="img" aria-label={ariaLabel}>
      <svg viewBox="0 0 176 176" width={size} height={size} style={{ overflow: 'visible' }}>
        {ticks.map((d, i) => {
          const [x0, y0] = pt(d, R + 12)
          const [x1, y1] = pt(d, R + 19)
          return <line key={i} x1={x0} y1={y0} x2={x1} y2={y1} stroke="var(--c-line-strong)" strokeWidth={1.5} strokeLinecap="round" />
        })}
        <path d={arc(START, START + SWEEP, R)} fill="none" stroke="var(--c-stage-3)" strokeWidth={7} strokeLinecap="round" />
        <motion.path
          d={arc(START, START + SWEEP, R)}
          fill="none"
          stroke="var(--c-text-1)"
          strokeWidth={7}
          strokeLinecap="round"
          initial={{ pathLength: reduced ? frac : 0 }}
          animate={{ pathLength: frac }}
          transition={{ duration: reduced ? 0 : DUR.heat, ease: EASE.out, delay: 0.15 }}
        />
      </svg>
      <motion.div className="sc num">{shown}</motion.div>
      <div className="ol">{label}</div>
    </div>
  )
}
