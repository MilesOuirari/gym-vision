/**
 * What the spotter saw, in the set report: how many were left, the speed falling towards the
 * limit, the person's own answer, and the weight for the next set.
 */
import { motion } from 'motion/react'
import { useState } from 'react'
import { useReducedMotion, useSettings } from '../app/settings'
import type { SetRecord } from '../contracts/bridge'
import type { Lang } from '../contracts/catalogue'
import { useI18n } from '../i18n'
import { navigate } from '../app/router'
import { MORE } from '../train/finding'
import { loadText, wordsIn } from '../train/words'
import type { WordKey } from '../train/words/en'
import { EASE } from '../ui/motion'
import { answerFor, learn, lost, nextLoad, seenOf, useSpots } from './spot'
import { spotWords, type SpotW } from './words'
import '../styles/spot.css'

const PLENTY = 7
const fixed = (n: number, digits: number, lang: Lang): string => {
  const s = n.toFixed(digits)
  return lang === 'de' || lang === 'fr' ? s.replace('.', ',') : s
}

export function SpotReport({ r }: { r: SetRecord }) {
  const { lang, t } = useI18n()
  const { units } = useSettings()
  const memory = useSpots()
  const w = spotWords(lang)
  const s = r.spot!
  const seen = seenOf(r, memory)
  const more = seen?.more ?? null
  const guess = s.failed ? 0 : s.left[1] ?? null
  const left = more !== null ? Math.round(more) : guess
  const next = nextLoad(r, more, seen?.before ?? null)
  const slower = Math.round(lost(s) * 100)
  const train = wordsIn(lang)
  const head = s.failed ? w('failed') : left === null ? w('left_unknown') : left >= PLENTY ? w('left_plenty') : left === 0 ? w('left_none') : left === 1 ? w('left_one') : w('left_n', { n: left })

  return (
    <section className="pad spot" aria-labelledby="spot-title">
      <h2 id="spot-title" className="section-label">{w('title')}</h2>
      <p className="spot-head disp">{head}</p>
      <p className="t2 spot-sub">{slower >= 5 ? w('slower', { p: slower }) : w('steady')}</p>
      <SpeedCurve r={r} left={left} w={w} lang={lang} />

      {!s.failed && (
        <div className="spot-ask">
          <h3>{w('more_q')}</h3>
          <div className="spot-more" role="group" aria-label={w('more_q')}>
            {MORE.map((n, i) => (
              <button key={n} type="button" className={i && i < 5 ? 'num ltr' : ''} aria-pressed={more === n} data-guess={more === null && guess !== null && answerFor(guess) === n ? '' : undefined}
                onClick={() => learn(r, n)}>{train(`more_${i}` as WordKey)}</button>
            ))}
          </div>
          <p className="t3">{w(more === null ? 'more_why' : 'thanks')}</p>
        </div>
      )}

      {next && (
        <div className="spot-next">
          <h3>{w('next')}</h3>
          <motion.b key={next.load} className={lang === 'ar' ? 'num' : 'num ltr'} initial={{ opacity: 0.4, y: 4 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.25, ease: EASE.out }}>
            {w('times', { load: `${loadText(next.load, units, lang)}\u00a0${t(units === 'kg' ? 'kg' : 'lb')}`, reps: next.reps })}
          </motion.b>
          <p className="t2">{w(`why_${next.why}`, { keep: s.reserve })}</p>
        </div>
      )}
      {!s.scaled && <button type="button" className="link" onClick={() => navigate('/profile')}>{w('height')}</button>}
      {s.load > 0 && <p className="t3 spot-safe">{w('safety')}</p>}
    </section>
  )
}

const W = 350, H = 168, TOP = 30, BOTTOM = 140, SIDE = 14

