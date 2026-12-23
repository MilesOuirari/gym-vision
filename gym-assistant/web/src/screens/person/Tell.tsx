/** The coach's ear: a sentence in, what was understood shown, then done. */
import { useEffect, useRef, useState } from 'react'
import { useSettings } from '../../app/settings'
import { useI18n } from '../../i18n'
import { moveName } from '../../moves/words'
import { bridge, type CoachLink } from '../../native/bridge'
import { carryOut, listen, type Wish } from '../../person/tell'
import { type P, usePersonWords } from '../../person/words'
import { loadText, wordsIn } from '../../train/words'
import { GhostButton, Pill, RoundButton } from '../../ui/controls'
import { Icon } from '../../ui/icons'
import { focusName, gearName, placeName } from './parts'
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

export function meaningOf(x: Wish, p: P, lang: Parameters<typeof moveName>[1], weight: string): string {
  switch (x.k) {
    case 'sore': return p('set_sore', { part: p(`part_${x.part}` as 'part_knee') })
    case 'fine': return p('set_fine', { part: p(`part_${x.part}` as 'part_knee') })
    case 'minutes_today': return p('set_minutes_today', { n: x.n })
    case 'minutes': return p('set_minutes', { n: x.n })
    case 'place': return p('set_place', { place: placeName(p, x.place) })
    case 'have': return p('set_have', { thing: gearName(p, x.thing) })
    case 'havenot': return p('set_havenot', { thing: gearName(p, x.thing) })
    case 'tired': return p('set_tired')
    case 'rest': return p('set_rest')
    case 'focus': return p('set_focus', { focus: focusName(p, x.focus) })
    case 'days': return p('set_days', { n: x.n })
    case 'quiet': return p('set_quiet')
    case 'loud': return p('set_loud')
    case 'weight': return p('set_weight', { n: weight })
    case 'aim': return p('set_aim', { aim: p(`aim_${x.aim}`) })
    case 'skill': return p('set_skill', { skill: moveName(x.skill, lang) })
  }
}
