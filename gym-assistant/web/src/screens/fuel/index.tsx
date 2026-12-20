import { AnimatePresence } from 'motion/react'
import { useCallback, useEffect, useMemo, useState } from 'react'
import type { Food, Profile } from '../../contracts/nutrition'
import { addEntry, DISCLAIMER, dayTotals, FOODS, mealPlan, swap, targets as computeTargets, weekPlan } from '../../nutrition'
import type { DayPlan, MealSlot, Region } from '../../nutrition'
import './fuel.css'
import { Home } from './Home'
import type { View } from './Home'
import { LogView } from './LogView'
import { dateKey } from './logic'
import { FuelCtx, Icon, useMotionOk } from './parts'
import type { Ctx } from './parts'
import { PlanView, SwapSheet } from './PlanView'
import { Setup } from './Setup'
import { currentLang, makeT } from './strings'
import { load, save } from './store'
import type { Stored } from './store'
import { WeekView } from './WeekView'

function build(profile: Profile, region: Region, seed: number): { plan: DayPlan | null; error: string | null } {
  const r = mealPlan(profile, FOODS, { seed, region })
  return r.ok ? { plan: r.value, error: null } : { plan: null, error: r.errors.map((e) => e.message).join(' ') }
}

function initial(): { s: Stored; error: string | null } {
  const s = load()
  if (s.profile && !s.plan) {
    const b = build(s.profile, s.region, s.seed)
    return { s: { ...s, plan: b.plan }, error: b.error }
  }
  return { s, error: null }
}

const NO_LOG = { entries: [], done: [] as number[] }

