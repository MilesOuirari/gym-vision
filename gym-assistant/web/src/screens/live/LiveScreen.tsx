/** Talking with the coach: first the offer to fetch the voice, then the conversation. */
import { AnimatePresence, motion } from 'motion/react'
import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { useReducedMotion, useSettings } from '../../app/settings'
import type { LiveEvent, LiveFilesEvent, LiveState } from '../../contracts/bridge'
import type { MuscleId } from '../../contracts/body'
import { useI18n } from '../../i18n'
import { confirm, type Done, doIt, factFor, greeting, instructions, talkedOf, urgent, wishes } from '../../live/brief'
import licence from '../../live/lfm-licence.txt?raw'
import { bytes, decimal, useLiveWords } from '../../live/words'
import { bridge, type LiveLink } from '../../native/bridge'
import { todayNow } from '../../person/use'
import { usePersonWords } from '../../person/words'
import { loadText } from '../../train/words'
import { GhostButton, Pill, TopBar } from '../../ui/controls'
import { toast } from '../../ui/feedback'
import { Icon } from '../../ui/icons'
import { DUR, EASE } from '../../ui/motion'
import { Sheet } from '../../ui/Sheet'
import { meaningOf } from '../person/names'
import { type Levels, LiveFigure } from './LiveFigure'
import { VoiceLine } from './VoiceLine'
import '../../styles/live.css'

const TRY = ['What are we doing today?', 'I only have twenty minutes.', 'How low should I go in a squat?', 'My knee hurts.', 'Why legs today?']

