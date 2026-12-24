/**
 * Leads a cardio session. From across the room, or on the handlebar, two things can be read: how
 * much longer, and how hard. The voice says the rest.
 */
import { AnimatePresence, motion } from 'motion/react'
import { useCallback, useEffect, useReducer, useRef, useState } from 'react'
import { back, navigate, pushOverlay } from '../../app/router'
import { useReducedMotion, useSettings } from '../../app/settings'
import { cardioPlan } from '../../cardio/current'
import { Session } from '../../cardio/engine'
import { type CardioPlan, RUN_STEPS, totalSecs } from '../../cardio/plan'
import { pulseIn, ZONES } from '../../cardio/zones'
import { useI18n } from '../../i18n'
import { preload } from '../../moves/useDemo'
import { bridge, type CoachLink } from '../../native/bridge'
import { note } from '../../person/log'
import { change, usePersonOr } from '../../person/person'
import { type P, cardioSentence, usePersonWords } from '../../person/words'
import type { Feel, Line } from '../../train/engine'
import { memory, useMemory } from '../../train/memory'
import { machineName, sentence } from '../../train/words'
import { GhostButton, Pill, RoundButton } from '../../ui/controls'
import { Icon } from '../../ui/icons'
import { DUR, EASE, SPRING } from '../../ui/motion'
import { Sheet } from '../../ui/Sheet'
import { MoveStage } from '../person/parts'
import { demoOf } from './CardioScreen'
import { type Heard, RunTalk } from './RunTalk'
import { PulseTap } from './PulseTap'
import { ZoneShape } from './ZoneShape'
import '../../styles/person.css'

const clock = (s: number): string => `${Math.floor(s / 60)}:${String(Math.floor(s) % 60).padStart(2, '0')}`

export function CardioGoScreen() {
  const [plan] = useState(() => cardioPlan.get())
  useEffect(() => { if (!plan) navigate('/cardio', { replace: true }) }, [plan])
  return plan ? <Go plan={plan} /> : null
}

function useCardio(plan: CardioPlan) {
  const { lang, units } = useSettings()
  const { voice } = useMemory()
  const [, redraw] = useReducer((n: number) => n + 1, 0)
  const [heard, setHeard] = useState<Heard | null>(null)
  const [listening, setListening] = useState(false)
  const live = useRef({ lang, units, voice, quiet: false, listening: false })
  live.current = { ...live.current, lang, units, voice, listening }
  const [link, setLink] = useState<CoachLink | null>(null)
  const ear = useRef<CoachLink | null>(null)
  const [s] = useState(() => new Session(plan, (line: Line) => {
    const { lang: l, units: u, voice: v, quiet } = live.current
    if (v && !quiet && !live.current.listening) ear.current?.say(cardioSentence(line, l) ?? sentence(line, l, u), l, !!line.cue)
    if (!quiet) bridge.haptic(/^say_\d$/.test(line.key) ? 'tick' : 'success')
  }))
  if (import.meta.env.DEV) (window as unknown as { __cardio: Session }).__cardio = s
  useEffect(() => {
    // The microphone opens only when the coach is tapped.
    const l = bridge.openEars((e) => { if (e.type === 'heard') setHeard({ text: e.text, final: e.final }); else if (e.type === 'mic') setListening(e.state === 'listening') })
    ear.current = l
    setLink(l)
    return () => { l.close(); ear.current = null }
  }, [])
  useEffect(() => {
    let frame = 0, before = performance.now(), version = -1
    const run = (now: number): void => {
      frame = requestAnimationFrame(run)
      const dt = now - before
      before = now
      // After the screen was off, only where we are now is said, not everything that was missed.
      live.current.quiet = dt > 4000
      s.tick(dt)
      live.current.quiet = false
      if (s.version !== version) { version = s.version; redraw() }
    }
    frame = requestAnimationFrame(run)
    return () => cancelAnimationFrame(frame)
  }, [s])
  return { s, redraw, voice, hush: () => ear.current?.hush(), link, heard, listening, speak: (text: string) => { if (live.current.voice) ear.current?.say(text, live.current.lang, true) }, forget: () => { ear.current?.stopListening(); setHeard(null) } }
}

