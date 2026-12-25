/**
 * Taking the photos alone: the phone leans on something, a voice says where to stand and when to
 * turn. Or a photo or video that is already there.
 */
import { AnimatePresence, motion } from 'motion/react'
import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { back, navigate } from '../../app/router'
import { useReducedMotion } from '../../app/settings'
import { dropScan, keepScan, mayPhoto, RESTLESS, type Scan } from '../../body/scan'
import { type BodyKey, useBodyWords } from '../../body/words'
import type { BodyEvent, BodyHint, BodyStep } from '../../contracts/bridge'
import { useI18n } from '../../i18n'
import { bridge, type CoachLink } from '../../native/bridge'
import { usePersonWords } from '../../person/words'
import { usePersonOr } from '../../person/person'
import { GhostButton, Pill, RoundButton, Segmented, TopBar } from '../../ui/controls'
import { Icon } from '../../ui/icons'
import { DUR, EASE } from '../../ui/motion'
import { Outline, Thumbs } from './BodyScreen'
import '../../styles/person.css'
import '../../styles/lens.css'
import '../../styles/body.css'

type Stage = 'how' | 'live' | 'reading' | 'done' | 'error'
const HOLD_S = 3

export function BodyPhoto({ pick }: { pick: boolean }) {
  const w = useBodyWords()
  const p = usePersonWords()
  const { lang } = useI18n()
  const reduced = useReducedMotion()
  const person = usePersonOr()
  const [stage, setStage] = useState<Stage>('how')
  const [camera, setCamera] = useState<'front' | 'back'>('front')
  const [at, setAt] = useState<{ step: BodyStep; hint: BodyHint | 'loading'; part: number }>({ step: 'find', hint: 'loading', part: 0 })
  const [flash, setFlash] = useState(0)
  const [trouble, setTrouble] = useState<BodyKey>('e_failed')
  const [scan, setScan] = useState<Scan | null>(null)
  const [quiet, setQuiet] = useState(false)
  const draft = useRef<Scan | null>(null)
  const stop = useRef<(() => void) | null>(null)
  const voice = useRef<CoachLink | null>(null)
  /** Files that were there before this run. */
  const kept = useRef<string[]>([])

  const end = useCallback((): void => {
    stop.current?.(); stop.current = null
    voice.current?.close(); voice.current = null
    delete document.documentElement.dataset.lens
    // Broken off halfway: nothing stays behind that is not shown anywhere.
    for (const x of Object.values(draft.current?.shots ?? {})) if (!kept.current.includes(x.file)) bridge.deleteBody(x.file)
    draft.current = null
  }, [])
  useEffect(() => end, [end])

  const say = useCallback((k: BodyKey): void => { if (!quiet) voice.current?.say(w(k), lang, true) }, [lang, quiet, w])

  const hear = (e: BodyEvent): void => {
    const d = draft.current
    if (!d) return
    if (e.type === 'state') {
      if (e.state === 'loading' || e.state === 'ready') return
      if (e.state === 'cancelled') { end(); setStage('how'); return }
      end(); setTrouble(`e_${e.state}`); setStage('error')
    } else if (e.type === 'body_step') setAt(e)
    else if (e.type === 'body_photo') {
      if (e.view === 'front' && !d.shots.front) { setFlash((n) => n + 1); bridge.haptic('success') }
      d.shots[e.view] = { file: e.name, ratio: e.ratio, box: e.box }
    } else {
      if (e.kind === 'turn') d.turn = e.body.length === 100 ? { body: e.body, restless: e.restless } : { body: Array.from({ length: 100 }, () => 0), restless: -1 }
      // From the side the trunk alone counts; from the front, without the arms.
      else if (e.body.length === 100) d.flat[e.kind] = e.body
      bridge.haptic('success')
      say('s_done')
      const mute = voice.current
      voice.current = null
      window.setTimeout(() => mute?.close(), 3500)
      stop.current?.(); stop.current = null
      delete document.documentElement.dataset.lens
      const done: Scan = { ...d, shots: { ...d.shots }, flat: { ...d.flat } }
      draft.current = null
      keepScan(done); setScan(done); setStage('done')
    }
  }
  const begin = (from: 'front' | 'back' | 'pick', add: Scan | null = null): void => {
    end()
    kept.current = Object.values(add?.shots ?? {}).map((x) => x.file)
    draft.current = add ? { ...add, shots: { ...add.shots }, flat: { ...add.flat } } : { at: Date.now(), shots: {}, turn: null, flat: {} }
    setAt({ step: from === 'pick' ? 'reading' : 'find', hint: from === 'pick' ? 'ok' : 'loading', part: 0 })
    if (from !== 'pick') { document.documentElement.dataset.lens = 'body'; voice.current = bridge.openEars(() => undefined) }
    setStage(from === 'pick' ? 'reading' : 'live')
    stop.current = bridge.openBody(String(draft.current.at), person.basics.heightCm, from, hear)
  }

  // A hint is said once it has lasted a moment, and again while nothing changes.
  const hint = `h_${at.hint === 'ok' && at.step === 'reading' ? 'reading' : at.hint}` as BodyKey
  useEffect(() => {
    if (stage !== 'live' || at.hint === 'loading' || at.step === 'done') return
    const t = window.setTimeout(() => say(hint), at.hint === 'turn' || at.hint === 'arms' ? 250 : 900)
    const again = at.hint === 'ok' ? 0 : window.setInterval(() => say(hint), 7000)
    return () => { window.clearTimeout(t); window.clearInterval(again) }
  }, [stage, hint, at.hint, at.step, say])

  const count = at.step === 'front' && at.hint === 'ok' ? Math.max(1, Math.ceil(HOLD_S * (1 - at.part))) : null
  const how = useMemo(() => [1, 2, 3] as const, [])
  if (!mayPhoto()) return <main className="screen"><TopBar title={w('photos')} /></main>

  if (stage === 'live') {
    return (
      <main className="lens blive" aria-label={w('take')}>
        <div className="lens-top"><RoundButton className="filled" label={w('back_out')} onClick={() => { end(); setStage('how') }}><Icon name="x" /></RoundButton><h1>{w('photos')}</h1><RoundButton className="filled" label={p('voice')} aria-pressed={!quiet} onClick={() => { setQuiet((q) => !q); voice.current?.hush() }}><Icon name={quiet ? 'mute' : 'sound'} /></RoundButton></div>
        <div className="blive-guide" data-ok={at.hint === 'ok' || at.step === 'turn' || undefined}><Outline />
          {at.step === 'turn' && <svg className="blive-turn" viewBox="0 0 200 60" aria-hidden="true"><ellipse cx="100" cy="30" rx="92" ry="22" /><ellipse className="on" cx="100" cy="30" rx="92" ry="22" pathLength={1} style={{ strokeDashoffset: 1 - at.part }} /></svg>}
        </div>
        <AnimatePresence>{count !== null && <motion.b key={count} className="blive-count num" initial={reduced ? false : { opacity: 0, scale: 1.35 }} animate={{ opacity: 1, scale: 1 }} exit={{ opacity: 0 }} transition={{ duration: DUR.std, ease: EASE.out }}>{count}</motion.b>}</AnimatePresence>
        {flash > 0 && <motion.i key={flash} className="blive-flash" initial={{ opacity: reduced ? 0 : 0.85 }} animate={{ opacity: 0 }} transition={{ duration: 0.5 }} />}
        <div className="blive-say" role="status"><AnimatePresence mode="wait" initial={false}><motion.p key={hint} initial={reduced ? false : { opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0 }} transition={{ duration: DUR.std }}>{w(hint)}</motion.p></AnimatePresence></div>
      </main>
    )
  }
  return (
    <main className="screen bphoto" aria-labelledby="bphoto-title">
      <TopBar titleId="bphoto-title" title={w('photos')} onBack={() => back()} />
      {stage === 'how' && (
        <>
          <ol className="pad bhow">{how.map((n) => <li key={n}><b className="num">{n}</b><div><h3>{w(`how${n}`)}</h3><p className="t2">{w(`how${n}s`)}</p></div></li>)}</ol>
          <div className="pad bset">
            <Segmented<'front' | 'back'> label={w('which')} value={camera} onChange={setCamera} options={[{ value: 'front', label: w('cam_front') }, { value: 'back', label: w('cam_back') }]} />
            <p className="t2">{w('height', { n: Math.round(person.basics.heightCm) })} <button type="button" className="link" onClick={() => navigate('/profile/setup/you')}>{w('change')}</button></p>
          </div>
          <div className="pad bdo">{pick
            ? <><Pill onClick={() => begin('pick')}>{w('pick')}</Pill><button type="button" className="link" onClick={() => begin(camera)}>{w('take')}</button></>
            : <><Pill onClick={() => begin(camera)}>{w('start')}</Pill><button type="button" className="link" onClick={() => begin('pick')}>{w('pick')}</button></>}</div>
          <p className="pad bprivate"><span><Icon name="shield" />{w('private')}</span></p>
        </>
      )}
      {stage === 'reading' && <div className="pad breading" role="status"><Outline /><i style={{ transform: `scaleX(${at.part})` }} /><p>{w('h_reading')}</p></div>}
      {stage === 'done' && scan && (
        <div className="pad bdone">
          <Thumbs s={scan} />
          <h2 className="disp-l">{w('done')}</h2>
          <p className="t2">{scan.turn ? (scan.turn.restless < 0 || scan.turn.restless >= RESTLESS ? w('why_restless') : w('done_sub')) : scan.flat.front && scan.flat.side ? w('done_sub') : w('why_pictures')}</p>
          <div className="bdo"><Pill onClick={() => navigate('/body', { replace: true })}>{w('see')}</Pill>{!scan.turn && !scan.flat.side ? <button type="button" className="link" onClick={() => begin('pick', scan)}>{w('add_side')}</button> : scan.turn && (scan.turn.restless < 0 || scan.turn.restless >= RESTLESS) ? <button type="button" className="link" onClick={() => { dropScan(scan); setStage('how') }}>{w('again')}</button> : null}</div>
        </div>
      )}
      {stage === 'error' && <div className="pad breading" role="alert"><Icon name="info" /><p>{w(trouble)}</p><GhostButton onClick={() => setStage('how')}>{w('again')}</GhostButton></div>}
    </main>
  )
}
