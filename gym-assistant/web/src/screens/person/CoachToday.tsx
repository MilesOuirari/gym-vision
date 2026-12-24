/**
 * Today, by the coach: the body with what it will do today, one button, and the reason. Below it
 * how you are, your week, and the four ways to train something else.
 */
import { AnimatePresence, motion } from 'motion/react'
import { useEffect, useMemo, useState } from 'react'
import { cardioPlan } from '../../cardio/current'
import { ACTIVITIES } from '../../cardio/plan'
import { navigate } from '../../app/router'
import { useReducedMotion } from '../../app/settings'
import type { MuscleId } from '../../contracts/body'
import { useI18n } from '../../i18n'
import { useAskWords } from '../../know/askWords'
import { useLiveWords } from '../../live/words'
import { bridge } from '../../native/bridge'
import { type CheckIn, checkIn, type DayFocus, type Mark, own, readiness, setOwn, useCheckIn } from '../../person/week'
import { dayStart } from '../../person/log'
import type { Place } from '../../person/person'
import { useToday } from '../../person/use'
import { type P, usePersonWords } from '../../person/words'
import { current } from '../../session/current'
import { heatOf } from '../../session/build'
import { wordsIn } from '../../train/words'
import { BodyStage } from '../../ui/BodyStage'
import { GhostButton, Pill, RoundButton } from '../../ui/controls'
import { Icon } from '../../ui/icons'
import { DUR, EASE } from '../../ui/motion'
import { Sheet } from '../../ui/Sheet'
import { FoodLine } from './FoodLine'
import { whyText } from './names'
import { Dial, focusName, Pick, Picture, placeName } from './parts'
import { Tell } from './Tell'
import '../../styles/person.css'

const focusFor = (rtl: boolean) => ({ center: [rtl ? 0.3 : -0.3, 0.93, 0] as const, size: [1.45, 1.92, 0.5] as const })

export function useDayName(): (at: number, style?: 'short' | 'long' | 'narrow') => string {
  const { lang } = useI18n()
  return (at, style = 'short') => new Intl.DateTimeFormat(lang === 'ar' ? 'ar-TN-u-nu-latn' : lang, { weekday: style }).format(at)
}

