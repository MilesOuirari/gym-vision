/**
 * Measures one of the person's plates, so that meal pictures know their scale. Three ways, each
 * the way out of the one before: ARCore, a bank card in a picture, and a ruler with the number
 * typed in. All three end in the same place, where the number can be put right.
 */
import { motion } from 'motion/react'
import { type ReactNode, useCallback, useEffect, useRef, useState } from 'react'
import { pushOverlay } from '../../app/router'
import { useStore } from '../../app/store'
import type { LensEvent, RulerEvent } from '../../contracts/bridge'
import { cover, moved, type Placed, useFingers } from '../../lens/placing'
import { squareOf, useLens } from '../../lens/useLens'
import { bridge } from '../../native/bridge'
import { ArNotice } from '../../ui/ArNotice'
import { Pill, RoundButton, Segmented } from '../../ui/controls'
import { Icon } from '../../ui/icons'
import { DUR, EASE } from '../../ui/motion'
import { dec } from './logic'
import { useFuel } from './parts'
import { arNotice, CARD_CM, CARD_RATIO, type How, NARROWEST, type Plate, plates, RIM_CM, tidy, widthByCard, WIDEST, withoutPlate, withPlate } from './plates'

/** Without a table in sight for this long, the card is suggested. */
const SLOW_MS = 12_000

export function MeasurePlate({ edit, onClose }: { edit: Plate | null; onClose: () => void }) {
  const { t } = useFuel()
  const [ar, setAr] = useState(() => bridge.rulerReady())
  const [way, setWay] = useState<How>(ar ? 'ar' : 'card')
  const [failed, setFailed] = useState(false)
  const [found, setFound] = useState<{ cm: number; how: How } | null>(edit)
  const close = useRef(onClose)
  close.current = onClose
  const review = found ?? (way === 'typed' ? { cm: 26, how: way } : null)

  // The phone's back button undoes a measurement first, then leaves.
  const undo = found && !edit ? () => setFound(null) : null
  const step = useRef<(() => void) | null>(null)
  const back = (): void => (undo ?? step.current ?? close.current)()
  const latest = useRef(back)
  latest.current = back
  useEffect(() => pushOverlay(() => latest.current()), [])

  const done = useCallback((cm: number, how: How): void => { bridge.haptic('success'); setFound({ cm: tidy(cm), how }) }, [])
  const noAr = useCallback((): void => { setAr(false); setFailed(true); setWay('card') }, [])

  const ways = (
    <Segmented<How> className="ways" label={t('measureWith')} value={way} onChange={(w) => { step.current = null; setWay(w) }}
      options={[...(ar ? [{ value: 'ar' as const, label: t('wayAr') }] : []), { value: 'card', label: t('wayCard') }, { value: 'typed', label: t('wayTyped') }]} />
  )
  const top = (
    <header className="lens-top">
      <RoundButton className="scrim" label={t('back')} onClick={back}><Icon name="back" className="flip-rtl" /></RoundButton>
      <h1 id="measure-title">{t('measureTitle')}</h1>
    </header>
  )
  if (review) return <Review key={review.how} start={review.cm} how={review.how} edit={edit} top={top} ways={found ? null : ways} onClose={onClose} />
  if (way === 'ar') return <WithAr top={top} ways={ways} onWidth={done} onFail={noAr} onCard={() => setWay('card')} />
  return <WithCard top={top} ways={ways} note={failed ? t('arNone') : ''} step={step} onWidth={done} />
}

// ---- ARCore ----------------------------------------------------------------------------------

