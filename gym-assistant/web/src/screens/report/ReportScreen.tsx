/**
 * Set report: one score, one sentence, three facts, then every rep as a bar. What went well,
 * next steps with a Replay link, a rest timer and the next set. 2D by choice: a reading screen.
 * The dial sweeps once and the bars rise in rep order.
 */
import { motion } from 'motion/react'
import { useEffect, useMemo, useState } from 'react'
import { exerciseByNative } from '../../app/exercises'
import { useHistory } from '../../app/history'
import { dayOf, useProgramme } from '../../app/programme'
import { angleFact, bestRep, nextSteps, praise, repGrades, resolveSet, word } from '../../app/report'
import { navigate } from '../../app/router'
import { formatLoad, useReducedMotion, useSettings } from '../../app/settings'
import type { SetRecord } from '../../contracts/bridge'
import { useI18n } from '../../i18n'
import { SpotReport } from '../../spot/SpotReport'
import { startCoaching } from '../../spot/spot'
import { isNative } from '../../native/bridge'
import { Pill, TopBar } from '../../ui/controls'
import { toast } from '../../ui/feedback'
import { GradeMark } from '../../ui/grade'
import { Icon } from '../../ui/icons'
import { DUR, EASE, rowIn } from '../../ui/motion'
import { RepStrip } from '../../ui/RepStrip'
import { ScoreDial } from '../../ui/ScoreDial'

const REST_S = 90

function useRest(): number {
  const [left, setLeft] = useState(REST_S)
  useEffect(() => {
    const start = Date.now()
    const id = window.setInterval(() => setLeft(Math.max(0, REST_S - Math.floor((Date.now() - start) / 1000))), 250)
    return () => window.clearInterval(id)
  }, [])
  return left
}

export function ReportScreen({ setId }: { setId: string }) {
  const { t, lang } = useI18n()
  const list = useHistory()
  const stored = useMemo(() => resolveSet(setId, list, lang), [setId, list, lang])
  if (!stored) {
    return (
      <main className="screen">
        <TopBar />
        <div className="empty"><h3>{t('no_set_title')}</h3><p>{t('no_set_body')}</p></div>
      </main>
    )
  }
  return <Report id={stored.id} r={stored.record} />
}