export function CoachToday() {
  const p = usePersonWords()
  const { t, lang, rtl } = useI18n()
  const reduced = useReducedMotion()
  const today = useToday()
  const { person, week, session, cardio, minutes, lasts } = today
  const live = useLiveWords()
  const ask = useAskWords()
  const mind = useMemo(() => bridge.thinkState(), [])
  const day = week.today
  const [changing, setChanging] = useState(false)
  const [telling, setTelling] = useState(false)
  const focus = useMemo(() => focusFor(rtl), [rtl])
  const heat = useMemo((): Partial<Record<MuscleId, number>> => {
    if (session) return heatOf(session.steps)
    if (cardio) return Object.fromEntries(ACTIVITIES[cardio.activity].main.map((m, i) => [m, 1 - i * 0.25]))
    if (day.done.length) return heatOf(day.done.flatMap((e) => e.items.map((x) => ({ id: x.id, sets: x.sets.length }))))
    return {}
  }, [session, cardio, day.done])
  const now = new Date()
  const hour = now.getHours()
  const greet = hour < 5 ? 'greet_night' : hour < 12 ? 'greet_morning' : hour < 18 ? 'greet_afternoon' : hour < 23 ? 'greet_evening' : 'greet_night'
  const date = new Intl.DateTimeFormat(lang === 'ar' ? 'ar-TN-u-nu-latn' : lang, { weekday: 'long', day: 'numeric', month: 'long' }).format(now)
  const done = day.status === 'done'
  const title = done ? p('today_done') : day.focus ? focusName(p, day.focus) : p('today_rest')
  const sum = day.done.reduce((a, e) => ({ min: a.min + Math.round(e.minutes), kcal: a.kcal + e.kcal }), { min: 0, kcal: 0 })
  const start = (): void => {
    if (session) { current.set(session); navigate('/session') }
    else if (cardio) { cardioPlan.set(cardio); navigate('/cardio/go') }
  }
  const fade = (delay: number) => ({ initial: reduced ? { opacity: 0 } : { opacity: 0, y: 12 }, animate: { opacity: 1, y: 0 }, transition: { duration: DUR.sheet, ease: EASE.out, delay } })
  const why = day.why.filter((w) => w.k !== 'done')

  return (
    <main className="screen has-tabs today coach" aria-labelledby="today-title">
      <header className="today-head pad">
        <motion.div {...fade(0)}><div className="lab">{date}</div><h1 className="greet">{person.name ? p('hello_name', { name: person.name }) : t(greet)}</h1></motion.div>
        <div className="today-tools">
          <RoundButton label={p('tell')} onClick={() => (mind === 'ready' ? navigate('/ask') : setTelling(true))} style={{ width: 48, height: 48 }}><Icon name="mic" /></RoundButton>
          <RoundButton label={p('profile')} onClick={() => navigate('/profile')} style={{ width: 48, height: 48 }}><Icon name="body" /></RoundButton>
        </div>
      </header>

      <section className="hero">
        <BodyStage className="hero-stage" heat={heat} yaw={rtl ? 14 : -14} sweep drift focus={focus} elevation={6} reduced={reduced} label={title} />
        <AnimatePresence mode="wait" initial={false}>
          <motion.div key={title} className="plan-title" {...fade(0.06)} exit={{ opacity: 0, transition: { duration: 0.1 } }}>
            <h2 id="today-title" className={`disp-xl ${title.length > 11 ? 'long' : ''}`}>{title}</h2>
            {day.focus && !done && day.place && <p>{p('meta', { min: lasts, place: placeName(p, day.place) })}</p>}
            {(done || !day.focus) && <p className="coach-short">{done ? p('today_done_text', sum) : p('today_rest_text')}</p>}
            {why.length > 0 && day.focus && !done && <p className="coach-why">{whyText(p, why[0], lang)}</p>}
          </motion.div>
        </AnimatePresence>
      </section>

      <div className="pad start-wrap coach-go">
        {day.focus && !done
          ? <><Pill onClick={start}>{p('start')}</Pill><button type="button" className="link" onClick={() => setChanging(true)}>{p('change_today')}</button></>
          : <GhostButton onClick={() => setChanging(true)}>{p('train_anyway')}</GhostButton>}
      </div>

      <FoodLine />

      {!done && day.focus && <CheckInRow p={p} />}

      {mind !== 'impossible' && <div className="pad"><button type="button" className="row coach-cam" onClick={() => navigate('/ask')}><Icon name="body" /><span><b>{ask('title')}</b><small>{ask(mind === 'ready' ? 'row' : 'row_get')}</small></span><Icon name="fwd" className="flip-rtl chev" /></button></div>}
      {bridge.livePossible() && <div className="pad"><button type="button" className="row coach-cam" onClick={() => navigate('/live')}><Icon name="mic" /><span><b>{live('title')}</b><small>{live('row')}</small></span><Icon name="fwd" className="flip-rtl chev" /></button></div>}

      <WeekStrip onOpen={() => navigate('/week')} />

      <section className="pad pways" aria-label={p('ways')}><h3>{p('ways')}</h3><Ways /></section>

      <div className="pad"><button type="button" className="row coach-cam" onClick={() => navigate('/camera-plan')}><Icon name="cam" /><b>{p('m_camera')}</b><Icon name="fwd" className="flip-rtl chev" /></button></div>

      <Sheet open={changing} onClose={() => setChanging(false)} title={p('change_today')}>
        <Change p={p} minutes={minutes} focus={day.focus} place={day.place ?? person.places[0]} onClose={() => setChanging(false)} />
      </Sheet>
      <Sheet open={telling} onClose={() => setTelling(false)} title={p('tell')}><Tell onClose={() => setTelling(false)} /></Sheet>
    </main>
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
      <section className="pad pways" aria-label={p('ways')}><h3>{p('ways')}</h3><Ways /></section>
      <div className="pad coach-more">
        <button type="button" className="row coach-cam" onClick={() => navigate('/train')}><Icon name="body" /><span><b>{w('title')}</b><small>{w('first_workout_sub')}</small></span><Icon name="fwd" className="flip-rtl chev" /></button>
        <button type="button" className="row coach-cam" onClick={() => navigate('/camera-plan')}><Icon name="cam" /><b>{p('m_camera')}</b><Icon name="fwd" className="flip-rtl chev" /></button>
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

function CheckInRow({ p }: { p: P }) {
  const known = useCheckIn()
  const [open, setOpen] = useState(false)
  const [draft, setDraft] = useState<Partial<CheckIn>>({})
  const set = (k: 'sleep' | 'energy' | 'sore', v: Mark): void => {
    const next = { ...(known ?? {}), ...draft, [k]: v }
    setDraft(next)
    if (next.sleep && next.energy && next.sore) checkIn.set({ day: dayStart(Date.now()), sleep: next.sleep, energy: next.energy, sore: next.sore })
  }
  const at = { ...known, ...draft }
  if (known && !open) return <div className="pad checkin-done"><p><Icon name="check" />{p(`ci_${readiness(known)}`)}</p><button type="button" className="link" onClick={() => setOpen(true)}>{p('edit')}</button></div>
  return (
    <section className="pad checkin">
      <h3>{p('checkin')}</h3>
      {(['sleep', 'energy', 'sore'] as const).map((k) => (
        <div key={k} role="radiogroup" aria-label={p(`ci_${k}`)}>
          <span>{p(`ci_${k}`)}</span>
          {([1, 2, 3] as const).map((v) => <button key={v} type="button" role="radio" aria-checked={at[k] === v} onClick={() => { set(k, v); if (open && k === 'sore') setOpen(false) }}>{p(`ci_${k}_${v}`)}</button>)}
        </div>
      ))}
    </section>
  )
}

function Change({ p, minutes, focus, place, onClose }: { p: P; minutes: number; focus: DayFocus | null; place: Place; onClose: () => void }) {
  const { person } = useToday()
  const [f, setF] = useState<DayFocus>(focus ?? 'full')
  const [x, setX] = useState<Place>(place)
  const [m, setM] = useState(minutes)
  const options: DayFocus[] = ['full', 'upper', 'lower', 'core', ...(person.skill ? ['skill' as const] : []), 'cardio_easy', ...(person.care || person.since === 'new' ? [] : ['cardio_hard' as const]), 'light']
  return (
    <div className="change">
      <Pick label={p('change_what')} value={f} options={options.map((o) => ({ value: o, label: focusName(p, o) }))} onChange={setF} />
      <Pick label={p('change_where')} value={x} options={(['gym', 'home', 'park'] as const).map((o) => ({ value: o, label: placeName(p, o) }))} onChange={setX} />
      <Dial label={p('change_time')} value={m} min={10} max={75} step={5} text={<>{m}<small>{p('unit_min')}</small></>} onChange={setM} />
      <div className="train-two">
        <GhostButton onClick={() => { own.set(null); onClose() }}>{p('back_to_plan')}</GhostButton>
        <Pill small onClick={() => { setOwn({ focus: f, place: x, minutes: m }); onClose() }}>{p('save')}</Pill>
      </div>
    </div>
  )
}
