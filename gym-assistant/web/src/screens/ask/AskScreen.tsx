/**
 * Asking the coach anything: the movement it talks about plays above the answer, or the coach
 * itself listens, thinks and talks with the muscles in question lit.
 */
import { AnimatePresence, motion } from 'motion/react'
import { useEffect, useRef, useState } from 'react'
import { navigate } from '../../app/router'
import { useReducedMotion, useSettings } from '../../app/settings'
import { persisted, useStore } from '../../app/store'
import type { LiveState } from '../../contracts/bridge'
import { equipmentById } from '../../app/catalogue'
import { hasMove } from '../../moves/list'
import { useI18n } from '../../i18n'
import { type AskKey, useAskWords } from '../../know/askWords'
import { answered, nextAsks, type Reply, reply } from '../../know/coach'
import type { Turn } from '../../know/talk'
import { person } from '../../person/person'
import licence from '../../know/gemma-licence.txt?raw'
import type { Query } from '../../know/query'
import { engine, thinker, useThinker } from '../../know/thinker'
import { bridge, type CoachLink } from '../../native/bridge'
import { loadText, machineName, wordsIn } from '../../train/words'
import { equipmentOf } from '../../train/machines'
import { Pill, RoundButton, TopBar } from '../../ui/controls'
import { toast } from '../../ui/feedback'
import { Icon } from '../../ui/icons'
import { DUR, EASE } from '../../ui/motion'
import { type Levels, LiveFigure } from '../live/LiveFigure'
import { Offer } from '../live/Offer'
import { liveWords } from '../../live/words'
import { VoiceLine } from '../live/VoiceLine'
import { MoveStage, Picture } from '../person/parts'
import '../../styles/live.css'
import '../../styles/ask.css'

const aloud = persisted('gym.ask.aloud.v1', false, (v) => v === true)
const TRY: readonly AskKey[] = ['q1', 'q2', 'q3', 'q4', 'q5', 'q6']
/** The talk so far, the oldest first, without the turn that is on the screen. */
let before: readonly Turn[] = []
/** What was last said, for coming back from an exercise. */
let kept: { you: string; answer: Reply; shown: string | null } | null = null

const pageOf = (id: string): string => (hasMove(id) ? `/move/${id}` : `/equipment/${equipmentOf(id)}`)
const hasPage = (id: string): boolean => hasMove(id) || !!equipmentById(equipmentOf(id))

