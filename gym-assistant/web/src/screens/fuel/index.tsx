import { AnimatePresence } from 'motion/react'
import { useCallback, useEffect, useMemo, useState } from 'react'
import type { Food, Profile } from '../../contracts/nutrition'
import { navigate, pushOverlay } from '../../app/router'
import { bridge } from '../../native/bridge'
import { addEntry, DISCLAIMER, dayTotals, FOODS, mealPlan, swap, targets as computeTargets, weekPlan } from '../../nutrition'
import type { DayPlan, MealSlot, Region } from '../../nutrition'
import { clock } from '../../diet/fasting'
import { diet as dietStore, type Diet, weigh } from '../../diet/store'
import { type DietDay, plateFor, useDietDay, weekPlates } from '../../diet/today'
import { dietWords } from '../../diet/words'
import './fuel.css'
import './diet/diet.css'
import { DayHero, Offer, ProgrammeFoot, WeekBars, WeightBlock } from './diet/DietHome'
import { DietSetup } from './diet/DietSetup'
import { NutrientsView, Skyline, useRows } from './diet/Nutrients'
import { SupplementsView } from './diet/Supplements'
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

/** What a plan of the programme depends on. The calories only in steps, so that a short walk does not turn the menu over. */
const planKey = (x: DietDay, day: string): string => [day, x.diet.style, x.diet.pattern, x.today.low, x.profile.diet, x.profile.avoid.join(), x.profile.mealsPerDay, Math.round(x.today.kcal / 80)].join('|')

