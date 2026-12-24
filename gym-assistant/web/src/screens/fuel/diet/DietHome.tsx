/** What the Fuel tab shows while a programme runs: the day in its ring, why it is this much, the week, and the scales. */
import { motion } from 'motion/react'
import { useState } from 'react'
import { clock, phaseAt } from '../../../diet/fasting'
import { trend } from '../../../diet/programme'
import { useWeights } from '../../../diet/store'
import type { DietDay } from '../../../diet/today'
import type { DKey } from '../../../diet/words'
import { CountUp, EASE, Icon, Sheet, Stepper, useFuel } from '../parts'
import { int } from '../logic'
import { WeightChart } from './charts'
import { minuteOfDay, span, useD, useDayHeat, useFocusName } from './common'
import { DayRing } from './Ring'

const near = (m: number): number => Math.max(5, Math.round(m / 5) * 5)
const one = (n: number): string => (Math.round(n * 10) / 10).toFixed(1)

export function DayHero({ x, onMove }: { x: DietDay; onMove: (open: number) => void }) {
  const { t, rtl, reduce } = useFuel()
  const d = useD()
  const heat = useDayHeat()
  const name = useFocusName()
  const now = minuteOfDay()
  const ph = phaseAt(x.window, now)
  const fasts = x.diet.pattern !== 'none' && x.diet.pattern !== 'five_two'
  const next = [...x.meals].map((m) => ({ m, wait: (((m.at - now) % 1440) + 1440) % 1440 })).sort((a, b) => a.wait - b.wait)[0]
  const { today, fit, training } = x
  const good = fit?.verdict === 'good' && fit.before >= 0 && fit.after >= 0
  return (
    <section className="dt-hero">
      <DayRing window={x.window} meals={x.meals} kcal={today.kcal} training={training} cost={today.cost} heat={heat} now={now} rtl={rtl} reduced={reduce} trainLabel={d('training')}
        label={d('ring', { a: clock(x.window.open), b: clock(x.window.close), c: training ? d('ring_train', { t: clock(training.at) }) : '' })} />
      <div className="dt-now">
        <h2>{fasts ? d(ph.eating ? 'eating' : 'fasting') : training ? name(today.focus!) : d('rest_day')}</h2>
        <p>
          {fasts ? <>{ph.eating && <span>{d('until', { t: clock(ph.to) })}</span>}<span>{d('left_h', { h: Math.floor(ph.left / 60), m: ph.left % 60 })}</span></> : null}
          <span>{d('meal_next', { meal: t(next.m.slot), t: clock(next.m.at) })}</span>
        </p>
      </div>
      <div className="dt-link">
        <h3>{d('link_title')}</h3>
        <p>{x.phase !== 'lose' ? d(x.phase === 'break' ? 'link_break' : 'link_hold') : today.low ? d('link_low') : today.done ? d('link_done', { kcal: int(today.cost) }) : today.focus ? d('link_more', { focus: name(today.focus), kcal: int(today.cost) }) : d('link_rest')}</p>
        {fit && training && !today.low && (
          <p className={`dt-fit is-${fit.verdict}`}>
            {good ? d('fit_good', { a: span(d, near(fit.since)), b: span(d, near(fit.until)) }) : d(fit.verdict === 'good' ? 'fit_good_short' : (`fit_${fit.verdict}` as DKey))}
          </p>
        )}
        {x.better !== null && <button type="button" className="fx-pill is-ghost is-small" onClick={() => onMove(x.better!)}>{d('fit_move', { t: clock(x.better) })}</button>}
        {x.asks.map((a) => <p key={a} className="dt-ask">{d(`ask_${a}`)}</p>)}
        {fasts && x.diet.pattern !== 'h12' && <p className="dt-ask">{d('dizzy')}</p>}
        <p className="dt-water">{d('water')} <b>{d('water_l', { n: today.water })}</b>{x.diet.pattern === 'ramadan' ? ` (${d('water_night')})` : ''}</p>
      </div>
    </section>
  )
}

/** Seven days: the bone part is what a day without training gets, the warm cap what the training brings. */
export function WeekBars({ x }: { x: DietDay }) {
  const { lang, reduce } = useFuel()
  const d = useD()
  const name = useFocusName()
  const top = Math.max(...x.days.map((y) => y.kcal))
  const today = x.today.at
  return (
    <section className="dt-block" aria-label={d('week_title')}>
      <h3>{d('week_title')}</h3>
      <p className="fx-small">{d('week_note')}</p>
      <ul className="dt-week">
        {x.days.map((y, i) => {
          const cap = Math.min(y.cost, y.kcal * 0.6)
          const day = new Intl.DateTimeFormat(lang === 'ar' ? 'ar-TN-u-nu-latn' : lang, { weekday: 'short' }).format(y.at)
          return (
            <li key={y.at} className={y.at === today ? 'is-today' : ''} aria-label={`${day}: ${d('per_day', { n: int(y.kcal) })}${y.focus ? `, ${name(y.focus)}` : ''}`}>
              <b className="fx-num">{int(y.kcal)}</b>
              <span className="dt-bar"><motion.i initial={reduce ? false : { scaleY: 0 }} animate={{ scaleY: 1 }} transition={{ duration: reduce ? 0 : 0.6, ease: EASE, delay: i * 0.04 }} style={{ height: `${(y.kcal / top) * 100}%` }}><u style={{ height: `${(cap / y.kcal) * 100}%` }} /></motion.i></span>
              <small>{day}</small>
            </li>
          )
        })}
      </ul>
    </section>
  )
}