function Go({ plan }: { plan: CardioPlan }) {
  const p = usePersonWords()
  const { lang } = useI18n()
  const reduced = useReducedMotion()
  const person = usePersonOr()
  const { s, redraw, voice, hush, link, heard, listening, speak, forget } = useCardio(plan)
  const [leaving, setLeaving] = useState(false)
  const [tapping, setTapping] = useState(false)
  const [talking, setTalking] = useState(false)
  const closeTalk = (): void => { forget(); setTalking(false); redraw() }
  const openTalk = (): void => { setTalking(true); if (link?.mic === 'device') { hush(); link.listen(lang) } }
  const going = s.state === 'going' || s.state === 'count'
  const now = s.now
  const breath = plan.style === 'circuit' && now.part === 'easy'
  const shown = breath ? s.next?.move ?? demoOf(plan.activity) : now.move ?? (plan.activity === 'run' && (now.zone === 1 || now.part !== 'work') && plan.style === 'walk_run' ? 'walk' : demoOf(plan.activity))
  useEffect(() => { preload(plan.stretches.flatMap((x) => (x.move ? [x.move] : []))); if (plan.activity === 'run') preload(['walk', 'run']) }, [plan])
  useEffect(() => (going && !leaving && !tapping && !talking ? pushOverlay(() => setLeaving(true)) : undefined), [going, leaving, tapping, talking])
  const along = useCallback(() => s.along, [s])
  const [lo, hi] = pulseIn(now.zone, person.basics.age, person.pulse)
  const { n, of } = s.turn
  // While learning to run, the parts are simply called what one does.
  const nameOf = (x: typeof now): string => (x.move && x.part === 'work' ? machineName(x.move, lang) : plan.style === 'walk_run' && (x.part === 'work' || x.part === 'easy') ? p(x.part === 'work' ? 'act_run' : 'act_walk') : p(x.part === 'work' ? (of > 1 ? 'part_work' : 'part_steady') : `part_${x.part}`))
  const title = nameOf(now)
  const next = s.next
  const then = next ? `${nameOf(next)}, ${clock(next.secs)}` : ''

  if (s.state === 'done') return <Done s={s} plan={plan} p={p} />
  const big = s.state === 'count' ? String(Math.ceil(s.left / 1000)) : s.state === 'ready' ? String(Math.round(totalSecs(plan) / 60)) : clock(s.secsLeft)
  return (
    <main className="screen fixed train pgo" data-stage={s.state} data-z={s.state === 'going' ? now.zone : undefined}>
      <div className="bar train-bar">
        <RoundButton label={p('close')} onClick={() => (going ? setLeaving(true) : back())}><Icon name="x" /></RoundButton>
        <h2>{p(`act_${plan.activity}`)}<small>{p(`st_${plan.style}`)}{of > 1 && s.state === 'going' && <> · <span className="num">{p('turn_of', { n, total: of })}</span></>}</small></h2>
        <RoundButton  label={p('voice')} aria-pressed={voice} onClick={() => { memory.set((m) => ({ ...m, voice: !voice })); if (voice) hush() }}><Icon name={voice ? 'sound' : 'mute'} /></RoundButton>
      </div>
      <section className={`train-stage ${s.paused ? 'paused' : ''}`}>
        <div className="train-big time" role="timer" aria-label={`${big} ${p('left')}`}>
          <AnimatePresence mode="popLayout" initial={false}>
            <motion.b key={s.state === 'going' ? `g${s.at}` : big} className={`num ${s.state === 'going' ? 'time' : ''}`} initial={reduced ? { opacity: 0 } : { opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0 }} transition={SPRING.count}>{big}</motion.b>
          </AnimatePresence>
        </div>
        <MoveStage id={shown} className="train-figure" orbit={false} speed={s.paused || s.state !== 'going' ? 0.35 : breath ? 0.6 : [0.8, 0.95, 1.05, 1.18, 1.3][now.zone - 1]} />
      </section>
      <div className="train-dock">
        <div className="pgo-now">
          <motion.b key={`${s.at}${s.state}`} initial={reduced ? { opacity: 0 } : { opacity: 0, x: 12 }} animate={{ opacity: 1, x: 0 }} transition={{ duration: DUR.std, ease: EASE.out }}>{s.paused ? p('pause') : title}</motion.b>
          <p><i data-z={now.zone} />{p(`zone_${now.zone}`)}<span className="num ltr">{p('bpm_range', { lo, hi })}</span></p>
          <small>{then ? p('then', { what: then }) : p(`talk_${now.zone}`)}</small>
        </div>
        <ZoneShape stretches={s.stretches} along={along} label={`${clock(s.along)} / ${clock(s.total)}`} />
        {s.state === 'ready'
          ? <><p className="t3 psmall">{p('c_screen')}</p><Pill onClick={() => { s.start(); redraw() }}>{p('start')}</Pill></>
          : <div className="train-ctl">
            <button type="button" className="train-btn" onClick={() => { s.ease(); redraw() }}><i><Icon name="minus" /></i><span>{p('too_hard')}</span></button>
            <button type="button" className="train-btn big" onClick={() => { s.pause(); redraw() }}><i><Icon name={s.paused ? 'play' : 'pause'} /></i><span>{p(s.paused ? 'resume' : 'pause')}</span></button>
            <button type="button" className="train-btn" onClick={openTalk}><i><Icon name="coach" /></i><span>{p('coach')}</span></button>
          </div>}
        {s.state === 'going' && <div className="pgo-links"><button type="button" className="link" onClick={() => { s.skip(); redraw() }}>{p('skip')}</button><button type="button" className="link" onClick={() => setTapping(true)}>{p('my_pulse')}</button></div>}
      </div>
      <Sheet open={leaving && going} onClose={() => setLeaving(false)} title={p('end_title')}>
        <p className="t2">{p('end_text')}</p>
        <div className="train-two"><GhostButton onClick={() => { setLeaving(false); s.finish(); redraw() }}>{p('end_yes')}</GhostButton><Pill small onClick={() => setLeaving(false)}>{p('end_no')}</Pill></div>
      </Sheet>
      <Sheet open={talking && going} onClose={closeTalk}><RunTalk s={s} link={link} heard={heard} listening={listening} speak={speak} onDid={closeTalk} onEnd={() => { closeTalk(); setLeaving(true) }} /></Sheet>
      <Sheet open={tapping} onClose={() => setTapping(false)} title={p('my_pulse')}><PulseTap zone={[lo, hi]} /></Sheet>
    </main>
  )
}

