import { motion } from 'motion/react'
import { type ReactNode } from 'react'
import type { BmiCategory, DayPlan, LogEntry, Targets, Nutrients } from '../../nutrition'
import { bmiMark, dec, foodName, int, ratio, weekdayName } from './logic'
import { Bar, CountUp, EASE, Icon, Warnings, useFuel } from './parts'
import type { Profile } from '../../contracts/nutrition'
import { FOODS } from '../../nutrition'

export type View = 'home' | 'plan' | 'week' | 'log' | 'setup' | 'programme' | 'nutrients' | 'supplements'

const SCALE_TICKS = [18.5, 25, 30]

function BmiBlock({ profile, targets }: { profile: Profile; targets: Targets }) {
  const { t, reduce } = useFuel()
  const b = targets.bmi
  const cat = b.category as BmiCategory | null
  return (
    <section className="fx-bmi" aria-label="BMI">
      <div className="fx-bmi-top">
        <div className="fx-bmi-n">
          <b className="fx-num">
            <CountUp value={b.value} format={(n) => n.toFixed(1)} />
          </b>
          <span>{t('bmiLine', { kg: dec(profile.weightKg), m: (profile.heightCm / 100).toFixed(2) })}</span>
        </div>
        <div className="fx-scale" role="img" aria-label={`BMI ${b.value.toFixed(1)}${cat ? `, ${t(`cat_${cat}` as 'cat_normal')}` : ''}`}>
          {SCALE_TICKS.map((v) => (
            <span key={v} className="fx-tick" style={{ left: `${bmiMark(v)}%` }}>
              {v}
            </span>
          ))}
          <div className="fx-scale-t">
            <i style={{ left: `${bmiMark(18.5)}%`, width: `${bmiMark(25) - bmiMark(18.5)}%` }} />
          </div>
          <motion.div
            className="fx-scale-m"
            initial={reduce ? false : { left: `${bmiMark(15)}%` }}
            animate={{ left: `${bmiMark(b.value)}%` }}
            transition={reduce ? { duration: 0 } : { duration: 0.9, ease: EASE, delay: 0.15 }}
          />
        </div>
      </div>
      <p className="fx-bmi-cat">{cat ? t(`cat_${cat}` as 'cat_normal') : t('bmiUnder18')}</p>
      <p className="fx-small">{t('bmiCaveat')}</p>
    </section>
  )
}

function MacroRow({ name, value, target, delay }: { name: string; value: number; target: number; delay: number }) {
  const { t } = useFuel()
  return (
    <div className="fx-mac">
      <span>{name}</span>
      <Bar value={ratio(value, target)} delay={delay} />
      <em className="fx-num">
        <CountUp value={value} format={int} /> / {int(target)} {t('g')}
      </em>
    </div>
  )
}