export function LiveScreen() {
  const l = useLiveWords()
  const p = usePersonWords()
  const { lang, rtl, t } = useI18n()
  const { units } = useSettings()
  const reduced = useReducedMotion()
  const link = useRef<LiveLink | null>(null)
  const levels = useRef<Levels>({ mic: 0, voice: 0 })
  const [files, setFiles] = useState<LiveFilesEvent | null>(null)
  const [state, setState] = useState<LiveState | null>(null)
  const [you, setYou] = useState('')
  const [coach, setCoach] = useState('')
  const [done, setDone] = useState<Done | null>(null)
  const [stop, setStop] = useState(false)
  const [failed, setFailed] = useState<'' | 'denied' | 'files' | 'model' | 'microphone'>('')
  const [pace, setPace] = useState<{ first: number; pace: number } | null>(null)
  const [reading, setReading] = useState(false)
  const [removing, setRemoving] = useState(false)
  const [heat, setHeat] = useState<Partial<Record<MuscleId, number>>>({})
  const words = useRef<HTMLDivElement>(null)
  const greeted = useRef(false)
  /** The movement that was asked about: its muscles stay lit through the answer. */
  const about = useRef<Partial<Record<MuscleId, number>>>({})

  const onEvent = (e: LiveEvent): void => {
    switch (e.type) {
      case 'live_files': setFiles(e); break
      case 'live_level': levels.current = e; break
      case 'live':
        setState(e.state)
        if (e.state === 'listening' && !greeted.current) { greeted.current = true; link.current?.say(0, greeting()) }
        if (e.state === 'hearing') { setYou(''); setCoach(''); setStop(false); setDone(null); setHeat({}); about.current = {} }
        if (e.state === 'closed') levels.current = { mic: 0, voice: 0 }
        break
      case 'live_heard': {
        setYou(e.text)
        const alarm = urgent(e.text)
        if (alarm) { setStop(true); setDone(doRest()); link.current?.say(e.turn, alarm); break }
        const ws = wishes(e.text)
        if (ws.length) { setDone(doIt(ws)); link.current?.say(e.turn, confirm(ws)); break }
        const known = factFor(e.text)
        about.current = known.heat
        if (known.say) link.current?.say(e.turn, known.say); else link.current?.reply(e.turn, known.note)
        break
      }
      case 'live_said': setCoach(e.text); { const now = talkedOf(e.text); setHeat(Object.keys(about.current).length ? about.current : now) } break
      case 'live_pace': setPace(e); break
      case 'live_failed': setFailed(e.what); break
    }
  }
  const latest = useRef(onEvent)
  latest.current = onEvent
  useEffect(() => {
    const k = bridge.openLive((e) => latest.current(e))
    link.current = k
    setFiles(k.files())
    return () => k.close()
  }, [])

  // The newest words stay in sight.
  useEffect(() => { const w = words.current; if (w) w.scrollTop = w.scrollHeight }, [coach])

  const start = useCallback((): void => {
    setFailed(''); setYou(''); setCoach(''); setDone(null); setStop(false); setPace(null)
    greeted.current = false
    setState('loading')
    link.current?.open(instructions(todayNow()))
  }, [])

  const size = bytes(files?.size ?? 0, lang)
  const talking = files?.state === 'ready' && state !== null
  const live: LiveState = state ?? 'closed'
  const fetching = files?.state === 'loading' || files?.state === 'checking'
  const part = files ? files.have / files.size : 0
  const change = useMemo(() => done?.wishes.map((w) => meaningOf(w, p, lang, 'kg' in w ? `${loadText(w.kg, units, lang)} ${t(units === 'kg' ? 'kg' : 'lb')}` : '')) ?? [], [done, p, lang, units, t])

  return (
    <main className={`screen live ${talking ? 'talking' : ''}`} aria-labelledby="live-title">
      <TopBar />
      <LiveFigure state={live} levels={levels} heat={heat} reduced={reduced} label={l('coach')} />
      <VoiceLine state={talking ? live : null} levels={levels} part={fetching || files?.state === 'paused' ? part : undefined} reduced={reduced} rtl={rtl} />

      {!talking && files && (
        <section className="pad live-offer">
          <h1 id="live-title" className="disp-xl long">{l('title')}</h1>
          {fetching || files.state === 'paused' ? (
            <div className="live-load" role="status">
              <b className="num">{Math.floor(part * 100)}<small>%</small></b>
              <p><strong>{l(files.state as 'loading')}</strong><span className="num">{l('of', { have: bytes(files.have, lang), size })}</span></p>
            </div>
          ) : <p className="live-text">{l('text')}</p>}
          {files.trouble && !fetching && <p className="live-trouble" role="alert"><Icon name="info" />{l(`t_${files.trouble}`, { missing: bytes(files.missing, lang) })}</p>}
          {files.state === 'impossible' ? <p className="live-trouble"><Icon name="info" />{l('impossible')}</p>
            : files.state === 'ready' ? <Pill onClick={start}>{l('b_start')}</Pill>
            : files.state === 'loading' ? <GhostButton onClick={() => link.current?.pause()}>{l('pause')}</GhostButton>
            : files.state === 'checking' ? null
            : <Pill onClick={() => link.current?.get(l('notice'))}>{files.state === 'paused' ? l('go_on') : l('get', { size })}</Pill>}
          {files.state === 'loading' && <p className="live-hint">{l('background')}</p>}
          {files.metered && files.state !== 'ready' && files.state !== 'checking' && <p className="live-hint">{l('metered', { size: bytes(files.size - files.have, lang) })}</p>}
          <dl className="live-facts">
            {files.state !== 'ready' && <div><dt>{l('f_once')}</dt><dd>{l('f_once_sub', { size })}</dd></div>}
            <div><dt>{l('f_english')}</dt><dd>{l('f_english_sub')}</dd></div>
            <div><dt>{l('f_here')}</dt><dd>{l('f_here_sub')}</dd></div>
          </dl>
          {files.state === 'ready' && <button type="button" className="row live-remove" onClick={() => setRemoving(true)}><Icon name="trash" /><span><b>{l('remove')}</b><small>{l('ready_sub', { size })}</small></span></button>}
          <p className="live-made"><span dir="auto">{l('made')}</span><button type="button" className="link" onClick={() => setReading(true)}>{l('licence')}</button></p>
        </section>
      )}

      {talking && (
        <section className="pad live-talk">
          <h1 id="live-title" className="live-state" data-on={live === 'listening' || live === 'hearing' ? '' : undefined}>{l(failed ? 's_closed' : `s_${live}`)}</h1>
          <div className="live-words" aria-live="polite" ref={words}>
            <AnimatePresence mode="popLayout" initial={false}>
              {you && <motion.p key={`you-${you}`} className="live-you" lang="en" dir="ltr" initial={{ opacity: 0, y: reduced ? 0 : 10 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0 }} transition={{ duration: DUR.std, ease: EASE.out }}>{you}</motion.p>}
            </AnimatePresence>
            {coach ? <p className={`live-coach ${coach.length > 170 ? 'longer' : coach.length > 75 ? 'long' : ''} ${stop ? 'alarm' : ''}`} lang="en" dir="ltr">{coach}</p>
              : failed ? <p className="live-coach quiet">{l(`e_${failed}`)}</p>
              : live === 'hearing' || live === 'thinking' ? null : live === 'closed' ? <p className="live-coach quiet">{l('title')}</p> : null}
            {live === 'listening' && !you && !failed && <Tries label={l('try')} reduced={reduced} />}
          </div>
          {change.length > 0 && done && (
            <motion.div className="live-done" initial={{ opacity: 0 }} animate={{ opacity: 1 }}>
              <Icon name="check" /><span>{change.join(' · ')}</span>
              <button type="button" className="link" onClick={() => { done.undo(); setDone(null); toast(l('undone')) }}>{l('undo')}</button>
            </motion.div>
          )}
          <div className="live-foot">
            {live === 'closed' ? <Pill onClick={start}>{l('b_again')}</Pill>
              : live === 'speaking' ? <Pill onClick={() => link.current?.tap()}>{l('b_stop')}</Pill>
              : live === 'hearing' ? <Pill onClick={() => link.current?.tap()}>{l('b_done')}</Pill>
              : <GhostButton onClick={() => link.current?.hangUp()}>{l('b_end')}</GhostButton>}
            <p className="live-small">{l('wrong')}<br />{pace && live !== 'closed' ? l('pace', { s: decimal(pace.first / 1000, lang), x: decimal(pace.pace, lang) }) : '\u00a0'}</p>
          </div>
        </section>
      )}

      <Sheet open={removing} onClose={() => setRemoving(false)} title={l('remove')}>
        <p className="t2">{l('remove_sub', { size })}</p>
        <div className="train-two"><GhostButton onClick={() => { link.current?.remove(); setRemoving(false) }}>{l('remove')}</GhostButton><Pill small onClick={() => setRemoving(false)}>{p('close')}</Pill></div>
      </Sheet>
      <Sheet open={reading} onClose={() => setReading(false)} title={l('licence')}><pre className="live-licence" dir="ltr" lang="en">{licence}</pre></Sheet>
    </main>
  )
}

/** Something serious was said: today becomes a rest day, which can be taken back. */
const doRest = (): Done => doIt([{ k: 'rest' }])

/** Questions to try, one after another. English, like the voice. */
function Tries({ label, reduced }: { label: string; reduced: boolean }) {
  const [i, setI] = useState(0)
  useEffect(() => { const id = window.setInterval(() => setI((n) => (n + 1) % TRY.length), 4200); return () => window.clearInterval(id) }, [])
  return (
    <p className="live-try"><span>{label}</span>
      <AnimatePresence mode="wait" initial={false}>
        <motion.q key={i} lang="en" dir="ltr" initial={{ opacity: 0, y: reduced ? 0 : 6 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0 }} transition={{ duration: DUR.std }}>{TRY[i]}</motion.q>
      </AnimatePresence>
    </p>
  )
}
