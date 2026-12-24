/** The programme in four questions: health, goal, what, when. The last one shows the day as it will be. */
import { AnimatePresence, motion } from 'motion/react'
import { useEffect, useMemo, useRef, useState } from 'react'
import type { Profile } from '../../../contracts/nutrition'
import { bestOpen, clock, fitOf, mealsOf, type PatternId, ramadanSlots, type Training, windowOf } from '../../../diet/fasting'
import { costOf } from '../../../diet/link'
import { firstGoal, forecast, gate, HEALTH, type Health, leastKg } from '../../../diet/programme'
import type { Diet } from '../../../diet/store'
import type { DKey } from '../../../diet/words'
import type { StyleId } from '../../../nutrition/styles'
import { useToday } from '../../../person/use'
import { Chips, Choice, EASE, Icon, Segmented, Stepper, useFuel } from '../parts'
import { minuteOfDay, useD, useDayHeat } from './common'
import { ForecastChart } from './charts'
import { DayRing } from './Ring'

const AVOID = ['pork', 'fish', 'shellfish', 'dairy', 'egg', 'gluten', 'nuts', 'peanut', 'sesame', 'soy'] as const
/** First meals that suit most people. */
const OPEN: Record<PatternId, number> = { none: 450, h12: 450, h14: 570, h16: 720, h18: 750, five_two: 450, ramadan: 1110 }

export function TimeRow({ label, value, min, max, onChange }: { label: string; value: number; min: number; max: number; onChange: (v: number) => void }) {
  const p = ((value - min) / (max - min)) * 100
  return (
    <label className="dt-time">
      <span className="fx-label">{label}</span>
      <b className="fx-num">{clock(value)}</b>
      <input className="fx-range" type="range" min={min} max={max} step={15} value={value} aria-valuetext={clock(value)} style={{ ['--p' as string]: `${p}%` }} onChange={(e) => onChange(Number(e.target.value))} />
    </label>
  )
}