export function shortNames(items: { name: { en: string; de?: string; fr?: string; ar?: string } }[], lang: Parameters<typeof foodName>[1], max = 3): string {
  return items
    .slice(0, max)
    .map((i) => foodName(i, lang).split(/,|،| \(| \/ /)[0].trim())
    .join(lang === 'ar' ? '، ' : ', ')
}

export function Home(props: {
  profile: Profile
  targets: Targets
  plan: DayPlan | null
  planError: string | null
  entries: LogEntry[]
  done: number[]
  totals: Nutrients
  warnings: string[]
  onSwap: (meal: number) => void
  onOpen: (v: View) => void
  onRetryPlan: () => void
  /** Shown instead of the BMI, and after the meals; the times of the planned meals. */
  top?: ReactNode
  middle?: ReactNode
  bottom?: ReactNode
  times?: string[]
}) {
  const { t, lang } = useFuel()
  const { profile, targets, plan, entries, done, totals } = props
  const left = targets.calories - totals.kcal
  const days = profile.trainingDays
  const logged = [...entries].reverse()
  return (
    <div className="fx-home">
      <header className="fx-hdr">
        <h1 className="fx-num">{t('title')}</h1>
        <p>
          {weekdayName(0, lang)}
          <br />
          {days === 1 ? t('trainingDay1') : t('trainingDays', { n: days })}
        </p>
      </header>

      {props.top}
      {props.times ? null : <BmiBlock profile={profile} targets={targets} />}

      <section className="fx-energy" aria-label={t('energyToday')}>
        <h3 className="fx-label">{t('energyToday')}</h3>
        <div className="fx-big">
          <b className="fx-num">
            <CountUp value={totals.kcal} format={int} />
          </b>
          <span className="fx-num">{t('ofTarget', { n: int(targets.calories) })}</span>
        </div>
        <p className="fx-left">{left >= 0 ? `${int(left)} ${t('kcal')} ${t('left')}` : `${int(-left)} ${t('kcal')} ${t('over')}`}</p>
        <div className="fx-macs">
          <MacroRow name={t('protein')} value={totals.protein} target={targets.protein} delay={0.05} />
          <MacroRow name={t('carbs')} value={totals.carbs} target={targets.carbs} delay={0.12} />
          <MacroRow name={t('fat')} value={totals.fat} target={targets.fat} delay={0.19} />
        </div>
      </section>

      <section className="fx-list" aria-label={t('eaten')}>
        {logged.length === 0 ? (
          <button type="button" className="fx-empty" onClick={() => props.onOpen('log')}>
            <Icon name="log" size={22} />
            <span>{t('nothingLogged')}</span>
          </button>
        ) : (
          logged.slice(0, 6).map((e, i) => (
            <motion.button type="button" key={`${e.foodId}-${entries.length - i}`} className="fx-meal" onClick={() => props.onOpen('log')} layout="position" initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.24, ease: EASE }}>
              <span className="fx-meal-t">
                <b>{foodNameOfEntry(e, lang)}</b>
                <small>{t('loggedLine', { slot: e.meal ? t(e.meal) : t('eaten'), g: int(e.grams) })}</small>
              </span>
              <em className="fx-num">
                {int(e.kcal)} {t('kcal')}
              </em>
            </motion.button>
          ))
        )}
        {logged.length > 6 ? (
          <button type="button" className="fx-more" onClick={() => props.onOpen('log')}>
            +{logged.length - 6} <Icon name="chevron" size={16} />
          </button>
        ) : null}

        {plan
          ? plan.meals.map((m, i) =>
              done.includes(i) ? (
                <div className="fx-meal is-done" key={`p${i}`}>
                  <span className="fx-meal-t">
                    <b>{shortNames(m.items, lang)}</b>
                    <small>
                      <Icon name="check" size={14} /> {t(m.slot)}, {t('logged')}
                    </small>
                  </span>
                  <em className="fx-num">
                    {int(m.totals.kcal)} {t('kcal')}
                  </em>
                </div>
              ) : (
                <div className="fx-meal is-plan" key={`p${i}`}>
                  <span className="fx-meal-t">
                    <b>{shortNames(m.items, lang)}</b>
                    <small>{props.times?.[i] ? `${props.times[i]}  ` : null}{t('planLine', { slot: t(m.slot), kcal: int(m.totals.kcal), p: int(m.totals.protein) })}</small>
                  </span>
                  <button type="button" className="fx-swap" onClick={() => props.onSwap(i)}>
                    <Icon name="swap" size={16} />
                    {t('swap')}
                  </button>
                </div>
              ),
            )
          : null}
        {!plan && props.planError ? (
          <div className="fx-fail" role="alert">
            <b>{t('planFailed')}</b>
            <span>{props.planError}</span>
            <button type="button" className="fx-pill is-ghost" onClick={props.onRetryPlan}>
              {t('retry')}
            </button>
          </div>
        ) : null}
      </section>

      {props.middle}

      <nav className="fx-links" aria-label={t('title')}>
        <button type="button" onClick={() => props.onOpen('plan')}>
          <Icon name="list" size={20} />
          {t('dayPlan')}
        </button>
        <button type="button" onClick={() => props.onOpen('week')}>
          <Icon name="calendar" size={20} />
          {t('weekPlan')}
        </button>
        <button type="button" onClick={() => props.onOpen('setup')}>
          <Icon name="user" size={20} />
          {t('profile')}
        </button>
      </nav>

      {props.bottom}

      <Warnings items={props.warnings} title={t('warnings')} />

      <footer className="fx-disc">
        <b>{t('guidance')}</b>
        <p>{t('disclaimer')}</p>
      </footer>
    </div>
  )
}

function foodNameOfEntry(e: LogEntry, lang: Parameters<typeof foodName>[1]): string {
  const f = FOODS.find((x) => x.id === e.foodId)
  return f ? foodName(f, lang) : e.name
}