export function FuelScreen() {
  const ok = useMotionOk()
  const lang = currentLang()
  const ctx = useMemo<Ctx>(() => ({ t: makeT(lang), lang, rtl: lang === 'ar', reduce: !ok }), [lang, ok])
  const [init] = useState(initial)
  const [s, setS] = useState<Stored>(init.s)
  const [planError, setPlanError] = useState<string | null>(init.error)
  const [view, setView] = useState<View>(init.s.profile ? 'home' : 'setup')
  const [swapMeal, setSwapMeal] = useState<number | null>(null)
  const [focusLog, setFocusLog] = useState(false)

  useEffect(() => save(s), [s])

  const today = dateKey(new Date())
  const day = s.logs[today] ?? NO_LOG
  const totals = useMemo(() => dayTotals(day.entries), [day.entries])
  const tg = useMemo(() => {
    if (!s.profile) return null
    const r = computeTargets(s.profile)
    return r.ok ? r.value : null
  }, [s.profile])
  const week = useMemo(() => {
    if (view !== 'week' || !s.profile) return null
    const r = weekPlan(s.profile, FOODS, { seed: s.seed, region: s.region })
    return r.ok ? r.value : null
  }, [view, s.profile, s.seed, s.region])

  const patchDay = useCallback(
    (f: (d: { entries: Stored['logs'][string]['entries']; done: number[] }) => { entries: Stored['logs'][string]['entries']; done: number[] }) =>
      setS((p) => ({ ...p, logs: { ...p.logs, [today]: f(p.logs[today] ?? NO_LOG) } })),
    [today],
  )

  const open = (v: View) => {
    setFocusLog(v === 'log')
    setView(v)
  }

  const finishSetup = (profile: Profile, region: Region) => {
    const b = build(profile, region, 1)
    setPlanError(b.error)
    setS((p) => ({ ...p, profile, region, seed: 1, plan: b.plan, logs: { ...p.logs, [today]: { ...(p.logs[today] ?? NO_LOG), done: [] } } }))
    setView('home')
  }

  const doSwap = (m: number, i: number): boolean => {
    if (!s.plan) return false
    const next = swap(s.plan, m, i, FOODS)
    if (next === s.plan) return false
    setS((p) => ({ ...p, plan: next }))
    return true
  }

  const regenerate = () => {
    if (!s.profile) return
    const seed = s.seed + 1
    const b = build(s.profile, s.region, seed)
    setPlanError(b.error)
    setS((p) => ({ ...p, seed, plan: b.plan ?? p.plan }))
    patchDay((d) => ({ ...d, done: [] }))
  }

  const logMeal = (m: number) => {
    const meal = s.plan?.meals[m]
    if (!meal) return
    const time = new Date().toISOString()
    patchDay((d) => {
      let entries = d.entries
      for (const it of meal.items) {
        const food = FOODS.find((f) => f.id === it.foodId)
        if (food) entries = addEntry(entries, food, it.grams, { meal: meal.slot, time })
      }
      return { entries, done: d.done.includes(m) ? d.done : [...d.done, m] }
    })
  }

  const addFood = (f: Food, grams: number, slot: MealSlot) => patchDay((d) => ({ ...d, entries: addEntry(d.entries, f, grams, { meal: slot, time: new Date().toISOString() }) }))
  const removeEntry = (i: number) => patchDay((d) => ({ ...d, entries: d.entries.filter((_, k) => k !== i) }))

  // The disclaimer has its own block at the foot of every view; the other engine warnings are listed as they are.
  const warnings = useMemo(() => Array.from(new Set([...(tg?.warnings ?? []), ...(s.plan?.warnings ?? [])])).filter((w) => !w.startsWith(DISCLAIMER.slice(0, 40))), [tg, s.plan])

  let body
  if (view === 'setup' || !s.profile || !tg) {
    body = <Setup key="setup" initial={s.profile} region={s.region} editing={!!s.profile} onDone={finishSetup} onCancel={() => setView('home')} />
  } else {
    body = (
      <>
        <Home
          profile={s.profile}
          targets={tg}
          plan={s.plan}
          planError={planError}
          entries={day.entries}
          done={day.done}
          totals={totals}
          warnings={warnings}
          onSwap={setSwapMeal}
          onOpen={open}
          onRetryPlan={regenerate}
        />
        <div className="fx-actions">
          <button type="button" className="fx-pill is-primary fx-photo" disabled aria-disabled="true" aria-describedby="fx-photo-note">
            <Icon name="camera" size={22} />
            <span>{ctx.t('photo')}</span>
            <i className="fx-soon">{ctx.t('coming')}</i>
          </button>
          <span id="fx-photo-note" className="fx-sr">
            {ctx.t('photoNote')}
          </span>
          <button type="button" className="fx-pill is-ghost fx-type" onClick={() => open('log')}>
            {ctx.t('typeIt')}
          </button>
        </div>
        <AnimatePresence>
          {view === 'plan' && s.plan ? (
            <PlanView key="plan" plan={s.plan} targets={tg} done={day.done} onSwap={doSwap} onRegenerate={regenerate} onLogMeal={logMeal} onBack={() => setView('home')} />
          ) : null}
          {view === 'week' && week ? <WeekView key="week" week={week} targets={tg} current={s.plan} onUse={(d) => { setS((p) => ({ ...p, plan: d })); patchDay((x) => ({ ...x, done: [] })); setView('home') }} onBack={() => setView('home')} /> : null}
          {view === 'log' ? <LogView key="log" entries={day.entries} targets={tg} totals={totals} focus={focusLog} onAdd={addFood} onRemove={removeEntry} onBack={() => setView('home')} /> : null}
        </AnimatePresence>
        {s.plan ? <SwapSheet plan={s.plan} meal={swapMeal} onSwap={doSwap} onClose={() => setSwapMeal(null)} /> : null}
      </>
    )
  }

  return (
    <FuelCtx.Provider value={ctx}>
      <div className="fuel" dir={ctx.rtl ? 'rtl' : 'ltr'} lang={lang}>
        {body}
      </div>
    </FuelCtx.Provider>
  )
}

export default FuelScreen
