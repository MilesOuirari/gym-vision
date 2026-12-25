/** Talking to the coach on the move: first about this session, then about anything else. */
import { useEffect, useRef, useState } from 'react'
import { useSettings } from '../../app/settings'
import type { Session } from '../../cardio/engine'
import { useI18n } from '../../i18n'
import { aside, asideFree } from '../../know/aside'
import { useAskWords } from '../../know/askWords'
import type { Reply } from '../../know/coach'
import type { Turn } from '../../know/talk'
import { talker, thinker } from '../../know/thinker'
import { orderWords } from '../../person/orderWords'
import { usePersonWords } from '../../person/words'
import { byRules } from '../../train/rules'
import { loadText, wordsIn } from '../../train/words'
import { RoundButton } from '../../ui/controls'
import { Icon } from '../../ui/icons'
import type { CoachLink } from '../../native/bridge'
import '../../styles/train.css'

export interface Heard { text: string; final: boolean }
type Said = Pick<Reply, 'text' | 'after' | 'undo'>

/** What a sentence means for a session that is running. Null: it is not about the session. */
export function inSession(text: string, s: Session): 'ease' | 'pause' | 'resume' | 'skip' | 'end' | 'unwell' | 'pain' | 'left' | null {
  for (const a of byRules(text)) switch (a.do) {
    case 'unwell': case 'pain': return a.do
    case 'easier': case 'slower': case 'tired': case 'restMore': return 'ease'
    case 'pause': return s.paused ? null : 'pause'
    case 'resume': return s.paused ? 'resume' : null
    case 'skip': case 'restSkip': return 'skip'
    case 'stop': return 'end'
    case 'ask': return a.about === 'left' ? 'left' : null
  }
  return null
}

export function RunTalk({ s, link, heard, listening, speak, onDid, onEnd }: { s: Session; link: CoachLink | null; heard: Heard | null; listening: boolean; speak: (text: string) => void; onDid: () => void; onEnd: () => void }) {
  const p = usePersonWords()
  const l = useAskWords()
  const { lang, t } = useI18n()
  const { units } = useSettings()
  const w = wordsIn(lang)
  const [typed, setTyped] = useState('')
  const [you, setYou] = useState('')
  const [said, setSaid] = useState<Said | null>(null)

  const past = useRef<Turn[]>([])
  const turn = useRef(0)
  useEffect(() => { const leave = thinker.want(); return () => { turn.current++; leave() } }, [])

  const take = (text: string): void => {
    const x = text.trim().slice(0, 200)
    if (!x) return
    const n = ++turn.current
    thinker.stop(); setYou(x); setTyped(''); setSaid(null)
    const answer = (r: Said): void => { setSaid(r); past.current = [...past.current, { you: x, coach: r.text }].slice(-3); speak([r.text, ...r.after].join(' ')) }
    const weight = (kg: number): string => `${loadText(kg, units, lang)} ${t(units)}`
    const about = aside(x, lang, false, undefined, weight)
    if (about) { answer(about); return }
    switch (inSession(x, s)) {
      case 'unwell': s.pause(true); answer({ text: w('say_unwell'), after: [] }); return
      // It stops, and the coach remembers what hurts.
      case 'pain': s.pause(true); answer(aside(x, lang, true) ?? { text: w('say_unwell'), after: [] }); return
      case 'ease': s.ease(); onDid(); return
      case 'pause': s.pause(true); onDid(); return
      case 'resume': s.pause(false); onDid(); return
      case 'skip': s.skip(); onDid(); return
      case 'end': onEnd(); return
      case 'left': answer({ text: `${Math.max(1, Math.round((s.total - s.along) / 60))} ${p('unit_min')}`, after: [] }); return
    }
    const mind = talker()
    if (!mind) { answer(aside(x, lang, true) ?? { text: w('say_not_understood'), after: [] }); return }
    void asideFree(x, lang, mind, undefined, weight, { past: past.current, here: 'in the middle of a cardio session', onText: (soFar) => { if (n === turn.current) setSaid({ text: soFar, after: [] }) } })
      .then((r) => { if (n !== turn.current) r?.undo?.(); else answer(r ?? { text: w('say_not_understood'), after: [] }) })
  }
  const latest = useRef(take)
  latest.current = take
  // Once something was typed, a microphone that is still open no longer counts.
  const deaf = useRef(false)
  const write = (text: string): void => { deaf.current = true; link?.stopListening(); take(text) }
  useEffect(() => { if (deaf.current) return; if (heard?.final) latest.current(heard.text); else if (heard) setYou(heard.text) }, [heard])

  const chips = [['too_hard', () => { s.ease(); onDid() }], [s.paused ? 'resume' : 'pause', () => { s.pause(); onDid() }], ['skip', () => { s.skip(); onDid() }], ['end', onEnd]] as const
  return (
    <div className="talk">
      <div className={`talk-ear ${listening ? 'listening' : ''}`} aria-hidden="true"><i /><i /><i /><i /><i /></div>
      <p className={`talk-text ${said || you ? 'said' : ''} ${(said?.text.length ?? 0) > 90 ? 'long' : ''}`} aria-live="polite">{said?.text ?? (you || (listening ? w('listening') : w('try_saying')))}</p>
      {said && (said.after.length > 0 || said.undo) && <div className="talk-reply">{said.after.map((x) => <p key={x}>{x}</p>)}{said.undo && <button type="button" className="link" onClick={() => { said.undo?.(); setSaid({ text: orderWords(lang)('undone'), after: [] }) }}>{l('undo')}</button>}</div>}
      {!said && <div className="talk-chips">{chips.map(([k, go]) => <button key={k} type="button" onClick={go}>{p(k)}</button>)}</div>}
      <form className="talk-type" onSubmit={(e) => { e.preventDefault(); write(typed) }}>
        <input value={typed} onChange={(e) => setTyped(e.target.value)} placeholder={w('type_here')} aria-label={w('type_here')} maxLength={200} enterKeyHint="send" />
        {typed.trim()
          ? <RoundButton label={w('send')} onClick={() => write(typed)}><Icon name="fwd" className="flip-rtl" /></RoundButton>
          : <RoundButton label={w('talk')} disabled={link?.mic !== 'device'} onClick={() => { deaf.current = false; setSaid(null); setYou(''); link?.hush(); link?.listen(lang) }}><Icon name="mic" /></RoundButton>}
      </form>
    </div>
  )
}