export function AskScreen({ about: opened = false }: { about?: boolean }) {
  const l = useAskWords()
  const { lang, rtl, t } = useI18n()
  const { units } = useSettings()
  const reduced = useReducedMotion()
  const mind = useThinker()
  const loud = useStore(aloud)
  const w = wordsIn(lang)
  const ears = useRef<CoachLink | null>(null)
  const levels = useRef<Levels>({ mic: 0, voice: 0 })
  const [mic, setMic] = useState<CoachLink['mic']>('')
  const [state, setState] = useState<LiveState>('listening')
  const [you, setYou] = useState(kept?.you ?? '')
  const [answer, setAnswer] = useState<Reply | null>(kept?.answer ?? null)
  const [shown, setShown] = useState<string | null>(kept?.shown ?? null)
  const [typed, setTyped] = useState('')
  const [about, setAbout] = useState(opened)
  const turn = useRef(0)
  const link = useRef(thinker)
  const [talkLive] = useState(() => bridge.livePossible())
  const box = useRef<HTMLDivElement>(null)
  const current = useRef<HTMLDivElement>(null)
  const [past, setPast] = useState(before)

  useEffect(() => thinker.want(), [])

  const say = (r: Reply): void => {
    setState('speaking')
    ears.current?.say([r.text, ...r.after].join(' '), lang, true)
  }
  const finish = (n: number, text: string, r: Reply, out: boolean): void => {
    if (n !== turn.current) { r.undo?.(); return }
    const first = r.items.find(hasPage) ?? null
    kept = { you: text, answer: r, shown: first }
    // A picture somebody chose while it was still writing stays.
    setAnswer(r); setShown((s) => (s && r.items.includes(s) ? s : first))
    if (r.kind === 'danger') bridge.haptic('warning')
    const v = 'do' in r.query ? r.query.do.find((x) => x === 'voice on' || x === 'voice off') : undefined
    if (v) aloud.set(v === 'voice on')
    if ((out && v !== 'voice off') || r.kind === 'danger') say(r); else setState('listening')
    // "Start", "show me my week": the words are seen, then it is there.
    if (r.now && r.go) { const to = r.go; kept = null; window.setTimeout(() => { if (n === turn.current) navigate(to) }, 900) }
  }
  const weight = (kg: number): string => `${loadText(kg, units, lang)} ${t(units === 'kg' ? 'kg' : 'lb')}`
  const begin = (text: string): number => {
    if (kept) { before = [...before, { you: kept.you, coach: kept.answer.text }].slice(-6); kept = null; setPast(before) }
    ears.current?.hush(); ears.current?.stopListening(); thinker.stop()
    setYou(text); setTyped(''); setAnswer(null); setShown(null); setState('thinking')
    return ++turn.current
  }
  const ask = (said: string, heard = false): void => {
    const text = said.trim().slice(0, 240)
    if (!text) { setState('listening'); return }
    const last = answer?.items[0]
    const n = begin(text)
    const here = mind?.files.state ?? 'none'
    void reply(text, lang, last, here === 'ready' && mind?.state !== 'failed' ? engine : null, weight, {
      past: before, noMore: here === 'ready' || here === 'impossible',
      onFound: (r) => { if (n === turn.current) { setAnswer({ ...r, undo: undefined }); setShown(r.items.find(hasPage) ?? null) } },
      onText: (text) => { if (n === turn.current) setAnswer((r) => (r ? { ...r, text } : r)) },
    }).then((r) => finish(n, text, r, heard || loud))
  }
  const follow = (q: Query, label: string): void => {
    const n = begin(label)
    finish(n, label, answered(q, lang, weight), loud)
  }

  const askRef = useRef(ask)
  askRef.current = ask
  useEffect(() => {
    const k = bridge.openEars((e) => {
      if (e.type === 'heard') { levels.current.mic = 0.14; if (e.final) askRef.current(e.text, true); else setYou(e.text) }
      else if (e.type === 'mic') { if (e.state !== 'listening') setState((s) => (s === 'hearing' ? 'listening' : s)) }
      else if (e.type === 'spoke') setState((s) => (s === 'speaking' ? 'listening' : s))
    })
    ears.current = k
    setMic(k.mic)
    return () => { turn.current++; thinker.stop(); k.close() }
  }, [])

  // The phone's own voice and ears do not say how loud they are: an even swell stands for it.
  useEffect(() => {
    if (state !== 'speaking' && state !== 'hearing') { levels.current = { mic: 0, voice: 0 }; return }
    const id = window.setInterval(() => {
      const s = performance.now() / 1000
      const swell = Math.max(0, Math.sin(s * 9) * 0.4 + Math.sin(s * 23) * 0.25 + 0.35) * (0.6 + 0.4 * Math.sin(s * 1.7))
      levels.current = state === 'speaking' ? { mic: 0, voice: swell * 0.2 } : { mic: Math.max(0.01, levels.current.mic * 0.9), voice: 0 }
    }, 60)
    return () => window.clearInterval(id)
  }, [state])
  // What is being talked about stands at the top; what was said before is above it.
  useEffect(() => { if (current.current) box.current?.scrollTo({ top: past.length ? current.current.offsetTop : 0 }) }, [you, past])

  const listen = (): void => {
    if (state === 'speaking') { ears.current?.hush(); setState('listening'); return }
    if (state === 'hearing') { ears.current?.stopListening(); setState('listening'); return }
    if (mic !== 'device') { toast(l('no_mic')); return }
    turn.current++; thinker.stop()
    setYou(''); setAnswer(null); setShown(null); setState('hearing')
    ears.current?.listen(lang)
  }

  if (!mind) return <main className="screen live"><TopBar coach={false} /></main>
  const files = mind.files
  if (about) return (
    <main className="screen live" aria-labelledby="live-title">
      <TopBar coach={false} onBack={() => setAbout(false)} />
      <LiveFigure state="closed" levels={levels} heat={{}} reduced={reduced} label={l('coach')} />
      <VoiceLine state={null} levels={levels} part={files.state === 'loading' || files.state === 'checking' || files.state === 'paused' ? files.have / files.size : undefined} reduced={reduced} rtl={rtl} />
      <Offer files={files} link={link} l={l as Parameters<typeof Offer>[0]['l']} start={() => setAbout(false)} licence={licence} />
    </main>
  )

  const words = answer?.text ?? ''
  const writing = state === 'thinking'
  const chips = answer && !writing ? nextAsks(answer) : []
  const items = answer?.items.filter(hasPage) ?? []
  const has = files.state === 'ready'
  const waking = has && (mind.state === 'loading' || mind.state === 'learning' || mind.state === 'closed')
  const coming = files.state === 'loading' || files.state === 'checking'
  const status = !has ? '' : mind.state === 'failed' ? l('s_failed') : waking ? (mind.state === 'learning' && mind.part > 0 ? l('s_learning', { n: Math.round(mind.part * 100) }) : l('s_loading')) : ''
  const figure: LiveState = state
  const name = person()?.name?.trim()
  const hello = name ? ` ${name}` : ''
  return (
    <main className="screen live talking ask" aria-labelledby="ask-title">
      <TopBar coach={false} trailing={<>
        <RoundButton label={l(loud ? 'quiet' : 'aloud')} onClick={() => { if (loud) { ears.current?.hush(); setState((s) => (s === 'speaking' ? 'listening' : s)) } aloud.set(!loud) }}><Icon name={loud ? 'sound' : 'mute'} /></RoundButton>
        <RoundButton label={l('about')} onClick={() => setAbout(true)}><Icon name="info" /></RoundButton>
      </>} />
      <h1 id="ask-title" className="sr-only">{l('title')}</h1>
      <div className="ask-stage">
        <AnimatePresence initial={false}>
          <motion.div key={shown ?? 'coach'} className="ask-layer" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} transition={{ duration: reduced ? 0 : DUR.std, ease: EASE.out }}>
            {shown ? <MoveStage id={shown} orbit="horizontal" /> : <LiveFigure state={figure} levels={levels} heat={answer?.heat ?? {}} reduced={reduced} label={l('coach')} />}
          </motion.div>
        </AnimatePresence>
        {shown && <button type="button" className="ask-open" onClick={() => navigate(pageOf(shown))}><b>{machineName(shown, lang)}</b><span>{l('open_it')}<Icon name="fwd" className="flip-rtl" /></span></button>}
        {!shown && answer?.go && !answer.now && <button type="button" className="ask-open" onClick={() => navigate(answer.go!)}><b>{answer.go === '/fuel' ? t('tab_fuel') : l('c_week')}</b><span>{l('go_there')}<Icon name="fwd" className="flip-rtl" /></span></button>}
      </div>
      <VoiceLine state={state === 'thinking' ? 'thinking' : shown && state === 'listening' ? null : state} levels={levels} reduced={reduced} rtl={rtl} />

      <section className="pad live-talk">
        <div className="live-words ask-words" aria-live="polite" ref={box}>
          {(you || answer) && past.map((x, i) => <div key={i} className="ask-past"><p className="live-you" dir="auto">{x.you}</p><p dir="auto">{x.coach}</p></div>)}
          <div ref={current} className={`ask-now ${past.length && you ? 'full' : ''}`}>
          {you && <p className="live-you" dir="auto">{you}</p>}
          {words && <p className={`live-coach ${words.length > 170 ? 'longer' : words.length > 75 ? 'long' : ''} ${answer?.kind === 'danger' ? 'alarm' : ''}`}>{words}</p>}
          {writing && !words && <p className="ask-dots" role="status" aria-label={l('s_thinking')}><i /><i /><i /></p>}
          {answer?.more && !has && !coming && files.state !== 'impossible' && <Pill small onClick={() => setAbout(true)}>{l('load_it')}</Pill>}
          {answer?.after.map((x) => <p key={x} className="ask-after">{x}</p>)}
          {items.length > 1 && (
            <ul className="ask-items">{items.map((id) => <li key={id}><button type="button" aria-pressed={id === shown} onClick={() => { setShown(id); if (kept) kept.shown = id }}><Picture id={id} size={76} /><span>{machineName(id, lang)}</span></button></li>)}</ul>
          )}
          {answer?.undo && <p><button type="button" className="link ask-undo" onClick={() => { answer.undo?.(); kept = null; setAnswer(null); setYou(''); toast(l('undone')) }}>{l('undo')}</button></p>}
          {answer && chips.length > 0 && <ul className="ask-chips">{chips.map((c) => <li key={c.key}><button type="button" onClick={() => follow(c.query, l(`c_${c.key}`))}>{l(`c_${c.key}`)}</button></li>)}</ul>}
          {!you && !answer && state === 'listening' && (
            <>
              <p className="live-coach">{l('s_ready', { name: hello })}</p>
              {talkLive && <button type="button" className="ask-live" onClick={() => navigate('/live')}><Icon name="mic" /><b>{liveWords(lang)('open')}</b><small>{liveWords(lang)('row')}</small></button>}
              <ul className="ask-try">{TRY.map((k) => <li key={k}><button type="button" onClick={() => ask(l(k))}>{l(k)}</button></li>)}</ul>
            </>
          )}
          {state === 'hearing' && !you && <p className="live-coach quiet">{l('s_listening')}</p>}
          </div>
        </div>
        <div className="ask-foot">
          {!has && files.state !== 'impossible' && !answer?.more && <button type="button" className="ask-more" onClick={() => setAbout(true)}><span>{coming ? l('more_coming', { n: Math.floor((files.have / files.size) * 100) }) : l('more')}</span>{!coming && <b>{l('more_get')}</b>}{coming && <i style={{ transform: `scaleX(${files.have / files.size})` }} />}</button>}
          {status && <p className="ask-status" role="status">{status}{mind.state === 'failed' && <button type="button" className="link" onClick={() => thinker.again()}>{l('again')}</button>}{waking && <i style={{ transform: `scaleX(${mind.state === 'learning' ? mind.part : 0})` }} />}</p>}
          <form className="ask-type" onSubmit={(e) => { e.preventDefault(); if (typed.trim()) ask(typed) }}>
            <input value={typed} onChange={(e) => setTyped(e.target.value)} placeholder={l('placeholder')} aria-label={l('placeholder')} maxLength={240} enterKeyHint="send" dir="auto" />
            {typed.trim()
              ? <RoundButton label={w('send')} onClick={() => ask(typed)}><Icon name="fwd" className="flip-rtl" /></RoundButton>
              : <RoundButton label={state === 'speaking' ? l('b_stop') : state === 'hearing' ? l('b_done') : w('talk')} onClick={listen}><Icon name={state === 'speaking' || state === 'hearing' ? 'pause' : 'mic'} /></RoundButton>}
          </form>
          <p className="live-small">{l(has ? 'wrong' : 'wrong_plain')}</p>
        </div>
      </section>
    </main>
  )
}