export function DietSetup({ profile, current, onDone, onCancel }: { profile: Profile; current: Diet | null; onDone: (p: Profile, d: Diet) => void; onCancel: () => void }) {
  const { t, lang, rtl, reduce } = useFuel()
  const d = useD()
  const today = useToday()
  const heat = useDayHeat(true)
  const [step, setStep] = useState(0)
  const [dir, setDir] = useState(1)
  const [health, setHealth] = useState<Health[]>(current?.health ?? [])
  const [none, setNone] = useState(!!current && current.health.length === 0)
  const [pace, setPace] = useState<Profile['pace']>(profile.pace)
  const least = leastKg(profile.heightCm)
  const [goal, setGoal] = useState(String(current?.goalKg ?? firstGoal(profile.weightKg, profile.heightCm)))
  const [diet, setDiet] = useState(profile.diet)
  const [avoid, setAvoid] = useState<string[]>(profile.avoid)
  const [style, setStyle] = useState<StyleId>(current?.style ?? 'balanced')
  const [pattern, setPattern] = useState<PatternId>(current?.pattern ?? 'none')
  const [open, setOpen] = useState(current?.open ?? OPEN.none)
  const [trainAt, setTrainAt] = useState(current?.trainAt ?? 1080)
  const [sun, setSun] = useState(current?.sun ?? { fajr: 330, maghrib: 1110 })

  const g = useMemo(() => gate({ ...profile, diet }, health), [profile, diet, health])
  // what the answers mean must not hide below the fold
  const note = useRef<HTMLDivElement>(null)
  useEffect(() => { if (step === 0 && (g.stop || g.doctor)) note.current?.scrollIntoView({ behavior: reduce ? 'auto' : 'smooth', block: 'end' }) }, [step, g.stop, g.doctor, reduce])
  const p = useMemo<Profile>(() => ({ ...profile, pace, diet, avoid, goal: 'lose_fat' }), [profile, pace, diet, avoid])
  const goalKg = Math.min(profile.weightKg - 0.5, Math.max(least, Number(goal.replace(',', '.')) || least))
  const ahead = useMemo(() => (g.stop ? null : forecast(p, goalKg)), [p, goalKg, g.stop])
  const st = g.styles.includes(style) ? style : 'balanced'
  const pt = g.patterns.includes(pattern) ? pattern : 'none'
  const missing = useMemo(() => (['keto', 'paleo', 'low_carb'] as const).filter((x) => !g.styles.includes(x)), [g])

  const focus = today.week.days.find((x) => x.focus)?.focus ?? 'full'
  const training: Training = { at: trainAt, minutes: today.person.minutes, hard: true }
  const w = windowOf(pt, open, sun)
  const meals = useMemo(() => mealsOf(pt, windowOf(pt, open, sun), profile.mealsPerDay), [pt, open, sun, profile.mealsPerDay])
  const fit = fitOf(meals, training)
  const better = bestOpen(pt, open, profile.mealsPerDay, [training])
  const canMove = pt !== 'ramadan' && fit.verdict !== 'good' && better !== open && fitOf(mealsOf(pt, windowOf(pt, better, sun), profile.mealsPerDay), training).verdict !== fit.verdict

  const go = (to: number): void => { setDir(to > step ? 1 : -1); setStep(to) }
  const ready = step === 0 ? (none || health.length > 0) && !g.stop : step === 1 ? !!ahead?.weeks : true
  const finish = (): void => onDone(p, {
    v: 1, startedAt: current?.startedAt ?? Date.now(), startKg: current?.startKg ?? profile.weightKg, goalKg, reachedAt: current && current.goalKg === goalKg ? current.reachedAt : null,
    style: st, pattern: pt, open, trainAt, sun, health, shift: current?.shift ?? 0, shiftAt: current?.shiftAt ?? null,
  })
  const titles = [d('h_title'), d('g_title'), d('s_title'), d('w_title')], subs = [d('h_sub'), d('g_sub'), d('s_sub'), d('w_sub')]
  const x = (rtl ? -1 : 1) * 36 * dir

  return (
    <div className="fx-setup">
      <header className="fx-su-h">
        <div className="fx-su-top">
          <span className="fx-label">{d('step', { a: step + 1, b: 4 })}</span>
          <button type="button" className="fx-icon-btn" onClick={onCancel} aria-label={d('close')}><Icon name="x" /></button>
        </div>
        <div className="fx-prog" role="progressbar" aria-valuemin={1} aria-valuemax={4} aria-valuenow={step + 1}>
          {titles.map((_, i) => <span key={i}><motion.i initial={false} animate={{ scaleX: i <= step ? 1 : 0 }} transition={{ duration: reduce ? 0 : 0.38, ease: EASE }} /></span>)}
        </div>
        <h1 className="fx-num">{titles[step]}</h1>
        <p>{subs[step]}</p>
      </header>

      <div className={`fx-su-body${step === 3 ? ' is-ring' : ''}`} key={step}>
        <AnimatePresence mode="wait" initial={false}>
          <motion.div key={step} initial={reduce ? { opacity: 0 } : { opacity: 0, x }} animate={{ opacity: 1, x: 0 }} transition={{ duration: reduce ? 0 : 0.24, ease: EASE }}>
            {step === 0 && (
              <>
                <div className="fx-choice" role="group" aria-label={titles[0]}>
                  {HEALTH.filter((h) => profile.sex === 'female' || (h !== 'pregnant' && h !== 'breastfeeding')).map((h) => {
                    const on = health.includes(h)
                    return (
                      <button key={h} type="button" role="checkbox" aria-checked={on} className="fx-row-opt" onClick={() => { setNone(false); setHealth(on ? health.filter((y) => y !== h) : [...health, h]) }}>
                        <span className="fx-dot is-box" aria-hidden="true">{on ? <Icon name="check" size={14} /> : null}</span>
                        <span className="fx-row-text"><b>{d(`h_${h}` as DKey)}</b></span>
                      </button>
                    )
                  })}
                  <button type="button" role="checkbox" aria-checked={none} className="fx-row-opt" onClick={() => { setNone(!none); setHealth([]) }}>
                    <span className="fx-dot is-box" aria-hidden="true">{none ? <Icon name="check" size={14} /> : null}</span>
                    <span className="fx-row-text"><b>{d('h_none')}</b></span>
                  </button>
                </div>
                <div ref={note}>{g.stop ? (
                  <section className="dt-stop" role="alert"><h2>{d('stop_title')}</h2><p>{d(`stop_${g.stop}` as DKey)}</p></section>
                ) : g.doctor ? (
                  <p className="dt-note" role="status"><Icon name="warn" size={18} className="fx-tri" /><span>{d('doctor')}</span></p>
                ) : null}</div>
              </>
            )}
            {step === 1 && (
              <>
                <Stepper label={d('g_goal')} unit={t('kg')} draft={goal} onDraft={setGoal} min={least} max={Math.floor(profile.weightKg - 0.5)} step={0.5} decimals={1} note={goalKg <= least + 0.4 ? d('g_least', { kg: least }) : d('g_first', { n: 5 })} />
                <Segmented label={d('g_pace')} value={pace} cols={3} options={(['slow', 'normal', 'fast'] as const).map((v) => ({ value: v, label: d(`pace_${v}`) }))} onChange={setPace} />
                {ahead?.weeks ? (
                  <section className="dt-ahead">
                    <h3>{d('g_range', { a: ahead.weeks, b: ahead.slow ?? Math.round(ahead.weeks / 0.7) })}</h3>
                    <ForecastChart f={ahead} goal={goalKg} />
                    <p className="fx-note">{d('g_range_note')}</p>
                  </section>
                ) : <p className="dt-note" role="alert"><Icon name="warn" size={18} className="fx-tri" /><span>{d('g_never')}</span></p>}
              </>
            )}
            {step === 2 && (
              <>
                <div className="dt-nolabel"><Choice label={titles[2]} value={st} options={g.styles.map((v) => ({ value: v, label: d(`st_${v}`), hint: d(`st_${v}_d`) }))} onChange={setStyle} /></div>
                {missing.length > 0 && <p className="fx-note">{d('s_missing', { list: missing.map((m) => d(`st_${m}`)).join(lang === 'ar' ? '، ' : ', ') })}</p>}
                <Segmented label={t('diet')} value={diet} cols={2} options={(['none', 'vegetarian', 'vegan', 'halal', 'pescatarian'] as const).map((v) => ({ value: v, label: t(`diet_${v}` as 'diet_none') }))} onChange={setDiet} />
                <Chips label={d('s_never')} note={d('s_never_note')} value={avoid} options={AVOID.map((a) => ({ value: a, label: t(`av_${a}` as 'av_pork') }))} onToggle={(v) => setAvoid(avoid.includes(v) ? avoid.filter((y) => y !== v) : [...avoid, v])} />
              </>
            )}
            {step === 3 && (
              <>
                <DayRing className="dr-setup" window={w} meals={meals} kcal={2100} training={training} cost={costOf(focus, training.minutes, profile.weightKg)} heat={heat} now={minuteOfDay()} rtl={rtl} reduced={reduce} trainLabel={d('training')}
                  label={d('ring', { a: clock(w.open), b: clock(w.close), c: d('ring_train', { t: clock(trainAt) }) })} />
                <p className={`dt-fit is-${fit.verdict}`} aria-live="polite">{d(fit.verdict === 'good' ? 'fit_good_short' : (`fit_${fit.verdict}` as DKey))}</p>
                {canMove && <button type="button" className="fx-pill is-ghost fx-wide dt-move" onClick={() => setOpen(better)}>{d('fit_move', { t: clock(better) })}</button>}
                {pt === 'ramadan' && fit.verdict !== 'good' && <button type="button" className="fx-pill is-ghost fx-wide dt-move" onClick={() => setTrainAt(ramadanSlots(w, training.minutes).hard)}>{d('w_train')} {clock(ramadanSlots(w, training.minutes).hard)}</button>}
                <TimeRow label={d('w_train')} value={trainAt} min={300} max={1380} onChange={setTrainAt} />
                {pt === 'ramadan' ? (
                  <><TimeRow label={d('w_fajr')} value={sun.fajr} min={120} max={480} onChange={(fajr) => setSun({ ...sun, fajr })} /><TimeRow label={d('w_maghrib')} value={sun.maghrib} min={900} max={1380} onChange={(maghrib) => setSun({ ...sun, maghrib })} /></>
                ) : <TimeRow label={d('w_open')} value={open} min={330} max={930} onChange={setOpen} />}
                <div className="dt-gap" />
                <div className="dt-nolabel"><Choice label={titles[3]} value={pt} options={g.patterns.map((v) => ({ value: v, label: d(`p_${v}`), hint: d(`p_${v}_d`) }))} onChange={(v) => { setPattern(v); setOpen(bestOpen(v, OPEN[v], profile.mealsPerDay, [training])) }} /></div>
                {health.includes('diabetes_meds') && <p className="fx-note">{d('w_no_fast')}</p>}
              </>
            )}
          </motion.div>
        </AnimatePresence>
      </div>

      <footer className="fx-su-f">
        <div className="fx-su-btns">
          {step > 0 && <button type="button" className="fx-pill is-ghost" onClick={() => go(step - 1)}>{d('back')}</button>}
          <button type="button" className="fx-pill is-primary" disabled={!ready} onClick={() => (step < 3 ? go(step + 1) : finish())}>{step < 3 ? d('next') : current ? d('save') : d('begin')}</button>
        </div>
      </footer>
    </div>
  )
}
