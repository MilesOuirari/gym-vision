/** Runs a workout on the screen: the clock, the voice, the ears and the language model. */
import { equipmentOf } from './machines'
import { useCallback, useEffect, useMemo, useReducer, useRef, useState } from 'react'
import { useSettings } from '../app/settings'
import type { CoachEvent } from '../contracts/bridge'
import { translate } from '../i18n'
import { bridge, type CoachLink } from '../native/bridge'
import type { Action } from './actions'
import { type Line, Workout } from './engine'
import { change, personOr } from '../person/person'
import { type Kind, kcalOfItems, note } from '../person/log'
import { aroundOf, newlyPassed, type Session, validSession } from '../session/build'
import { FIRST_WORKOUT } from './machines'
import { memory, useMemory } from './memory'
import { type Heard, needsAsking, promptFor, understand } from './understand'
import { loadText, sentence } from './words'
import { aside } from '../know/aside'
import type { Reply } from '../know/coach'
import { alarm } from './rules'

/** How long the model may think before the key words answer instead. */
const PATIENCE_MS = 5000

export type Ears = 'off' | 'listening' | 'thinking' | 'denied' | 'failed'
export interface Talk { ears: Ears; /** What was heard or typed. */ text: string; /** Understood, but not surely: waits for yes or no. */ unsure: Heard | null; /** Said beside the workout, and answered. */ reply?: Reply | null }
const SILENT: Talk = { ears: 'off', text: '', unsure: null }

/** The first workout on machines, for someone who has not planned anything. */
export const FIRST_SESSION: Session = validSession({ v: 1, kind: 'gym', focus: 'full', place: 'gym', style: 'sets', steps: FIRST_WORKOUT.map((x) => ({ ...x, role: 'main' })) })!

