import { AnimatePresence, motion } from 'motion/react'
import { useState } from 'react'
import { DISCLAIMER } from '../../nutrition'
import type { DayPlan, Targets, WeekPlan } from '../../nutrition'
import { foodName, int, weekdayName } from './logic'
import { EASE, Icon, Page, PageHeader, Warnings, useFuel } from './parts'

export function WeekView({ week, targets, current, onUse, onBack }: { week: WeekPlan; targets: Targets; current: DayPlan | null; onUse: (d: DayPlan) => void; onBack: () => void }) {
  const { t, lang, reduce } = useFuel()
  const [open, setOpen] = useState<number | null>(0)
  const same = (d: DayPlan) => !!current && current.seed === d.seed && current.totals.kcal === d.totals.kcal
  return (
    <Page label={t('weekTitle')}>
      <PageHeader title={t('weekTitle')} sub={t('distinct', { n: week.distinctFoods })} onBack={onBack} />
      <div className="fx-scroll">
        <section className="fx-plan-sum">
          <div>
            <b className="fx-num">{int(week.averages.kcal)}</b>
            <span>
              {t('average')}, {t('kcal')}
            </span>
          </div>
          <span className="fx-mline">
            <span>
              {t('protein')} <b className="fx-num">{int(week.averages.protein)}</b>
            </span>
            <span>
              {t('carbs')} <b className="fx-num">{int(week.averages.carbs)}</b>
            </span>
            <span>
              {t('fat')} <b className="fx-num">{int(week.averages.fat)}</b>
            </span>
          </span>
          <p className="fx-small">{t('targetLine', { kcal: int(targets.calories), p: int(targets.protein) })}</p>
        </section>
        <ul className="fx-days-list">
          {week.days.map((d, i) => {
            const isOpen = open === i
            return (
              <li key={i} className={isOpen ? 'is-open' : ''}>
                <button type="button" className="fx-day-h" aria-expanded={isOpen} onClick={() => setOpen(isOpen ? null : i)}>
                  <span className="fx-day-n">
                    <b>{i === 0 ? t('today') : weekdayName(i, lang)}</b>
                    <small>{d.meals.map((m) => t(m.slot)).filter((s, k, a) => a.indexOf(s) === k).join(' · ')}</small>
                  </span>
                  <span className="fx-day-k fx-num">
                    {int(d.totals.kcal)} <small>{t('kcal')}</small>
                    <br />
                    <small>
                      {t('protein')} {int(d.totals.protein)} {t('g')}
                    </small>
                  </span>
                  <span className="fx-chev" style={{ transform: isOpen ? 'rotate(90deg)' : undefined }}>
                    <Icon name="chevron" size={18} />
                  </span>
                </button>
                <AnimatePresence initial={false}>
                  {isOpen ? (
                    <motion.div className="fx-day-b" initial={reduce ? false : { height: 0, opacity: 0 }} animate={{ height: 'auto', opacity: 1 }} exit={reduce ? { opacity: 0 } : { height: 0, opacity: 0 }} transition={{ duration: reduce ? 0 : 0.38, ease: EASE }}>
                      <div className="fx-day-in">
                        {d.meals.map((m, mi) => (
                          <div key={mi} className="fx-wmeal">
                            <h4>
                              {t(m.slot)} <span className="fx-num">{int(m.totals.kcal)}</span>
                            </h4>
                            <ul>
                              {m.items.map((it) => (
                                <li key={it.foodId}>
                                  <span>{foodName(it, lang)}</span>
                                  <em className="fx-num">
                                    {int(it.grams)} {t('g')}
                                  </em>
                                </li>
                              ))}
                            </ul>
                          </div>
                        ))}
                        <button type="button" className="fx-pill is-ghost fx-wide" disabled={same(d)} onClick={() => onUse(d)}>
                          {same(d) ? (
                            <>
                              <Icon name="check" size={18} /> {t('usingDay')}
                            </>
                          ) : (
                            t('useDay')
                          )}
                        </button>
                      </div>
                    </motion.div>
                  ) : null}
                </AnimatePresence>
              </li>
            )
          })}
        </ul>
        <Warnings items={week.warnings.filter((x) => !x.startsWith(DISCLAIMER.slice(0, 40)))} title={t('warnings')} />
        <footer className="fx-disc">
          <b>{t('guidance')}</b>
          <p>{t('disclaimer')}</p>
        </footer>
      </div>
    </Page>
  )
}