function WithAr({ top, ways, onWidth, onFail, onCard }: { top: ReactNode; ways: ReactNode; onWidth: (cm: number, how: How) => void; onFail: () => void; onCard: () => void }) {
  const { t } = useFuel()
  const guide = useRef<HTMLDivElement>(null)
  const told = useStore(arNotice)
  const [at, setAt] = useState<RulerEvent>({ type: 'ruler', state: 'starting', cm: 0, steady: false })
  const [slow, setSlow] = useState(false)
  const ready = at.state === 'ready'

  useEffect(() => {
    if (!told) return
    document.documentElement.dataset.lens = 'ruler'
    const close = bridge.openRuler(squareOf(guide.current!), RIM_CM, (e) => { if (e.state === 'failed') onFail(); else setAt(e) })
    return () => { close(); delete document.documentElement.dataset.lens }
  }, [told, onFail])

  const looking = at.state === 'move'
  useEffect(() => {
    if (!looking) { setSlow(false); return }
    const timer = window.setTimeout(() => setSlow(true), SLOW_MS)
    return () => window.clearTimeout(timer)
  }, [looking])

  useEffect(() => { if (at.steady) bridge.haptic('tick') }, [at.steady])

  const cm = tidy(at.cm)
  const [title, how] = at.state === 'denied' ? (['photoNoCamera', 'photoNoCameraHow'] as const)
    : at.state === 'flat' ? (['arFlat', 'arFlatHow'] as const)
      : looking ? (slow ? (['arSlow', 'arSlowHow'] as const) : (['arMove', 'arMoveHow'] as const))
        : (['arStarting', 'arMoveHow'] as const)
  return (
    <main className="lens" aria-labelledby="measure-title">
      <div className="meal-stage">
        <div className={`lens-guide ring ${at.steady ? 'held' : 'idle'}`} ref={guide} aria-hidden="true">
          {ready && <i className="span" />}
          {told && !ready && at.state !== 'denied' && <svg viewBox="0 0 100 100"><circle cx="50" cy="50" r="49" pathLength={100} /></svg>}
        </div>
      </div>
      {top}
      <section className="lens-dock meal-dock">
        {!told ? (
          <>
            <div className="seek"><h2>{t('arIntro')}</h2><p>{t('arIntroHow')}</p></div>
            <ArNotice text={t('arNotice')} arcore={t('arNoticeArcore')} privacy={t('arNoticePrivacy')} />
            {ways}
            <Pill onClick={() => arNotice.set(true)}>{t('arStart')}</Pill>
          </>
        ) : (
          <>
            {ready
              ? <div className="seek"><p className="width-now" aria-live="off"><b>{dec(cm)}</b> cm</p><p>{t(at.steady ? 'arHold' : 'arFill')}</p></div>
              : <div className="seek" aria-live="polite"><h2>{t(title)}</h2><p>{t(how)}</p></div>}
            {ways}
            {ready && <Pill disabled={!at.steady} onClick={() => onWidth(at.cm, 'ar')}>{t('arUse', { cm: dec(cm) })}</Pill>}
            {slow && <Pill onClick={onCard}>{t('cardInstead')}</Pill>}
          </>
        )}
      </section>
    </main>
  )
}

// ---- a card in a picture ---------------------------------------------------------------------

/** The card's frame, in shares of the ring. */
const FRAME = 0.8

function WithCard({ top, ways, note, step, onWidth }: { top: ReactNode; ways: ReactNode; note: string; step: { current: (() => void) | null }; onWidth: (cm: number, how: How) => void }) {
  const { t } = useFuel()
  const root = useRef<HTMLElement>(null)
  const guide = useRef<HTMLDivElement>(null)
  const [stage, setStage] = useState<'aim' | 'plate' | 'card'>('aim')
  const [photo, setPhoto] = useState<{ src: string; ratio: number } | null>(null)
  const [at, setAt] = useState<Placed | null>(null)
  const [plateAt, setPlateAt] = useState<Placed | null>(null)
  const [unread, setUnread] = useState(false)
  const [waiting, setWaiting] = useState(false)

  const on = useCallback((e: LensEvent) => {
    if (e.type === 'photo') {
      const image = new Image()
      image.onload = () => {
        setPhoto({ src: e.photo, ratio: image.naturalHeight / image.naturalWidth })
        setAt(cover(image.naturalWidth, image.naturalHeight, root.current!.clientWidth, root.current!.clientHeight))
        setUnread(false)
        setWaiting(false)
        setStage('plate')
      }
      image.src = e.photo
    } else if (e.type === 'state') {
      if (e.state === 'unreadable') setUnread(true)
      if (e.state === 'failed') setWaiting(false)
    }
  }, [])
  const { lens, state, retry } = useLens('picture', guide, on)
  const trouble = state === 'denied' || state === 'failed'

  const ring = (): number => squareOf(guide.current!).size
  const fingers = useFingers(stage !== 'aim', stage === 'card', (m) => setAt((p) => p && moved(p, m, ring() * 0.8, ring() * 24)))
  const toCard = (): void => {
    if (!at) return
    const g = squareOf(guide.current!)
    setPlateAt(at)
    // About right for a card in the middle of a usual plate; the fingers do the rest.
    setAt(moved(at, { zoom: (FRAME * 26) / CARD_CM, cx: g.x + g.size / 2, cy: g.y + g.size / 2 }, 0, Infinity))
    setStage('card')
  }
  step.current = stage === 'card' ? () => { setAt(plateAt); setStage('plate') } : stage === 'plate' ? () => { setPhoto(null); setStage('aim') } : null
  useEffect(() => () => { step.current = null }, [step])

  const [title, how] = stage === 'plate' ? (['cardPlate', 'cardPlateHow'] as const) : stage === 'card' ? (['cardFit', 'cardFitHow'] as const)
    : trouble ? (['photoNoCamera', 'photoNoCameraHow'] as const) : (['cardAim', 'cardAimHow'] as const)
  return (
    <main className="lens" ref={root} aria-labelledby="measure-title">
      <div className={`meal-stage ${stage === 'aim' ? '' : 'placing'}`} onPointerDown={fingers} onPointerMove={fingers} onPointerUp={fingers} onPointerCancel={fingers}>
        {photo && at && <img className="meal-photo" src={photo.src} alt="" draggable={false} style={{ width: at.w, height: at.w * photo.ratio, transform: `translate(${at.x}px, ${at.y}px) rotate(${at.a}rad)` }} />}
        <div className={`lens-guide ring idle ${stage === 'card' ? 'away' : ''}`} ref={guide} aria-hidden="true">
          {stage === 'card' && <motion.i className="card-frame" style={{ width: `${FRAME * 100}%`, aspectRatio: CARD_RATIO }} initial={{ opacity: 0, scale: 0.94 }} animate={{ opacity: 1, scale: 1 }} transition={{ duration: DUR.std, ease: EASE.out }} />}
        </div>
      </div>
      {top}
      <section className="lens-dock meal-dock" aria-live="polite">
        <div className="seek"><h2>{t(title)}</h2><p>{unread ? t('photoUnread') : t(how)}</p>{stage === 'aim' && note && <p className="lens-note">{note}</p>}</div>
        {stage === 'aim' && ways}
        {stage === 'plate' && <Pill onClick={toCard}>{t('next')}</Pill>}
        {stage === 'card' && <Pill onClick={() => { if (at && plateAt) onWidth(widthByCard(plateAt.w, ring(), at.w, ring() * FRAME), 'card') }}>{t('next')}</Pill>}
        {stage === 'aim' && (
          <div className="shutter-row">
            <button type="button" className="link" onClick={() => lens.current?.pick()}><Icon name="lib" />{t('photoPick')}</button>
            <button type="button" className="shutter" aria-label={t('photo')} disabled={waiting || state !== 'ready'}
              onClick={() => { bridge.haptic('tick'); setWaiting(true); lens.current?.shoot(26, squareOf(guide.current!)) }} />
            {trouble ? <button type="button" className="link" style={{ justifySelf: 'end' }} onClick={retry}>{t('retry')}</button> : <span />}
          </div>
        )}
      </section>
    </main>
  )
}