/** One dot per repetition; hollow ones are those that were still possible, down to the limit. */
function SpeedCurve({ r, left, w, lang }: { r: SetRecord; left: number | null; w: SpotW; lang: Lang }) {
  const reduced = useReducedMotion()
  const { rtl } = useI18n()
  const [shown, setShown] = useState<number | null>(null)
  const s = r.spot!
  const read = s.speeds.filter((v): v is number => v !== null)
  if (read.length < 2) return null
  const best = Math.max(...read)
  const n = s.speeds.length
  const ghosts = left === null || left >= PLENTY || s.failed ? 0 : left
  const all = n + ghosts
  const x = (i: number): number => { const at = SIDE + ((W - 2 * SIDE) * (i + 0.5)) / Math.max(all, 6); return rtl ? W - at : at }
  // Not from zero: what counts is how close the dots come to the limit.
  const floor = Math.min(s.limit, ...read) * 0.82
  const y = (v: number): number => BOTTOM - ((BOTTOM - TOP) * (v - floor)) / (best - floor)
  const say = (v: number): string => (s.scaled ? `${fixed(v, 2, lang)}\u00a0${lang === 'ar' ? 'م/ث' : 'm/s'}` : `${Math.round((v / best) * 100)}\u00a0%`)
  const dots = s.speeds.map((v, i) => ({ v, i })).filter((d): d is { v: number; i: number } => d.v !== null)
  const last = dots.at(-1)!
  const limit = Math.min(s.limit, last.v)
  const ghost = Array.from({ length: ghosts }, (_, k) => ({ i: n + k, v: last.v + ((limit - last.v) * (k + 1)) / ghosts }))
  const path = (list: ReadonlyArray<{ v: number; i: number }>): string => list.map((d, k) => `${k ? 'L' : 'M'}${x(d.i).toFixed(1)} ${y(d.v).toFixed(1)}`).join(' ')
  const labelled = shown !== null && s.speeds[shown] != null ? [{ i: shown, v: s.speeds[shown]! }] : dots.length > 3 ? [dots[0]!, last] : [last]
  /** Above every dot the label would touch. */
  const above = (i: number): number => Math.min(...dots.filter((d) => Math.abs(x(d.i) - x(i)) < 42).map((d) => y(d.v))) - 13
  const half = (W - 2 * SIDE) / Math.max(all, 6)
  return (
    <svg className="spot-curve" viewBox={`0 0 ${W} ${H}`} role="group" direction="ltr"
      aria-label={w('chart', { list: s.speeds.map((v) => (v === null ? w('unread') : say(v))).join(', '), limit: say(s.limit) })}>
      <line className="lim" x1={SIDE} x2={W - SIDE} y1={y(s.limit)} y2={y(s.limit)} />
      <text className="lim-t" x={rtl ? W - SIDE : SIDE} y={y(s.limit) + 17} textAnchor="start">{w(s.own ? 'limit' : 'limit_general')} · {say(s.limit)}</text>
      {ghosts > 0 && <path className="gh" d={path([last, ...ghost])} />}
      <motion.path className="sp" d={path(dots)} initial={reduced ? false : { pathLength: 0 }} animate={{ pathLength: 1 }} transition={{ duration: 0.9, ease: EASE.out, delay: 0.3 }} />
      {ghost.map((d) => <circle key={d.i} className="gd" cx={x(d.i)} cy={y(d.v)} r={5} />)}
      {dots.map((d, k) => (
        <motion.circle key={d.i} className="dt" cx={x(d.i)} cy={y(d.v)} r={5} initial={reduced ? false : { opacity: 0 }} animate={{ opacity: 1 }} transition={{ delay: 0.3 + (0.8 * k) / dots.length, duration: 0.2 }} />
      ))}
      {labelled.map((d) => <text key={d.i} className="val" x={Math.min(W - 30, Math.max(30, x(d.i)))} y={above(d.i)} textAnchor="middle">{say(d.v)}</text>)}
      {[0, n - 1].map((i) => <text key={i} className="ax" x={x(i)} y={H - 4} textAnchor="middle">{i + 1}</text>)}
      {dots.map((d) => (
        <rect key={d.i} className="hit" x={x(d.i) - half / 2} y={0} width={half} height={H} role="button" tabIndex={0} aria-label={w('rep', { n: d.i + 1, v: say(d.v) })}
          onClick={() => setShown(shown === d.i ? null : d.i)} onKeyDown={(e) => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); setShown(shown === d.i ? null : d.i) } }} />
      ))}
    </svg>
  )
}
