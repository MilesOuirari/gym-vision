/**
 * Today, solved by the coach: the one thing that comes next, with one button and the reason for it.
 * Under it the rest of the day and the week. Anything else is said to the coach.
 */
import { AnimatePresence, motion } from 'motion/react'
import { useEffect, useMemo, useState } from 'react'
import { ACTIVITIES } from '../../cardio/plan'
import { navigate } from '../../app/router'
import { useReducedMotion, useSettings } from '../../app/settings'
import type { MuscleId } from '../../contracts/body'
import { clock } from '../../diet/fasting'
import { useDiet, weigh } from '../../diet/store'
import { useI18n } from '../../i18n'
import { bridge } from '../../native/bridge'
import { FOODS } from '../../nutrition'
import { ready } from '../../person/begin'
import { addDays, dayStart } from '../../person/log'
import { eat, foodOf } from '../../person/plate'
import { type DayStep, SHORT, skip, solve, type StepKind, useSkipped } from '../../person/solve'
import { checkIn, type Mark, planWeek, readiness, setOwn, useCheckIn } from '../../person/week'
import { useToday } from '../../person/use'
import { type P, usePersonWords } from '../../person/words'
import { heatOf } from '../../session/build'
import { wordsIn } from '../../train/words'
import { BodyStage } from '../../ui/BodyStage'
import { GhostButton, Pill, RoundButton } from '../../ui/controls'
import { Icon, type IconName } from '../../ui/icons'
import { DUR, EASE } from '../../ui/motion'
import { foodName } from '../fuel/logic'
import { makeT } from '../fuel/strings'
import { whyText } from './names'
import { Dial, focusName, Picture, placeName } from './parts'
import '../../styles/person.css'

const focusFor = (rtl: boolean) => ({ center: [rtl ? 0.3 : -0.3, 0.93, 0] as const, size: [1.45, 1.92, 0.5] as const })

export function useDayName(): (at: number, style?: 'short' | 'long' | 'narrow') => string {
  const { lang } = useI18n()
  return (at, style = 'short') => new Intl.DateTimeFormat(lang === 'ar' ? 'ar-TN-u-nu-latn' : lang, { weekday: style }).format(at)
}

/** Why it is this session, where that says more than the hour. */
const TELLS: ReadonlyArray<string> = ['missed', 'fresh', 'less', 'light', 'lighter_week', 'care', 'sore', 'behind', 'first', 'yours']
const ICONS: Record<StepKind, IconName> = { weigh: 'scales', meal: 'fuel', train: 'body', rest: 'turn', sleep: 'moon' }

