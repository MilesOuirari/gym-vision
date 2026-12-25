/**
 * Progress: the sets kept on this phone. One line per exercise with its scores over time, then
 * the recent sets. Simple and honest: an empty state until there is something to show.
 */
import { type Entry, useLog } from '../../person/log'
import { focusOfEntry } from '../../person/week'
import { usePersonWords } from '../../person/words'
import { thing } from '../../train/things'
import { machineName } from '../../train/words'
import { WeekStrip } from '../person/CoachToday'
import { focusName } from '../person/parts'
import { motion } from 'motion/react'
import { useMemo } from 'react'
import { exerciseByNative } from '../../app/exercises'
import { type StoredSet, useHistory } from '../../app/history'
import { repGrades } from '../../app/report'
import { navigate } from '../../app/router'
import { useReducedMotion, useSettings } from '../../app/settings'
import { useBodyWords } from '../../body/words'
import { trend } from '../../diet/programme'
import { useWeights } from '../../diet/store'
import { useI18n } from '../../i18n'
import { Pill, RoundButton } from '../../ui/controls'
import { GradeMark, worst } from '../../ui/grade'
import { Icon } from '../../ui/icons'
import { DUR, EASE, rowIn } from '../../ui/motion'

function Trend({ scores, reduced, label }: { scores: number[]; reduced: boolean; label: string }) {
  const w = 132
  const h = 40
  const lo = Math.min(50, ...scores)
  const pts = scores.map((s, i) => [scores.length === 1 ? w : (i / (scores.length - 1)) * w, h - 4 - ((s - lo) / (100 - lo)) * (h - 8)] as const)
  const d = pts.map(([x, y], i) => `${i ? 'L' : 'M'}${x.toFixed(1)} ${y.toFixed(1)}`).join('')
  const last = pts[pts.length - 1]
  return (
    <svg className="trend ltr" width={w + 6} height={h} viewBox={`-3 0 ${w + 6} ${h}`} role="img" aria-label={label}>
      <line x1={0} x2={w} y1={h - 4 - ((80 - lo) / (100 - lo)) * (h - 8)} y2={h - 4 - ((80 - lo) / (100 - lo)) * (h - 8)} stroke="var(--c-line)" strokeDasharray="2 4" />
      {scores.length > 1 && (
        <motion.path d={d} fill="none" stroke="var(--c-text-2)" strokeWidth={1.75} strokeLinejoin="round" strokeLinecap="round"
          initial={{ pathLength: reduced ? 1 : 0 }} animate={{ pathLength: 1 }} transition={{ duration: DUR.heat, ease: EASE.out, delay: 0.2 }} />
      )}
      <circle cx={last[0]} cy={last[1]} r={3.5} fill="var(--c-text-1)" />
    </svg>
  )
}

/** Everything trained with the coach: the week, and one line for each session. */
function Trained({ entries, fmt }: { entries: readonly Entry[]; fmt: Intl.DateTimeFormat }) {
  const p = usePersonWords()
  const { lang } = useI18n()
  return (
    <section className="trained">
      <WeekStrip onOpen={() => navigate('/week')} />
      <ul className="pad">
        {entries.slice(0, 12).map((e) => (
          <li key={e.at} className="row">
            <span className="pg-name"><b>{focusName(p, focusOfEntry(e))}</b><small>{fmt.format(e.at)}{e.items.length > 0 && <> · {e.items.filter((x) => thing(x.id).job !== 'warm').slice(0, 2).map((x) => machineName(x.id, lang)).join(', ')}</>}</small></span>
            <span className="val">{p('n_min', { n: Math.round(e.minutes) })}</span>
          </li>
        ))}
      </ul>
    </section>
  )
}

/** The way to the weight and the photos, with the last value. */
function BodyRow() {
  const b = useBodyWords()
  const { t, lang } = useI18n()
  const { units } = useSettings()
  const ws = trend(useWeights())
  const kg = ws.length ? ws[ws.length - 1].kg : null
  const value = kg === null ? '' : new Intl.NumberFormat(lang === 'ar' ? 'ar-TN-u-nu-latn' : lang, { maximumFractionDigits: 1, minimumFractionDigits: 1 }).format(units === 'kg' ? kg : kg / 0.45359237)
  return (
    <div className="pad pg-body">
      <button type="button" className="row" onClick={() => navigate('/body')}>
        <Icon name="body" /><span><b>{b('title')}</b><small>{b('row_sub')}</small></span>
        {kg === null ? <Icon name="fwd" className="flip-rtl chev" /> : <span className="val num ltr">{value} {t(units)}</span>}
      </button>
    </div>
  )
}

