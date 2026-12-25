/** The two weight charts: what to expect, and what the scales said. Time runs left to right in every language. */
import { useMemo } from 'react'
import { type Forecast, trend, type Weight } from '../../../diet/programme'
import { useFuel } from '../parts'
import { useD } from './common'

const W = 316, H = 132, L = 30, T = 14, B = 22
const one = (n: number): string => (Math.round(n * 10) / 10).toString()

export function ForecastChart({ f, goal }: { f: Forecast; goal: number }) {
  const { t } = useFuel()
  const n = f.points.length - 1, far = Math.max(n, f.slow ?? n)
  const top = f.points[0].kg, low = goal
  const x = (w: number): number => L + (w / far) * (W - L - 8), y = (kg: number): number => T + ((top - kg) / Math.max(0.1, top - low)) * (H - T - B)
  const line = f.points.map((p, i) => `${i ? 'L' : 'M'}${x(p.week).toFixed(1)} ${y(p.kg).toFixed(1)}`).join('')
  // the same way, stretched to the slower time
  const slow = f.slow ? f.points.map((p, i) => `${i ? 'L' : 'M'}${x((p.week * f.slow!) / n).toFixed(1)} ${y(p.kg).toFixed(1)}`) : []
  const back = f.slow ? [...f.points].reverse().map((p) => `L${x((p.week * f.slow!) / n).toFixed(1)} ${y(p.kg).toFixed(1)}`).join('') : ''
  return (
    <svg className="dt-chart" viewBox={`0 0 ${W} ${H}`} role="img" aria-label={`${one(top)} – ${one(low)} ${t('kg')}`} direction="ltr">
      {slow.length > 0 && <path d={`${line}${back}Z`} className="c-band" />}
      {[top, low].map((kg) => <g key={kg}><path d={`M${L} ${y(kg)}H${W - 4}`} className="c-grid" /><text x={L - 6} y={y(kg) + 4} textAnchor="end">{one(kg)}</text></g>)}
      {f.points.map((p, i) => p.phase === 'break' && i > 0 ? <path key={i} d={`M${x(p.week - 1)} ${y(p.kg)}H${x(p.week)}`} className="c-rest" /> : null)}
      <path d={line} className="c-line" />
      <circle cx={x(n)} cy={y(low)} r={4.5} className="c-dot" />
      <text x={x(n)} y={H - 6} textAnchor="middle">{n}</text>
      {f.slow && f.slow - n > far * 0.08 ? <text x={x(f.slow)} y={H - 6} textAnchor="end">{f.slow}</text> : null}
    </svg>
  )
}

/** `per`: how many kg one step of the shown unit is. */
export function WeightChart({ ws: kilos, start, goal: goalKg, per = 1 }: { ws: readonly Weight[]; start: number; goal: number | null; per?: number }) {
  const { lang } = useFuel()
  const d = useD()
  const ws = useMemo(() => (per === 1 ? kilos : kilos.map((w) => ({ at: w.at, kg: w.kg / per }))), [kilos, per])
  const goal = goalKg === null ? null : goalKg / per
  const line = useMemo(() => trend(ws), [ws])
  const seen = ws.filter((w) => w.at >= start - 14 * 86_400_000)
  if (seen.length < 2) return null
  const from = seen[0].at, to = Math.max(seen[seen.length - 1].at, from + 14 * 86_400_000)
  const kgs = seen.map((w) => w.kg)
  const last = kgs[kgs.length - 1]
  // the goal is on the chart once it is near enough not to flatten everything else
  const near = goal !== null && last - goal < 1.2 * (Math.max(...kgs) - Math.min(...kgs) + 1)
  const hi = Math.max(...kgs) + 0.3, lo = Math.min(...kgs, near ? goal! : Infinity) - 0.3
  const x = (at: number): number => L + ((at - from) / (to - from)) * (W - L - 8), y = (kg: number): number => T + ((hi - kg) / (hi - lo)) * (H - T - B)
  const date = new Intl.DateTimeFormat(lang === 'ar' ? 'ar-TN-u-nu-latn' : lang, { day: 'numeric', month: 'short' })
  const path = line.filter((w) => w.at >= from).map((w, i) => `${i ? 'L' : 'M'}${x(w.at).toFixed(1)} ${y(w.kg).toFixed(1)}`).join('')
  const each = Math.max(1, Math.ceil((hi - lo) / 3))
  const marks = Array.from({ length: 4 }, (_, i) => (Math.ceil(lo / each) + i) * each).filter((v) => v <= hi)
  return (
    <svg className="dt-chart" viewBox={`0 0 ${W} ${H}`} role="img" aria-label={d('chart', { a: one(kgs[0]), b: one(last) })} direction="ltr">
      {marks.map((kg) => <g key={kg}><path d={`M${L} ${y(kg)}H${W - 4}`} className="c-grid" /><text x={L - 6} y={y(kg) + 4} textAnchor="end">{kg}</text></g>)}
      {near && <path d={`M${L} ${y(goal!)}H${W - 4}`} className="c-goal" />}
      {seen.map((w) => <circle key={w.at} cx={x(w.at)} cy={y(w.kg)} r={2} className="c-day" />)}
      <path d={path} className="c-line" />
      <text x={L} y={H - 6}>{date.format(from)}</text><text x={W - 4} y={H - 6} textAnchor="end">{date.format(to)}</text>
    </svg>
  )
}