const NOBODY: Profile = { sex: 'male', age: 30, heightCm: 175, weightKg: 75, activity: 'light', trainingDays: 3, goal: 'maintain', pace: 'normal', diet: 'none', avoid: [], mealsPerDay: 4 }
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
  // the phone's back button closes a page of this tab before it leaves the tab
  const inside = view !== 'home' && !!s.profile
  useEffect(() => (inside ? pushOverlay(() => setView('home')) : undefined), [inside])

  const today = dateKey(new Date())
  const day = s.logs[today] ?? NO_LOG
  const totals = useMemo(() => dayTotals(day.entries), [day.entries])
  const x = useDietDay(s.profile)
  const base = useMemo(() => {
    if (!s.profile) return null
    const r = computeTargets(s.profile)
    return r.ok ? r.value : null
  }, [s.profile])
  // while a programme runs, the day's training decides the numbers
  const tg = useMemo(() => (x && base ? { ...x.targets, calories: x.today.kcal, protein: x.today.protein, carbs: x.today.carbs, fat: x.today.fat, waterLitres: x.today.water, warnings: x.targets.warnings } : base), [x, base])
  const key = x ? planKey(x, today) : null
  const started = day.done.length > 0
  useEffect(() => {
    if (!x || !key || s.planFor === key) return
    // a plan already begun today stays, unless it is from another day
    if (started && s.plan && s.planFor?.startsWith(today)) return
    const seed = Math.floor(x.today.at / 86_400_000) % 9973
    const plan = plateFor(x, seed, s.region)
    setPlanError(null)
    setS((p) => ({ ...p, seed, plan: plan ?? p.plan, planFor: key }))
  }, [x, key, s.planFor, s.region, s.plan, started, today])
  const week = useMemo(() => {
    if (view !== 'week' || !s.profile) return null
    if (x) return weekPlates(x, s.plan, s.region)
    const r = weekPlan(s.profile, FOODS, { seed: s.seed, region: s.region })
    return r.ok ? r.value : null
  }, [view, s.profile, s.seed, s.region, x, s.plan])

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
    if (x) {
      const plan = plateFor(x, seed, s.region)
      setS((p) => ({ ...p, seed, plan: plan ?? p.plan }))
      patchDay((d) => ({ ...d, done: [] }))
      return
    }
    const b = build(s.profile, s.region, seed)
    setPlanError(b.error)
    setS((p) => ({ ...p, seed, plan: b.plan ?? p.plan }))
    patchDay((d) => ({ ...d, done: [] }))
  }

  const setDiet = (f: (d: Diet) => Diet): void => dietStore.set((d) => (d ? f(d) : d))
  const startDiet = (profile: Profile, d: Diet): void => {
    dietStore.set(d)
    setS((p) => ({ ...p, profile, plan: null, planFor: undefined }))
    setView('home')
  }
  const onWeigh = (kg: number): void => {
    save(s)
    weigh(kg)
    const f = load()
    setS((p) => ({ ...p, profile: f.profile }))
  }
  const endDiet = (): void => {
    dietStore.set(null)
    if (s.profile) { const b = build(s.profile, s.region, 1); setPlanError(b.error); setS((p) => ({ ...p, seed: 1, plan: b.plan, planFor: undefined })) }
  }
  const { list } = useRows(s.profile ?? NOBODY, tg?.calories ?? 2000, s.plan, s.logs, 'plan')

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
  } else if (view === 'programme') {
    body = <DietSetup key="programme" profile={s.profile} current={x?.diet ?? null} onDone={startDiet} onCancel={() => setView('home')} />
  } else {
    const d = dietWords(lang)
    const covered = list.filter((r) => r.state === 'enough').length, wants = list.filter((r) => !['sodium', 'sugars', 'saturated'].includes(r.id)).length
    body = (
      <>
        <Home
          top={x ? <DayHero x={x} onMove={(open_) => setDiet((q) => ({ ...q, open: open_ }))} /> : <Offer onOpen={() => open('programme')} />}
          times={x ? x.meals.map((m) => clock(m.at)) : undefined}
          middle={
            <>
              {x ? <WeekBars x={x} /> : null}
              {x ? <WeightBlock x={x} onWeigh={onWeigh} onApply={(by) => setDiet((q) => ({ ...q, shift: Math.max(-400, Math.min(400, q.shift + by)), shiftAt: Date.now() }))} /> : null}
              <div className="dt-rows">
                <button type="button" className="dt-row" onClick={() => open('nutrients')}>
                  <span><b>{d('v_title')}</b><small>{d('v_covered', { n: covered, m: wants })}</small></span>
                  <Skyline list={list} />
                  <Icon name="chevron" size={18} />
                </button>
                <button type="button" className="dt-row" onClick={() => open('supplements')}>
                  <span><b>{d('x_title')}</b><small>{d('x_sub')}</small></span>
                  <span />
                  <Icon name="chevron" size={18} />
                </button>
              </div>
            </>
          }
          bottom={x ? <ProgrammeFoot x={x} onChange={() => open('programme')} onEnd={endDiet} /> : null}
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
          {bridge.lensReady() ? (
            <button type="button" className="fx-pill is-primary fx-photo" onClick={() => navigate('/fuel/photo')}>
              <Icon name="camera" size={22} />
              <span>{ctx.t('photo')}</span>
            </button>
          ) : null}
          <button type="button" className="fx-pill is-ghost fx-type" onClick={() => open('log')}>
            {ctx.t('typeIt')}
          </button>
        </div>
        <AnimatePresence>
          {view === 'plan' && s.plan ? (
            <PlanView key="plan" plan={s.plan} targets={tg} done={day.done} onSwap={doSwap} onRegenerate={regenerate} onLogMeal={logMeal} onBack={() => setView('home')} />
          ) : null}
          {view === 'week' && week ? <WeekView key="week" week={week} targets={tg} current={s.plan} onUse={(d) => { setS((p) => ({ ...p, plan: d })); patchDay((x) => ({ ...x, done: [] })); setView('home') }} onBack={() => setView('home')} /> : null}
          {view === 'nutrients' ? <NutrientsView key="nutrients" profile={s.profile} kcal={tg.calories} plan={s.plan} logs={s.logs} onBack={() => setView('home')} /> : null}
          {view === 'supplements' ? <SupplementsView key="supplements" profile={s.profile} plan={s.plan} list={list} diet={x?.diet ?? null} onBack={() => setView('home')} /> : null}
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
