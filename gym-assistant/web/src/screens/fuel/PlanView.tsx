import { AnimatePresence, motion } from 'motion/react'
import { useState } from 'react'
import type { DayPlan, PlanItem, PlanMeal, Targets } from '../../nutrition'
import { DISCLAIMER, FOODS } from '../../nutrition'
import { dec, foodName, int } from './logic'
import { EASE, Icon, Page, PageHeader, Sheet, Warnings, useFuel } from './parts'

function wasName(item: PlanItem, lang: Parameters<typeof foodName>[1]): string | null {
  const id = item.swappedFrom?.[item.swappedFrom.length - 1]
  const f = id ? FOODS.find((x) => x.id === id) : undefined
  return f ? foodName(f, lang) : null
}

export function ItemRow({ item, onSwap, flash }: { item: PlanItem; onSwap: () => void; flash?: boolean }) {
  const { t, lang, reduce } = useFuel()
  const was = wasName(item, lang)
  return (
    <motion.li
      key={item.foodId}
      className={`fx-item${flash ? ' is-flash' : ''}`}
      initial={reduce ? false : { opacity: 0, y: -8 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: reduce ? 0 : 0.3, ease: EASE }}
    >
      <span className="fx-item-t">
        <b>{foodName(item, lang)}</b>
        <small>
          <bdi className="fx-num">{int(item.grams)} {t('g')}</bdi>
          {item.portionLabel ? ` · ${item.portions === 1 ? item.portionLabel : t('portions', { n: dec(item.portions), label: item.portionLabel })}` : ''}
          {was ? ` · ${t('swappedFrom', { name: was.split(/,|،| \(| \/ /)[0] })}` : ''}
        </small>
      </span>
      <em className="fx-num">{int(item.kcal)}</em>
      <button type="button" className="fx-icon-btn is-line" onClick={onSwap} aria-label={`${t('swapItem')}: ${foodName(item, lang)}`}>
        <Icon name="swap" size={20} />
      </button>
    </motion.li>
  )
}

function Macros({ n }: { n: { protein: number; carbs: number; fat: number } }) {
  const { t } = useFuel()
  return (
    <span className="fx-mline">
      <span>
        {t('protein')} <b className="fx-num">{int(n.protein)}</b>
      </span>
      <span>
        {t('carbs')} <b className="fx-num">{int(n.carbs)}</b>
      </span>
      <span>
        {t('fat')} <b className="fx-num">{int(n.fat)}</b>
      </span>
    </span>
  )
}

export function MealBlock({ meal, index, done, flashKey, onSwap, onLog }: { meal: PlanMeal; index: number; done: boolean; flashKey: string | null; onSwap: (item: number) => void; onLog?: () => void }) {
  const { t } = useFuel()
  return (
    <section className="fx-mealblock" aria-label={t(meal.slot)}>
      <header>
        <h3>{t(meal.slot)}</h3>
        <span className="fx-num">
          {int(meal.totals.kcal)} {t('kcal')}
        </span>
      </header>
      <ul>
        <AnimatePresence initial={false}>
          {meal.items.map((it, i) => (
            <ItemRow key={`${it.foodId}`} item={it} flash={flashKey === `${index}-${i}`} onSwap={() => onSwap(i)} />
          ))}
        </AnimatePresence>
      </ul>
      <footer>
        <Macros n={meal.totals} />
        {onLog ? (
          done ? (
            <span className="fx-done">
              <Icon name="check" size={16} /> {t('logged')}
            </span>
          ) : (
            <button type="button" className="fx-pill is-ghost is-small" onClick={onLog}>
              {t('logMeal')}
            </button>
          )
        ) : null}
      </footer>
    </section>
  )
}

export function PlanView({
  plan,
  targets,
  done,
  onSwap,
  onRegenerate,
  onLogMeal,
  onBack,
}: {
  plan: DayPlan
  targets: Targets
  done: number[]
  onSwap: (meal: number, item: number) => boolean
  onRegenerate: () => void
  onLogMeal: (meal: number) => void
  onBack: () => void
}) {
  const { t } = useFuel()
  const [flash, setFlash] = useState<string | null>(null)
  const [msg, setMsg] = useState<string | null>(null)
  const swap = (m: number, i: number) => {
    const ok = onSwap(m, i)
    setFlash(ok ? `${m}-${i}` : null)
    setMsg(ok ? null : t('noSwap'))
  }
  return (
    <Page label={t('planTitle')}>
      <PageHeader title={t('planTitle')} sub={t('targetLine', { kcal: int(targets.calories), p: int(targets.protein) })} onBack={onBack} />
      <div className="fx-scroll">
        <section className="fx-plan-sum">
          <div>
            <b className="fx-num">{int(plan.totals.kcal)}</b>
            <span>
              {t('planTotal')}, {t('kcal')}
            </span>
          </div>
          <Macros n={plan.totals} />
          <p className={`fx-tol${plan.withinTolerance ? ' is-ok' : ''}`}>
            <Icon name={plan.withinTolerance ? 'check' : 'warn'} size={16} className={plan.withinTolerance ? '' : 'fx-tri'} />
            {plan.withinTolerance ? t('withinTarget') : t('outsideTarget')}
          </p>
        </section>
        {msg ? (
          <p className="fx-err is-bar" role="status">
            <Icon name="diamond" size={16} className="fx-dia" /> {msg}
          </p>
        ) : null}
        {plan.meals.map((m, i) => (
          <MealBlock key={i} meal={m} index={i} done={done.includes(i)} flashKey={flash} onSwap={(it) => swap(i, it)} onLog={() => onLogMeal(i)} />
        ))}
        <button type="button" className="fx-pill is-ghost fx-wide" onClick={onRegenerate}>
          <Icon name="spark" size={18} /> {t('regenerate')}
        </button>
        <Warnings items={plan.warnings.filter((w) => !w.startsWith(DISCLAIMER.slice(0, 40)))} title={t('warnings')} />
        <footer className="fx-disc">
          <b>{t('guidance')}</b>
          <p>{t('disclaimer')}</p>
        </footer>
      </div>
    </Page>
  )
}

/** Opened from the home Swap button: the items of one meal, each with its own swap. */
export function SwapSheet({ plan, meal, onSwap, onClose }: { plan: DayPlan; meal: number | null; onSwap: (meal: number, item: number) => boolean; onClose: () => void }) {
  const { t } = useFuel()
  const [flash, setFlash] = useState<string | null>(null)
  const [msg, setMsg] = useState<string | null>(null)
  const m = meal !== null ? plan.meals[meal] : undefined
  return (
    <Sheet open={meal !== null && !!m} onClose={onClose} title={m ? `${t('swapTitle')}: ${t(m.slot)}` : t('swapTitle')}>
      {m && meal !== null ? (
        <>
          <p className="fx-note">{t('swapHint')}</p>
          <ul className="fx-items">
            {m.items.map((it, i) => (
              <ItemRow
                key={it.foodId}
                item={it}
                flash={flash === `${meal}-${i}`}
                onSwap={() => {
                  const ok = onSwap(meal, i)
                  setFlash(ok ? `${meal}-${i}` : null)
                  setMsg(ok ? null : t('noSwap'))
                }}
              />
            ))}
          </ul>
          {msg ? (
            <p className="fx-err is-bar" role="status">
              <Icon name="diamond" size={16} className="fx-dia" /> {msg}
            </p>
          ) : null}
          <div className="fx-sheet-sum">
            <span className="fx-num">
              {int(m.totals.kcal)} {t('kcal')}
            </span>
            <Macros n={m.totals} />
          </div>
        </>
      ) : null}
    </Sheet>
  )
}