export function WeightBlock({ x, onWeigh, onApply }: { x: DietDay; onWeigh: (kg: number) => void; onApply: (by: number) => void }) {
  const { t } = useFuel()
  const d = useD()
  const ws = useWeights()
  const [open, setOpen] = useState(false)
  const [draft, setDraft] = useState('')
  const [left, setLeft] = useState(false)
  const line = trend(ws)
  const now = line.length ? line[line.length - 1].kg : x.profile.weightKg
  const change = now - x.diet.startKg, go = now - x.diet.goalKg
  const c = x.correction
  const r = 'rate' in c ? one(Math.max(0, -c.rate)) : ''
  const kg = Number(draft.replace(',', '.'))
  const ok = draft !== '' && kg >= 30 && kg <= 300
  return (
    <section className="dt-block" aria-label={d('weight')}>
      <h3>{d('weight')}</h3>
      <div className="dt-kg">
        <p><b className="fx-num"><CountUp value={now} format={one} /></b> {t('kg')}<small>{d('weight_sub')}</small></p>
        <button type="button" className="fx-pill is-ghost is-small" onClick={() => { setDraft(one(ws.length ? ws[ws.length - 1].kg : x.profile.weightKg)); setOpen(true) }}>{d('weigh_in')}</button>
      </div>
      <WeightChart ws={ws} start={x.diet.startedAt} goal={x.diet.goalKg} />
      <p className="fx-small dt-cap">{Math.abs(change) >= 0.1 ? `${d('since_start', { n: `\u200e${change > 0 ? '+' : '−'}${one(Math.abs(change))}` })}. ` : ''}{go > 0.05 ? `${d('to_go', { n: one(go) })}.` : ''}</p>
      {x.phase === 'lose' && (
        <div className={`dt-says is-${c.k}`}>
          <p>{c.k === 'wait' ? d(c.need > 1 ? 'c_wait' : 'c_wait_days', { n: c.need }) : c.k === 'fine' ? d('c_fine', { rate: r }) : c.k === 'floor' ? d('c_floor') : d(c.k === 'less' ? 'c_less' : 'c_more', { rate: r, by: c.by })}</p>
          {(c.k === 'less' || c.k === 'more') && !left && (
            <div className="dt-two"><button type="button" className="fx-pill is-primary is-small" onClick={() => onApply(c.k === 'less' ? -c.by : c.by)}>{d('c_apply')}</button><button type="button" className="fx-pill is-ghost is-small" onClick={() => setLeft(true)}>{d('c_keep')}</button></div>
          )}
        </div>
      )}
      <Sheet open={open} onClose={() => setOpen(false)} title={d('weigh_in')}>
        <Stepper label={d('weight')} unit={t('kg')} draft={draft} onDraft={setDraft} min={40} max={180} step={0.1} decimals={1} note={d('weigh_note')} />
        <button type="button" className="fx-pill is-primary fx-wide" disabled={!ok} onClick={() => { onWeigh(kg); setOpen(false) }}>{d('save')}</button>
      </Sheet>
    </section>
  )
}

export function ProgrammeFoot({ x, onChange, onEnd }: { x: DietDay; onChange: () => void; onEnd: () => void }) {
  const d = useD()
  const { lang } = useFuel()
  const [sure, setSure] = useState(false)
  return (
    <section className="dt-block dt-foot">
      <h3>{d(`phase_${x.phase}` as DKey, { n: x.week + 1 })}</h3>
      <p className="fx-small">{d(`st_${x.diet.style}`)}{lang === 'ar' ? '،' : ','} {d(`p_${x.diet.pattern}`)}</p>
      <div className="dt-two">
        <button type="button" className="fx-pill is-ghost is-small" onClick={onChange}>{d('change')}</button>
        <button type="button" className="fx-link" onClick={() => setSure(true)}>{d('stop_programme')}</button>
      </div>
      <Sheet open={sure} onClose={() => setSure(false)} title={d('stop_programme')}>
        <p className="fx-empty-note">{d('stop_sure')}</p>
        <button type="button" className="fx-pill is-primary fx-wide" onClick={() => { setSure(false); onEnd() }}>{d('stop_programme')}</button>
      </Sheet>
    </section>
  )
}

export function Offer({ onOpen }: { onOpen: () => void }) {
  const { rtl, reduce } = useFuel()
  const d = useD()
  const heat = useDayHeat(true)
  const meals = [{ slot: 'lunch' as const, share: 0.38, at: 720 }, { slot: 'snack' as const, share: 0.18, at: 960 }, { slot: 'dinner' as const, share: 0.44, at: 1155 }]
  return (
    <button type="button" className="dt-offer" onClick={onOpen}>
      <DayRing window={{ open: 720, close: 1200 }} meals={meals} kcal={2000} training={{ at: 1020, minutes: 60, hard: true }} cost={330} heat={heat} now={900} rtl={rtl} reduced={reduce} trainLabel={d('training')} label="" />
      <span className="dt-offer-t"><b>{d('offer')}</b><small>{d('offer_sub')}</small><i>{d('start')}<Icon name="chevron" size={18} /></i></span>
    </button>
  )
}