export function useTraining(session: Session) {
  const { lang, units } = useSettings()
  const { voice } = useMemory()
  const [, redraw] = useReducer((n: number) => n + 1, 0)
  const [caption, setCaption] = useState('')
  const [talk, setTalk] = useState<Talk>(SILENT)
  const [brain, setBrain] = useState<'loading' | 'model' | 'rules'>('rules')
  const [mic, setMic] = useState<CoachLink['mic']>('')
  const link = useRef<CoachLink | null>(null)
  const heardFor = useRef<{ id: number; text: string; timer: number } | null>(null)
  const ids = useRef(0)
  // The engine and the native side call back long after a render, so they look here.
  const live = useRef({ lang, units, voice, brain, listening: false })
  live.current = { lang, units, voice, brain, listening: talk.ears === 'listening' }
  const pending = useRef<string[]>([])
  const spoken = useRef(false)

  const say = useCallback((line: Line): void => {
    const { lang: l, units: u, voice: v } = live.current
    const text = sentence(line, l, u)
    // The weight and the clock are on the screen already: these are only said.
    if (line.key !== 'say_plan' && line.key !== 'say_rest' && !line.cue) {
      // Lines that belong together are shown together.
      if (!pending.current.length) queueMicrotask(() => { setCaption(pending.current.join(' ')); pending.current = [] })
      pending.current.push(text)
    }
    // The first line of an answer cuts off what is being said; the others follow it.
    // Nothing is said while the coach listens, or it would hear itself.
    if (v && !live.current.listening) link.current?.say(text, l, !!line.cue || !spoken.current)
    if (!spoken.current) { spoken.current = true; queueMicrotask(() => { spoken.current = false }) }
    if (/^say_(\d|n|go|last_rep|three_more)$/.test(line.key)) bridge.haptic(line.key === 'say_go' ? 'success' : 'tick')
    if (line.key === 'say_unwell' || line.key === 'say_pain') bridge.haptic('warning')
  }, [])

  const workout = useMemo(() => {
    const p = personOr()
    return new Workout({ plan: session.steps, style: session.style, around: aroundOf(p, { place: session.place }), memory: memory.get().machines, bodyKg: p.basics.weightKg, say })
  }, [session, say])
  /** What this workout has opened on the way to a skill. */
  const [opened, setOpened] = useState<string[]>([])
  if (import.meta.env.DEV) (window as unknown as { __workout: Workout }).__workout = workout
  const act = useCallback((actions: readonly Action[]): void => { workout.act(actions); redraw() }, [workout])

  /** What has nothing to do with the set goes to the coach of the whole app. */
  const beside = useCallback((text: string, lost: boolean): boolean => {
    if (alarm(text)) return false
    const { lang: l, units: u, voice: v } = live.current
    const r = aside(text, l, lost, equipmentOf((workout.next ?? workout.now).id), (kg) => `${loadText(kg, u, l)} ${translate(l, u)}`)
    if (!r) return false
    setTalk({ ears: 'off', text, unsure: null, reply: r })
    if (v) link.current?.say([r.text, ...r.after].join(' '), l, true)
    return true
  }, [workout])

  const settle = useCallback((heard: Heard, text: string): void => {
    if (heard.actions.every((a) => a.do === 'none') && beside(text, true)) return
    if (needsAsking(heard)) {
      if (heard.actions.some((a) => a.do === 'unwell')) { workout.hold(); redraw() }
      setTalk({ ears: 'off', text, unsure: heard })
      return
    }
    setTalk({ ears: 'off', text, unsure: null })
    act(heard.actions)
  }, [act, workout, beside])

  /** Takes a sentence, spoken or typed. */
  const tell = useCallback((text: string): void => {
    const said = text.trim().slice(0, 200)
    if (!said) { setTalk(SILENT); return }
    const { units: u, brain: b } = live.current
    const asked = workout.asked
    const l = link.current
    if (beside(said, false)) return
    if (!l || b !== 'model') { settle(understand(said, asked, u, null), said); return }
    const id = ++ids.current
    if (heardFor.current) window.clearTimeout(heardFor.current.timer)
    const timer = window.setTimeout(() => { if (heardFor.current?.id === id) { heardFor.current = null; settle(understand(said, asked, u, null), said) } }, PATIENCE_MS)
    heardFor.current = { id, text: said, timer }
    setTalk({ ears: 'thinking', text: said, unsure: null })
    l.ask(id, promptFor(workout.phase, asked, said))
  }, [settle, workout, beside])

  const tellRef = useRef(tell)
  tellRef.current = tell
  const settleRef = useRef(settle)
  settleRef.current = settle

  useEffect(() => {
    const onEvent = (e: CoachEvent): void => {
      if (e.type === 'model') setBrain(e.state === 'ready' ? 'model' : 'rules')
      else if (e.type === 'answer') {
        const waiting = heardFor.current
        if (!waiting || waiting.id !== e.id) return
        window.clearTimeout(waiting.timer)
        heardFor.current = null
        settleRef.current(understand(waiting.text, workout.asked, live.current.units, e.text ? { text: e.text, sureness: e.sureness } : null), waiting.text)
      } else if (e.type === 'heard') {
        if (e.final) tellRef.current(e.text)
        else setTalk((t) => (t.ears === 'listening' ? { ...t, text: e.text } : t))
      } else if (e.type === 'mic') {
        if (e.state === 'elsewhere') { setMic('service'); setTalk(SILENT); if (memory.get().micService) l.listen(live.current.lang) }
        else if (e.state === 'listening') setTalk({ ears: 'listening', text: '', unsure: null })
        else setTalk((t) => (t.ears === 'listening' ? { ...t, ears: e.state === 'denied' ? 'denied' : e.state === 'failed' ? 'failed' : 'off' } : t))
      }
    }
    const l = bridge.openCoach(onEvent)
    link.current = l
    setMic(l.mic)
    if (l.hasModel) setBrain('loading')
    return () => {
      l.close()
      link.current = null
      if (heardFor.current) window.clearTimeout(heardFor.current.timer)
      heardFor.current = null
    }
  }, [workout])

  // The clock. Only what a person can see change redraws the page; the figure reads the engine itself.
  useEffect(() => {
    let frame = 0
    let before = performance.now()
    let version = -1
    let second = -1
    const run = (now: number): void => {
      frame = requestAnimationFrame(run)
      const dt = now - before
      before = now
      // A phone that was put away for a minute has rested for a minute, but has not done a minute of repetitions.
      workout.tick(workout.stage === 'rest' ? Math.min(dt, 300_000) : Math.min(dt, 100))
      const s = Math.ceil(workout.left / 1000)
      if (workout.version !== version || s !== second) { version = workout.version; second = s; redraw() }
    }
    frame = requestAnimationFrame(run)
    return () => cancelAnimationFrame(frame)
  }, [workout])

  // What was learned is kept after every set, so nothing is lost if the app is closed.
  const { setsDone } = workout
  useEffect(() => { if (setsDone) memory.set((m) => ({ ...m, machines: { ...m.machines, ...workout.learned() } })) }, [setsDone, workout.stage, workout])
  // The long list the coach looks back on; carrying on after the end corrects the same entry.
  const entry = useRef(0)
  useEffect(() => {
    if (workout.stage !== 'done' || !setsDone) return
    entry.current ||= Date.now()
    const items = workout.items.filter((x) => x.done.length).map((x) => ({ id: x.id, sets: x.done.map((d) => ({ n: d.reps, kg: d.load })), feel: x.done.at(-1)?.feel }))
    const minutes = Math.max(1, Math.round(workout.elapsed / 60_000))
    const p = personOr()
    note({ at: entry.current, kind: session.kind as Kind, focus: session.focus, minutes, kcal: kcalOfItems(items, minutes, p.basics.weightKg), items })
    const passed = newlyPassed(workout.items, p.passed)
    if (passed.length) { change({ passed: [...p.passed, ...passed] }); setOpened((o) => [...o, ...passed]) }
  }, [setsDone, workout.stage, workout, session])
  const noted = useRef(false)
  useEffect(() => {
    if (workout.stage !== 'done' || noted.current || !setsDone) return
    noted.current = true
    memory.set((m) => ({ ...m, workouts: [{ at: Date.now(), minutes: Math.max(1, Math.round(workout.elapsed / 60_000)), sets: workout.setsDone, moved: Math.round(workout.moved) }, ...m.workouts] }))
  }, [setsDone, workout.stage, workout])

  const listen = (): void => { link.current?.hush(); setTalk({ ears: 'listening', text: '', unsure: null }); link.current?.listen(lang) }
  const stopListening = (): void => { link.current?.stopListening(); setTalk((t) => (t.ears === 'listening' ? SILENT : t)) }
  const confirm = (yes: boolean): void => {
    const heard = talk.unsure
    setTalk(SILENT)
    if (yes && heard) act(heard.actions)
    else { workout.release(); redraw() }
  }
  const setVoice = (on: boolean): void => { memory.set((m) => ({ ...m, voice: on })); if (!on) link.current?.hush() }

  return { workout, act, caption, talk, tell, listen, stopListening, confirm, forget: () => setTalk(SILENT), brain, mic, voice, setVoice, redraw, opened }
}