export function ProgressScreen() {
  const { t, loc, lang } = useI18n()
  const reduced = useReducedMotion()
  const list = useHistory()
  const entries = useLog()
  const groups = useMemo(() => {
    const m = new Map<string, StoredSet[]>()
    for (const s of list) m.set(s.record.exercise, [...(m.get(s.record.exercise) ?? []), s])
    return [...m.entries()].map(([exercise, sets]) => ({ exercise, sets: [...sets].sort((a, b) => a.record.finishedAt - b.record.finishedAt) }))
      .sort((a, b) => b.sets[b.sets.length - 1].record.finishedAt - a.sets[a.sets.length - 1].record.finishedAt)
  }, [list])
  const fmt = useMemo(() => new Intl.DateTimeFormat(lang === 'ar' ? 'ar-TN-u-nu-latn' : lang, { weekday: 'short', day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' }), [lang])

  return (
    <main className="screen has-tabs progress" aria-labelledby="pg-title">
      <div className="page-head">
        <h1 id="pg-title">{t('progress_title')}</h1>
        <RoundButton label={t('settings')} onClick={() => navigate('/settings')} style={{ width: 44, height: 44 }}><Icon name="gear" /></RoundButton>
      </div>

      {entries.length > 0 && <Trained entries={entries} fmt={fmt} />}

      <BodyRow />
      {list.length === 0 ? (entries.length > 0 ? null : (
        <motion.div className="empty" initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: DUR.sheet, ease: EASE.out }}>
          <svg className="empty-art" viewBox="0 0 220 74" width="220" height="74" aria-hidden="true">
            {[0.55, 0.62, 0.5, 0.7, 0.66, 0.78, 0.74, 0.86].map((h, i) => (
              <rect key={i} x={i * 27} y={70 - h * 64} width={20} height={h * 64} rx={4} fill="none" stroke="var(--c-line-strong)" strokeWidth={1.5} strokeDasharray="3 4" />
            ))}
          </svg>
          <h3>{t('empty_progress_title')}</h3>
          <p>{t('empty_progress')}</p>
          <div style={{ width: '100%', marginTop: 12 }}><Pill small onClick={() => navigate('/today')}>{t('go_today')}</Pill></div>
        </motion.div>
      )) : (
        <>
          <ul className="pad pg-groups">
            {groups.map((g, i) => {
              const ex = exerciseByNative(g.exercise)
              const scores = g.sets.slice(-12).map((s) => s.record.score)
              const last = g.sets[g.sets.length - 1]
              const best = Math.max(...g.sets.map((s) => s.record.score))
              return (
                <motion.li key={g.exercise} {...rowIn(i, reduced)}>
                  <button type="button" className="row pg-row" onClick={() => navigate(`/report/${last.id}`)}>
                    <span className="pg-name">
                      <b>{ex ? loc(ex.name) : last.record.exerciseTitle}</b>
                      <small>{t('n_sets', { n: g.sets.length })} · {t('best_score', { s: best })}</small>
                    </span>
                    <Trend scores={scores} reduced={reduced} label={t('score_trend', { n: scores.length })} />
                    <span className="pg-last num">{last.record.score}</span>
                  </button>
                </motion.li>
              )
            })}
          </ul>
          <div className="pad">
            <h2 className="section-label pg-recent">{t('recent_sets')}</h2>
            <ul>
              {list.slice(0, 20).map((s, i) => {
                const ex = exerciseByNative(s.record.exercise)
                const g = worst(repGrades(s.record))
                return (
                  <motion.li key={s.id} {...rowIn(i + groups.length, reduced)}>
                    <button type="button" className="row pg-set" onClick={() => navigate(`/report/${s.id}`)}>
                      <GradeMark grade={g} size={14} />
                      <span className="pg-name"><b>{ex ? loc(ex.name) : s.record.exerciseTitle}</b><small>{fmt.format(s.record.finishedAt)} · {t('reps_count', { n: s.record.reps.length })}</small></span>
                      <span className="val">{s.record.score}</span>
                    </button>
                  </motion.li>
                )
              })}
            </ul>
          </div>
        </>
      )}
    </main>
  )
}
