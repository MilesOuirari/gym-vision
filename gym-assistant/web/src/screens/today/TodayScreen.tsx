/**
 * Today: what today's session is, in one glance. The plan is shown on the body first (muscles
 * warm up one after another, main movers first), then listed.
 */
import { motion } from 'motion/react'
import { useMemo } from 'react'
import { exerciseById, heatTiers } from '../../app/exercises'
import { dayHeat, dayOf, isTimed, minutesOf, PROGRAMME_WEEKS, templateOf, useProgramme, weekOf } from '../../app/programme'
import { navigate } from '../../app/router'
import { formatLoad, useReducedMotion, useSettings } from '../../app/settings'
import { muscleList, useI18n } from '../../i18n'
import { wordsIn } from '../../train/words'
import { BodyStage } from '../../ui/BodyStage'
import { Pill, RoundButton } from '../../ui/controls'
import { Icon } from '../../ui/icons'
import { DUR, EASE, rowIn } from '../../ui/motion'

// the figure stands to the inline end of the plan title, so the camera looks a little to the start side
const focusFor = (rtl: boolean) => ({ center: [rtl ? 0.3 : -0.3, 0.93, 0] as const, size: [1.45, 1.92, 0.5] as const })

export function TodayScreen() {
  const { t, lang, loc, rtl } = useI18n()
  const focus = useMemo(() => focusFor(rtl), [rtl])
  const { units } = useSettings()
  const reduced = useReducedMotion()
  const w = wordsIn(lang)
  const p = useProgramme()
  const day = dayOf(p)
  const tpl = templateOf(p)
  const heat = useMemo(() => dayHeat(day), [day])
  const tiers = heatTiers(heat)
  const now = new Date()
  const hour = now.getHours()
  const greet = hour < 5 ? 'greet_night' : hour < 12 ? 'greet_morning' : hour < 18 ? 'greet_afternoon' : hour < 23 ? 'greet_evening' : 'greet_night'
  const date = new Intl.DateTimeFormat(lang === 'ar' ? 'ar-TN-u-nu-latn' : lang, { weekday: 'long', day: 'numeric', month: 'long' }).format(now)
  const first = day.items[0]

  const legend = [
    { cls: 'sw5', ids: tiers.main.slice(0, 2) },
    { cls: 'sw3', ids: tiers.assist.slice(0, 2) },
    { cls: 'sw1', ids: tiers.light.slice(0, 2) },
  ].filter((x) => x.ids.length)

  const title = t(day.title)
  const fade = (delay: number) => ({
    initial: reduced ? { opacity: 0 } : { opacity: 0, y: 12 },
    animate: { opacity: 1, y: 0 },
    transition: { duration: DUR.sheet, ease: EASE.out, delay },
  })

  return (
    <main className="screen has-tabs today" aria-labelledby="today-title">
      <header className="today-head pad">
        <motion.div {...fade(0)}>
          <div className="lab">{date}</div>
          <h1 className="greet">{t(greet)}</h1>
        </motion.div>
        <div className="today-tools">
          <button type="button" className="chip" onClick={() => navigate('/plan')}>
            {t('week_of', { n: weekOf(p), total: PROGRAMME_WEEKS })}
          </button>
          <RoundButton label={t('settings')} onClick={() => navigate('/settings')} style={{ width: 44, height: 44 }}>
            <Icon name="gear" />
          </RoundButton>
        </div>
      </header>

      <section className="hero">
        <BodyStage
          className="hero-stage"
          heat={heat}
          yaw={rtl ? 14 : -14}
          sweep
          drift
          focus={focus}
          elevation={6}
          reduced={reduced}
          label={t('today_figure', { list: muscleList([...tiers.main, ...tiers.assist], lang) })}
        />
        <motion.div className="plan-title" {...fade(0.08)}>
          <h2 id="today-title" className={`disp-xl ${title.length > 11 ? 'long' : ''}`}>{title}</h2>
          <p>{t('plan_meta', { n: day.items.length, min: minutesOf(day) })}</p>
          <p className="t3 day-of">{t(tpl.name)} · {t('day_n_of', { n: p.dayIndex + 1, total: tpl.days.length })}</p>
        </motion.div>
        <div className="drag-hint turn"><Icon name="turn" />{t('drag_to_turn')}</div>
        <motion.div className="hero-legend" {...fade(0.5)}>
          <div className="ramp" />
          <div className="ramp-labels"><span>{t('legend_assists')}</span><span>{t('legend_main')}</span></div>
          <ul className="legend">
            {legend.map((l) => <li key={l.cls}><i className={`sw ${l.cls}`} />{muscleList(l.ids, lang)}</li>)}
          </ul>
        </motion.div>
      </section>

      <div className="pad start-wrap">
        <Pill disabled={!first} onClick={() => first && navigate(`/exercise/${first.exercise}?k=1&n=${day.items.length}`)}>{t('start_session')}</Pill>
      </div>

      <div className="pad">
        <button type="button" className="with-me" onClick={() => navigate('/train')}>
          <img src={`${import.meta.env.BASE_URL}machines/leg_press_horizontal.webp`} alt="" width={96} height={96} decoding="async" />
          <span><b>{w('title')}</b><small>{w('first_workout_sub')}</small></span>
          <Icon name="fwd" className="flip-rtl" />
        </button>
      </div>

      <ol className="pad plan-list">
        {day.items.map((it, i) => {
          const ex = exerciseById(it.exercise)
          if (!ex) return null
          const reps = isTimed(it) ? t('sets_secs', { s: it.sets, r: it.reps }) : t('sets_reps', { s: it.sets, r: it.reps })
          const load = it.load > 0 ? ` ${t('at_load', { load: formatLoad(it.load, units, t(units === 'kg' ? 'kg' : 'lb')) })}` : ''
          return (
            <motion.li key={`${it.exercise}-${i}`} {...rowIn(i, reduced)}>
              <button type="button" className="row plan-row" onClick={() => navigate(`/exercise/${ex.id}?k=${i + 1}&n=${day.items.length}`)}>
                <span className="n num">{i + 1}</span>
                <b>{loc(ex.name)}</b>
                <span className="val">{reps}{load}</span>
              </button>
            </motion.li>
          )
        })}
      </ol>
      <div className="pad edit-plan">
        <button type="button" className="link" onClick={() => navigate('/plan')}>{t('edit_plan')}</button>
      </div>
    </main>
  )
}
