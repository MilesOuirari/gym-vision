/**
 * Programme: pick a template, pick which day is today, and adjust sets, reps and load.
 * Saved on the phone. Only the app's own exercises can be added.
 */
import { AnimatePresence, motion } from 'motion/react'
import { useState } from 'react'
import { EXERCISES, exerciseById } from '../../app/exercises'
import { chooseDay, chooseTemplate, dayOf, isTimed, minutesOf, type PlanItem, resetDay, setDayItems, TEMPLATES, templateOf, useProgramme } from '../../app/programme'
import { formatLoad, useReducedMotion, useSettings } from '../../app/settings'
import { useI18n } from '../../i18n'
import { Stepper, TopBar } from '../../ui/controls'
import { Icon } from '../../ui/icons'
import { SPRING, rowIn } from '../../ui/motion'
import { Sheet } from '../../ui/Sheet'

export function PlanScreen() {
  const { t, loc } = useI18n()
  const { units } = useSettings()
  const reduced = useReducedMotion()
  const p = useProgramme()
  const tpl = templateOf(p)
  const [adding, setAdding] = useState(false)
  const [editing, setEditing] = useState<number | null>(null)
  const day = dayOf(p)
  const items = day.items
  const unit = t(units === 'kg' ? 'kg' : 'lb')
  const update = (i: number, patch: Partial<PlanItem>): void => setDayItems(p.dayIndex, items.map((it, k) => (k === i ? { ...it, ...patch } : it)))

  return (
    <main className="screen plan" aria-labelledby="pl-title">
      <TopBar />
      <div className="page-head"><h1 id="pl-title">{t('plan_title')}</h1></div>
      <p className="pad t2 plan-intro">{t('plan_intro')}</p>

      <section className="pad">
        <h2 className="section-label">{t('plan_template')}</h2>
        <div className="tpl-list" role="radiogroup" aria-label={t('plan_template')}>
          {TEMPLATES.map((x) => (
            <button key={x.id} type="button" role="radio" aria-checked={x.id === tpl.id} className={`tpl ${x.id === tpl.id ? 'on' : ''}`} onClick={() => chooseTemplate(x.id)}>
              {x.id === tpl.id && <motion.i className="tpl-ring" layoutId="tpl-ring" transition={SPRING.ui} />}
              <b>{t(x.name)}</b>
              <small>{t(x.desc)}</small>
            </button>
          ))}
        </div>
      </section>

      <section className="pad">
        <h2 className="section-label">{t('plan_today_is')}</h2>
        <div className="day-chips">
          {tpl.days.map((d, i) => (
            <button key={i} type="button" aria-pressed={i === p.dayIndex} className={`day-chip ${i === p.dayIndex ? 'on' : ''}`} onClick={() => { chooseDay(i); setEditing(null) }}>
              {t(d.title)}
            </button>
          ))}
        </div>
      </section>

      <section className="pad">
        <div className="sub"><span>{t(day.title)}</span><span>{t('plan_meta', { n: items.length, min: minutesOf(day) })}</span></div>
        <ul className="plan-edit">
          {items.map((it, i) => {
            const ex = exerciseById(it.exercise)
            if (!ex) return null
            const open = editing === i
            const timed = isTimed(it)
            const summary = `${timed ? t('sets_secs', { s: it.sets, r: it.reps }) : t('sets_reps', { s: it.sets, r: it.reps })}${it.load > 0 ? ` ${t('at_load', { load: formatLoad(it.load, units, unit) })}` : ''}`
            return (
              <motion.li key={`${it.exercise}-${i}`} layout={!reduced} {...rowIn(i, reduced)}>
                <button type="button" className="row" aria-expanded={open} onClick={() => setEditing(open ? null : i)}>
                  <span className="n num">{i + 1}</span>
                  <b>{loc(ex.name)}</b>
                  <span className="val">{summary}</span>
                </button>
                <AnimatePresence initial={false}>
                  {open && (
                    <motion.div className="plan-controls" initial={{ height: 0, opacity: 0 }} animate={{ height: 'auto', opacity: 1 }} exit={{ height: 0, opacity: 0 }} transition={SPRING.ui}>
                      <label><span className="lab">{t('plan_sets')}</span>
                        <Stepper value={it.sets} min={1} max={10} onChange={(v) => update(i, { sets: v })} labelLess={`${t('plan_sets')} −`} labelMore={`${t('plan_sets')} +`} /></label>
                      <label><span className="lab">{timed ? t('plan_secs') : t('plan_reps')}</span>
                        <Stepper value={it.reps} min={1} max={timed ? 180 : 50} step={timed ? 5 : 1} onChange={(v) => update(i, { reps: v })} labelLess={`${t('plan_reps')} −`} labelMore={`${t('plan_reps')} +`} /></label>
                      <label><span className="lab">{t('plan_load')}</span>
                        <Stepper value={it.load} min={0} max={400} step={2.5} format={(v) => (v === 0 ? t('bodyweight') : formatLoad(v, units, unit))} onChange={(v) => update(i, { load: v })} labelLess={`${t('plan_load')} −`} labelMore={`${t('plan_load')} +`} /></label>
                      <button type="button" className="ghostbtn remove" onClick={() => { setDayItems(p.dayIndex, items.filter((_, k) => k !== i)); setEditing(null) }}>
                        <Icon name="trash" />{t('remove')}
                      </button>
                    </motion.div>
                  )}
                </AnimatePresence>
              </motion.li>
            )
          })}
        </ul>
        <div className="plan-actions">
          <button type="button" className="ghostbtn" onClick={() => setAdding(true)}><Icon name="plus" />{t('plan_add')}</button>
          {p.edits[p.dayIndex] && <button type="button" className="link" onClick={() => resetDay(p.dayIndex)}>{t('plan_reset')}</button>}
        </div>
        <p className="lab plan-saved">{t('plan_saved')}</p>
      </section>

      <Sheet open={adding} onClose={() => setAdding(false)} title={t('plan_add')}>
        <ul className="add-list">
          {EXERCISES.map((x) => (
            <li key={x.id}>
              <button type="button" className="row" onClick={() => {
                setDayItems(p.dayIndex, [...items, { exercise: x.id, sets: 3, reps: x.hold ? 40 : 10, load: 0 }])
                setAdding(false)
              }}>
                <Icon name={x.liveCoaching ? 'cam' : 'body'} className="t3" />
                <b>{loc(x.name)}</b>
                <span className="round filled add-plus" aria-hidden="true"><Icon name="plus" /></span>
              </button>
            </li>
          ))}
        </ul>
      </Sheet>
    </main>
  )
}