/** The next step fills the screen; under it the rest of the day. Whatever does not fit is said to the coach. */
export function CoachToday() {
  const p = usePersonWords()
  const { t, lang, rtl } = useI18n()
  const { units } = useSettings()
  const reduced = useReducedMotion()
  const today = useToday()
  const { person, week, session, cardio, lasts } = today
  const day = week.today
  const programme = useDiet()
  const [turn, setTurn] = useState(0)
  const [minute, setMinute] = useState(() => Math.floor(Date.now() / 60_000))
  useEffect(() => { const id = window.setInterval(() => setMinute(Math.floor(Date.now() / 60_000)), 20_000); return () => window.clearInterval(id) }, [])
  // eslint-disable-next-line react-hooks/exhaustive-deps -- the food tab's store has no listeners: `turn` counts what was logged here
  const food = useMemo(() => foodOf(today), [today, turn, programme])
  const skipped = useSkipped()
  // eslint-disable-next-line react-hooks/exhaustive-deps -- `minute` is the clock
  const solved = useMemo(() => solve(today, food, skipped), [today, food, skipped, minute])
  const [picked, setPicked] = useState<string | null>(null)
  const step = solved.steps.find((s) => s.id === picked && s.state !== 'done') ?? solved.next
  const [kg, setKg] = useState(person.basics.weightKg)
  const fuel = makeT(lang)

  const focus = useMemo(() => focusFor(rtl), [rtl])
  const heat = useMemo((): Partial<Record<MuscleId, number>> => {
    if (session) return heatOf(session.steps)
    if (cardio) return Object.fromEntries(ACTIVITIES[cardio.activity].main.map((m, i) => [m, 1 - i * 0.25]))
    if (day.done.length) return heatOf(day.done.flatMap((e) => e.items.map((x) => ({ id: x.id, sets: x.sets.length }))))
    return {}
  }, [session, cardio, day.done])
  const now = new Date()
  const hour = now.getHours()
  const greet = hour < 5 ? 'greet_night' : hour < 12 ? 'greet_morning' : hour < 18 ? 'greet_afternoon' : 'greet_evening'
  const date = new Intl.DateTimeFormat(lang === 'ar' ? 'ar-TN-u-nu-latn' : lang, { weekday: 'long', day: 'numeric', month: 'long' }).format(now)
  const trainAt = clock(solved.steps.find((s) => s.kind === 'train')?.at ?? 1080)
  const meal = step.meal === undefined ? undefined : food?.plates.find((x) => x.index === step.meal)?.meal
  const tomorrow = addDays(dayStart(now.getTime()), 1)
  const next = planWeek(person, today.log, tomorrow).today.focus

  const nameOf = (s: DayStep): string => s.kind === 'meal' ? fuel(food!.plates.find((x) => x.index === s.meal)!.meal.slot) : s.kind === 'train' ? (day.focus && day.status !== 'done' ? focusName(p, day.focus) : p('today_done')) : p(s.kind === 'weigh' ? 's_weigh' : s.kind === 'sleep' ? 's_sleep' : 'today_rest')
  const title = nameOf(step)
  const planned = day.why.find((w) => TELLS.includes(w.k))
  const off = day.why.find((w) => w.k === 'off')
  const why = step.kind === 'train' && planned && !step.short ? whyText(p, planned, lang)
    : step.kind === 'rest' && off ? whyText(p, off, lang)
    : p(`w_${step.why}`, { time: step.kind === 'meal' && step.why === 'meal_soon' ? clock(step.at) : trainAt, n: SHORT, kcal: Math.round(meal?.totals.kcal ?? 0), p: Math.round(meal?.totals.protein ?? 0) })
  const start = (): void => { if (step.short) setOwn({ minutes: step.short }); const to = ready(step.short ? undefined : today); if (to) navigate(to) }
  const after = (): void => { setPicked(null); setTurn((n) => n + 1) }
  const later = (): void => { skip(step.id); setPicked(null) }
  const fade = (delay: number) => ({ initial: reduced ? { opacity: 0 } : { opacity: 0, y: 12 }, animate: { opacity: 1, y: 0 }, transition: { duration: DUR.sheet, ease: EASE.out, delay } })

  return (
    <main className="screen has-tabs today coach" aria-labelledby="today-title">
      <header className="today-head pad">
        <motion.div {...fade(0)}><div className="lab">{date}</div><h1 className="greet">{person.name ? p('hello_name', { name: person.name }) : t(greet)}</h1></motion.div>
        <div className="today-tools">
          <RoundButton label={p('profile')} onClick={() => navigate('/profile')} style={{ width: 48, height: 48 }}><Icon name="user" /></RoundButton>
        </div>
      </header>

      <section className="hero">
        <BodyStage className="hero-stage" heat={heat} yaw={rtl ? 14 : -14} sweep drift focus={focus} elevation={6} reduced={reduced} label={title} />
        <AnimatePresence mode="wait" initial={false}>
          <motion.div key={step.id} className="plan-title" {...fade(0.06)} exit={{ opacity: 0, transition: { duration: 0.1 } }}>
            <h2 id="today-title" className={`disp-xl ${title.length > 11 ? 'long' : ''}`}>{title}</h2>
            {step.kind === 'train' && day.place && <p>{p('meta', { min: step.short ?? lasts, place: placeName(p, day.place) })}</p>}
            {meal && <p>{p('w_meal_time', { kcal: Math.round(meal.totals.kcal), p: Math.round(meal.totals.protein) })}</p>}
            {meal && <ul className="step-food">{meal.items.map((x) => <li key={x.foodId}>{foodName(FOODS.find((f) => f.id === x.foodId)!, lang).split(/[,،(]/)[0]} <span className="num">{Math.round(x.grams)} {lang === 'ar' ? 'غ' : 'g'}</span></li>)}</ul>}
            {step.why !== 'meal_time' && <p className="coach-why">{why}</p>}
            {step.kind === 'sleep' && <p className="coach-why">{next ? p('do_tomorrow', { x: focusName(p, next) }) : p('tomorrow_free')}</p>}
          </motion.div>
        </AnimatePresence>
      </section>

      <div className="pad start-wrap coach-go">
        {step.kind === 'weigh' && <div className="step-weigh"><Dial label={p('weight')} value={units === 'kg' ? kg : Math.round(kg / LB)} min={units === 'kg' ? 40 : 88} max={units === 'kg' ? 160 : 352} step={units === 'kg' ? 0.1 : 1} text={<>{units === 'kg' ? kg.toFixed(1) : Math.round(kg / LB)}<small>{t(units)}</small></>} onChange={(n) => setKg(units === 'kg' ? Math.round(n * 10) / 10 : n * LB)} /></div>}
        {step.kind === 'train' && <><Pill onClick={start}>{step.short ? p('do_short', { n: step.short }) : p('start')}</Pill><button type="button" className="link" onClick={() => navigate('/ask')}>{p('do_change')}</button></>}
        {step.kind === 'meal' && <><Pill onClick={() => { eat(step.meal!); bridge.haptic('success'); after() }}>{p('do_eaten')}</Pill>{bridge.lensReady() && <GhostButton className="with-icon" onClick={() => navigate('/fuel/photo')}><Icon name="cam" />{fuel('photo')}</GhostButton>}<div className="step-two"><button type="button" className="link" onClick={() => navigate('/fuel')}>{p('do_other')}</button><button type="button" className="link" onClick={later}>{p('do_later')}</button></div></>}
        {step.kind === 'weigh' && <><Pill onClick={() => { weigh(kg); bridge.haptic('success'); after() }}>{p('save')}</Pill><button type="button" className="link" onClick={later}>{p('do_later')}</button></>}
        {step.kind === 'rest' && <GhostButton onClick={() => navigate('/ask')}>{p('do_train')}</GhostButton>}
      </div>

      {day.focus && day.status !== 'done' && <Feel p={p} />}

      <section className="pad dline">
        <h3>{p('your_day')}</h3>
        <ol>
          {solved.steps.map((s) => (
            <li key={s.id} data-s={s.state} data-on={s.id === step.id || undefined}>
              <button type="button" disabled={s.state === 'done'} aria-current={s.id === step.id ? 'step' : undefined} onClick={() => setPicked(s.id)}>
                <time className="num ltr">{s.kind === 'rest' ? '' : clock(s.at)}</time>
                <i><Icon name={s.state === 'done' && s.kind !== 'rest' ? 'check' : ICONS[s.kind]} /></i>
                <b>{nameOf(s)}</b>
                <small>{s.kind === 'train' && s.state !== 'done' ? p('n_min', { n: s.short ?? lasts }) : s.kind === 'meal' ? `${Math.round(food!.plates.find((x) => x.index === s.meal)!.meal.totals.kcal)} kcal` : ''}</small>
              </button>
            </li>
          ))}
        </ol>
        {!food && <button type="button" className="row coach-cam" onClick={() => navigate('/profile/setup/food')}><Icon name="fuel" /><span><b>{p('food_ask')}</b><small>{p('food_ask_sub')}</small></span><Icon name="fwd" className="flip-rtl chev" /></button>}
      </section>

      <WeekStrip onOpen={() => navigate('/week')} />
    </main>
  )
}
const LB = 0.45359237

/** One tap instead of three questions: how today feels decides how much is trained. */
function Feel({ p }: { p: P }) {
  const known = useCheckIn()
  const at = known ? readiness(known) : null
  const set = (v: Mark): void => { checkIn.set({ day: dayStart(Date.now()), sleep: v, energy: v, sore: v }); bridge.haptic('tick') }
  const value = known?.energy
  return (
    <section className="pad feel">
      <div role="radiogroup" aria-label={p('feel_ask')}>
        <span>{p('feel_ask')}</span>
        {([3, 2, 1] as const).map((v) => <button key={v} type="button" role="radio" aria-checked={value === v} onClick={() => set(v)}>{p(`feel_${v}`)}</button>)}
      </div>
      {at && <p role="status">{p(`ci_${at}`)}{value === 1 && <button type="button" className="link" onClick={() => navigate('/ask')}>{p('feel_tell')}</button>}</p>}
    </section>
  )
}

/** Before the questions: what the coach is, and every way to train without one. */
export function CoachIntro() {
  const p = usePersonWords()
  const { t, lang, rtl } = useI18n()
  const w = wordsIn(lang)
  const reduced = useReducedMotion()
  const focus = useMemo(() => focusFor(rtl), [rtl])
  const [i, setI] = useState(0)
  // The figure shows what a week can hold, one day after another.
  useEffect(() => { if (reduced) return; const id = window.setInterval(() => setI((n) => (n + 1) % INTRO.length), 3200); return () => window.clearInterval(id) }, [reduced])
  return (
    <main className="screen has-tabs today coach intro" aria-labelledby="today-title">
      <header className="today-head pad"><div /><div className="today-tools"><RoundButton label={t('settings')} onClick={() => navigate('/settings')} style={{ width: 48, height: 48 }}><Icon name="gear" /></RoundButton></div></header>
      <section className="hero">
        <BodyStage className="hero-stage" heat={INTRO[i]} yaw={(rtl ? 14 : -14) + (i === 1 ? 150 : 0)} sweep drift focus={focus} elevation={6} reduced={reduced} label={p('intro_title')} />
        <div className="plan-title"><h1 id="today-title" className="disp-xl long">{p('intro_title')}</h1><p>{p('intro_text')}</p></div>
      </section>
      <div className="pad start-wrap coach-go"><Pill onClick={() => navigate('/profile/setup')}>{p('intro_go')}</Pill></div>
      <div className="pad coach-more">
        <button type="button" className="row coach-cam" onClick={() => navigate('/train')}><Icon name="body" /><span><b>{w('title')}</b><small>{w('first_workout_sub')}</small></span><Icon name="fwd" className="flip-rtl chev" /></button>
      </div>
    </main>
  )
}
const INTRO: ReadonlyArray<Partial<Record<MuscleId, number>>> = [
  { chest: 1, front_delts: 0.8, triceps: 0.7, abs: 0.4 }, { lats: 1, mid_back: 0.8, biceps: 0.6, rear_delts: 0.6 }, { quads: 1, glutes: 0.8, calves: 0.6, hamstrings: 0.6 },
]

export function Ways() {
  const p = usePersonWords()
  const all = [['way_gym', 'leg_press_horizontal', '/gym-training'], ['way_calisthenics', 'pull_up', '/calisthenics'], ['way_home', 'push_up', '/home-training'], ['way_cardio', 'run', '/cardio']] as const
  return (
    <ul className="ways-row">
      {all.map(([k, pic, to]) => (
        <li key={k}><motion.button type="button" whileTap={{ scale: 0.95 }} transition={{ duration: DUR.tap }} onClick={() => navigate(to)}><Picture id={pic} size={104} /><b>{p(k)}</b></motion.button></li>
      ))}
    </ul>
  )
}

export function WeekStrip({ onOpen }: { onOpen?: () => void }) {
  const p = usePersonWords()
  const { week } = useToday()
  const name = useDayName()
  const planned = week.needs.length
  const did = week.days.reduce((n, d) => n + d.done.length, 0)
  return (
    <section className="pad wstrip-wrap">
      <button type="button" className="wstrip-head" onClick={onOpen}><h3>{p('week')}</h3><span className="num">{p('week_days', { n: did, total: Math.max(planned, did) })}</span><Icon name="fwd" className="flip-rtl chev" /></button>
      <ol className="wstrip">
        {week.days.map((d) => (
          <li key={d.at} data-s={d.status} data-on={d.focus && d.status !== 'done' ? '' : undefined}>
            <small>{name(d.at)}</small>
            <i>{d.status === 'done' ? <Icon name="check" /> : d.focus ? <Icon name={d.focus.startsWith('cardio') ? 'motion' : d.focus === 'light' ? 'turn' : 'body'} /> : null}</i>
          </li>
        ))}
      </ol>
    </section>
  )
}