function Done({ s, plan, p }: { s: Session; plan: CardioPlan; p: P }) {
  const person = usePersonOr()
  const reduced = useReducedMotion()
  const at = useRef(Date.now())
  const minutes = s.elapsed / 60_000
  const kcal = s.kcal(person.basics.weightKg)
  const counts = s.elapsed > 60_000
  const [feel, setFeel] = useState<Feel | null>(null)
  const [more, setMore] = useState<boolean | null>(null)
  const step = useRef(person.runStep)
  useEffect(() => {
    if (counts) note({ at: at.current, kind: 'cardio', focus: plan.focus, minutes: Math.round(minutes * 10) / 10, kcal, items: [], zones: s.zones.map((z) => Math.round(z)), feel: feel ?? undefined })
  }, [counts, feel, kcal, minutes, plan, s])
  const top = Math.max(1, ...s.zones)
  const whole = s.at >= s.stretches.length - 1
  const up = (yes: boolean): void => { setMore(yes); change({ runStep: yes ? Math.min(RUN_STEPS.length - 1, step.current + 1) : step.current }) }
  return (
    <main className="screen fixed train pgo-done">
      <div className="train-done pad">
        <h1>{p('today_done')}</h1>
        <div className="train-moved"><b className="num ltr">{Math.round(minutes)}<small>{p('unit_min')}</small></b><span>{p('did_kcal')}: <span className="num">{kcal}</span></span></div>
        <h3 className="train-part">{p('did_zones')}</h3>
        <ol className="pdid">{ZONES.map((z) => <li key={z}><span>{p(`zone_${z}`)}</span><i><motion.u data-z={z} initial={reduced ? false : { scaleX: 0 }} animate={{ scaleX: 1 }} transition={{ duration: DUR.camera, ease: EASE.out, delay: z * 0.06 }} style={{ inlineSize: `${(s.zones[z - 1] / top) * 100}%` }} /></i><b className="num ltr">{clock(s.zones[z - 1])}</b></li>)}</ol>
        {counts && <><h3 className="train-part">{p('how_was')}</h3><div className="train-feel" role="radiogroup" aria-label={p('how_was')}>{(['easy', 'good', 'hard'] as const).map((f) => <button key={f} type="button" role="radio" aria-checked={feel === f} onClick={() => setFeel(f)}>{p(`feel_${f}`)}</button>)}</div></>}
        {plan.style === 'walk_run' && whole && !s.eased && feel && feel !== 'hard' && <div className="pmore-run"><p>{p('did_run_up')}</p><div className="train-feel"><button type="button" aria-pressed={more === true} onClick={() => up(true)}>{p('did_run_yes')}</button><button type="button" aria-pressed={more === false} onClick={() => up(false)}>{p('did_run_same')}</button></div></div>}
      </div>
      <div className="train-foot"><Pill onClick={() => navigate('/today', { replace: true, direction: 'pop' })}>{p('done')}</Pill></div>
    </main>
  )
}