// ---- the number ------------------------------------------------------------------------------

function Review({ start, how, edit, top, ways, onClose }: { start: number; how: How; edit: Plate | null; top: ReactNode; ways: ReactNode; onClose: () => void }) {
  const { t } = useFuel()
  const [cm, setCm] = useState(start)
  const [name, setName] = useState(edit?.name ?? '')
  const save = (): void => {
    plates.set((p) => withPlate(p, { id: edit?.id ?? `p${Date.now().toString(36)}`, name: name.trim(), cm, how: cm === start ? how : 'typed' }))
    bridge.haptic('success')
    onClose()
  }
  // The plate keeps its size on the page and the card beneath the line changes: that is the scale.
  const card = (CARD_CM / cm) * 200
  const [min, max] = [12, 36]
  const shown = Math.min(max, Math.max(min, cm))
  return (
    <main className="lens plate-review" aria-labelledby="measure-title">
      {top}
      <div className="plate-drawing">
        <svg viewBox="0 0 240 206" aria-hidden="true">
          <circle className="rim" cx="120" cy="103" r="100" /><circle className="well" cx="120" cy="103" r="70" />
          <rect className="card" x={120 - card / 2} y={128 - card / CARD_RATIO / 2} width={card} height={card / CARD_RATIO} rx={card * 0.037} />
          <path className="line" d="M20 82H220M20 74v16M220 74v16" />
        </svg>
        <p><b>{dec(cm)}</b> cm</p>
      </div>
      <section className="lens-dock meal-dock">
        <div className="cm-set">
          <button type="button" aria-label={t('plateNarrower')} disabled={cm <= NARROWEST} onClick={() => setCm(tidy(cm - 0.5))}><Icon name="minus" /></button>
          <input type="range" min={min} max={max} step={0.5} value={shown} style={{ ['--p' as string]: `${((shown - min) / (max - min)) * 100}%` }}
            aria-label={t('plateWidth')} aria-valuetext={`${dec(cm)} cm`} onChange={(e) => setCm(Number(e.target.value))} />
          <button type="button" aria-label={t('plateWider')} disabled={cm >= WIDEST} onClick={() => setCm(tidy(cm + 0.5))}><Icon name="plus" /></button>
        </div>
        <p className="how">{t(how === 'ar' ? 'howAr' : how === 'card' ? 'howCard' : 'howTyped')}</p>
        <label className="plate-name"><span>{t('plateName')}</span>
          <input value={name} maxLength={24} autoComplete="off" enterKeyHint="done" placeholder={t('plateNameEg')} onChange={(e) => setName(e.target.value)} onKeyDown={(e) => { if (e.key === 'Enter') e.currentTarget.blur() }} />
        </label>
        {ways}
        <div className={edit ? 'plate-actions' : undefined}>
          {edit && <button type="button" className="ghostbtn" onClick={() => { plates.set((p) => withoutPlate(p, edit.id)); onClose() }}><Icon name="trash" />{t('remove')}</button>}
          <Pill onClick={save}>{t('plateSave')}</Pill>
        </div>
      </section>
    </main>
  )
}