function Report({ id, r }: { id: string; r: SetRecord }) {
  const { t, loc, lang } = useI18n()
  const { units } = useSettings()
  const reduced = useReducedMotion()
  const list = useHistory()
  const p = useProgramme()
  const rest = useRest()
  const ex = exerciseByNative(r.exercise)
  const grades = repGrades(r)
  const best = bestRep(r)
  const angle = angleFact(r)
  const steps = nextSteps(r)
  const plan = dayOf(p).items.find((it) => it.exercise === ex?.id)

  // Which set of today's sets this was: count this exercise's sets finished today up to this one.
  const startOfDay = new Date(r.finishedAt).setHours(0, 0, 0, 0)
  const setNo = Math.max(1, list.filter((s) => s.record.exercise === r.exercise && s.record.finishedAt >= startOfDay && s.record.finishedAt <= r.finishedAt).length)
  const title = plan ? t('set_done', { n: Math.min(setNo, plan.sets), total: plan.sets }) : t('set_done_plain')
  const name = ex ? loc(ex.name) : r.exerciseTitle
  const lifted = r.spot ? r.spot.load : plan?.load ?? 0
  const load = lifted > 0 ? `, ${formatLoad(lifted, units, t(units === 'kg' ? 'kg' : 'lb'))} × ${r.reps.length}` : ` · ${t('reps_count', { n: r.reps.length })}`
  const bars = r.reps.map((rep, i) => ({ number: rep.number, score: rep.score, grade: grades[i], best: best?.number === rep.number }))
  const mmss = `${Math.floor(rest / 60)}:${String(rest % 60).padStart(2, '0')}`
  const replayTo = (rep: number, check?: string): void => navigate(`/replay/${id}/${rep}${check ? `?check=${check}` : ''}`)
  const again = (): void => {
    if (!isNative()) toast(t('preview_note'))
    startCoaching(r.exercise)
  }
  const appear = (d: number) => ({ initial: { opacity: 0, y: reduced ? 0 : 8 }, animate: { opacity: 1, y: 0 }, transition: { duration: DUR.sheet, ease: EASE.out, delay: d } })

  return (
    <main className="screen report has-cta" aria-labelledby="rep-title">
      <TopBar trailing={<button type="button" className="link" onClick={() => navigate('/progress')}>{t('tab_progress')}</button>} />
      <header className="pad rep-head">
        <h1 id="rep-title" className="disp">{title}</h1>
        <p className="t2">{name}{load}</p>
      </header>

      <section className="pad rep-top">
        <ScoreDial score={r.score} label={t('form_score')} reduced={reduced} ariaLabel={t('report_dial', { s: r.score })} />
        <motion.div className="sum" {...appear(0.2)}>
          <p className="verdict">{r.verdict}</p>
          <dl>
            {r.loweringSeconds > 0 && <><dt>{t('tempo')}</dt><dd>{t('tempo_value', { s: r.loweringSeconds.toFixed(1), word: word(r.loweringWord, lang) })}</dd></>}
            {best && <><dt>{t('best_rep', { rep: word(r.repWord, lang) })}</dt><dd>{t('best_rep_value', { n: best.number, s: best.score })}</dd></>}
            {angle ? <><dt>{angle.title}</dt><dd>{t('average_value', { v: angle.average })}</dd></>
              : <><dt>{t('good_reps')}</dt><dd>{t('good_reps_value', { n: r.goodReps, total: r.reps.length })}</dd></>}
          </dl>
        </motion.div>
      </section>

      <section className="pad rep-strip">
        <h2 className="section-label">{t('rep_by_rep')}</h2>
        <RepStrip reps={bars} reduced={reduced} onSelect={(n) => replayTo(n)} delay={0.35} />
      </section>

      {r.spot && r.spot.speeds.length > 0 && <SpotReport r={r} />}

      <section className="pad rep-list">
        <h2 className="section-label">{t('went_well')}</h2>
        <ul>
          {r.works.length === 0 && <li className="it"><span /><span className="t2">{t('nothing_well')}</span></li>}
          {r.works.map((w, i) => (
            <motion.li key={i} className="it" {...rowIn(i + 3, reduced)}>
              <GradeMark grade="on_target" size={16} /><span>{praise(w)}</span>
            </motion.li>
          ))}
        </ul>
      </section>

      {steps.length > 0 && (
        <section className="pad rep-list">
          <h2 className="section-label">{t('next_steps')}</h2>
          <ul>
            {steps.map((s, i) => (
              <motion.li key={i} className="it" {...rowIn(i + 5, reduced)}>
                <GradeMark grade={s.grade} size={16} />
                <span>{s.title}{s.detail && <small>{s.detail}</small>}</span>
                {s.rep && r.reps[s.rep - 1]?.frames.length ? (
                  <button type="button" className="link" onClick={() => replayTo(s.rep!, s.checkId)}>{t('replay')}</button>
                ) : <span />}
              </motion.li>
            ))}
          </ul>
        </section>
      )}

      {r.notes.length > 0 && (
        <section className="pad rep-list">
          <h2 className="section-label">{t('notes')}</h2>
          <ul>{r.notes.map((n, i) => <li key={i} className="it"><Icon name="info" className="note-i" /><span className="t2">{n}</span></li>)}</ul>
        </section>
      )}

      <div className="cta-dock rep-foot">
        <div className="rest" aria-live="off"><span>{t('rest')}</span><b className="num ltr">{mmss}</b></div>
        <Pill onClick={again}>{plan && setNo < plan.sets ? t('start_set', { n: setNo + 1 }) : t('start_again')}</Pill>
      </div>
    </main>
  )
}
