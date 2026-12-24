/** The coach's ear: a sentence in, what was understood shown, then done. */
import { useEffect, useRef, useState } from 'react'
import { useSettings } from '../../app/settings'
import { useI18n } from '../../i18n'
import { bridge, type CoachLink } from '../../native/bridge'
import { carryOut, listen, type Wish } from '../../person/tell'
import { usePersonWords } from '../../person/words'
import { loadText, wordsIn } from '../../train/words'
import { GhostButton, Pill, RoundButton } from '../../ui/controls'
import { Icon } from '../../ui/icons'
import { meaningOf } from './names'
import '../../styles/train.css'

export function Tell({ onClose }: { onClose: () => void }) {
  const p = usePersonWords()
  const { lang, t } = useI18n()
  const { units } = useSettings()
  const w = wordsIn(lang)
  const [typed, setTyped] = useState('')
  const [said, setSaid] = useState('')
  const [got, setGot] = useState<Wish[] | null>(null)
  const [ears, setEars] = useState(false)
  const link = useRef<CoachLink | null>(null)
  const [mic, setMic] = useState<CoachLink['mic']>('')

  const hear = (text: string): void => { const s = text.trim().slice(0, 200); if (!s) return; setSaid(s); setGot(listen(s)); setTyped(''); setEars(false) }
  const hearRef = useRef(hear)
  hearRef.current = hear
  useEffect(() => {
    const l = bridge.openEars((e) => {
      if (e.type === 'heard') { if (e.final) hearRef.current(e.text); else setSaid(e.text) }
      else if (e.type === 'mic') setEars(e.state === 'listening')
    })
    link.current = l
    setMic(l.mic)
    return () => l.close()
  }, [])

  const name = (x: Wish): string => meaningOf(x, p, lang, `${loadText('kg' in x ? x.kg : 0, units, lang)} ${t(units === 'kg' ? 'kg' : 'lb')}`)
  return (
    <div className="talk">
      <div className={`talk-ear ${ears ? 'listening' : ''}`} aria-hidden="true"><i /><i /><i /><i /><i /></div>
      <p className={`talk-text ${said ? 'said' : ''}`} aria-live="polite">{said || (ears ? w('listening') : p('tell_try'))}</p>
      {got && got.length > 0 && (
        <>
          <ul className="tell-got" aria-label={p('tell_got')}>{got.map((x, i) => <li key={i}><Icon name="check" />{name(x)}</li>)}</ul>
          <div className="train-two"><GhostButton onClick={() => { setGot(null); setSaid('') }}>{p('tell_no')}</GhostButton><Pill small onClick={() => { carryOut(got); onClose() }}>{p('tell_yes')}</Pill></div>
        </>
      )}
      {got && !got.length && <p className="t2 tell-not">{p('tell_not')}</p>}
      {!got && !said && <ul className="talk-eg">{(['tell_1', 'tell_2', 'tell_3', 'tell_4'] as const).map((k) => <li key={k}><button type="button" onClick={() => hear(p(k))}>{p(k)}</button></li>)}</ul>}
      <form className="talk-type" onSubmit={(e) => { e.preventDefault(); hear(typed) }}>
        <input value={typed} onChange={(e) => setTyped(e.target.value)} placeholder={w('type_here')} aria-label={w('type_here')} maxLength={200} enterKeyHint="send" />
        {typed.trim()
          ? <RoundButton label={w('send')} onClick={() => hear(typed)}><Icon name="fwd" className="flip-rtl" /></RoundButton>
          : <RoundButton label={w('talk')} disabled={mic !== 'device'} onClick={() => { setSaid(''); setGot(null); setEars(true); link.current?.listen(lang) }}><Icon name="mic" /></RoundButton>}
      </form>
    </div>
  )
}
