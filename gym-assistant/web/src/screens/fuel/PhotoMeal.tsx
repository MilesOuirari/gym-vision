/**
 * A meal from a picture. The plate goes into the ring and says how big things are; the phone
 * estimates weight, energy and macronutrients. Naming the foods replaces the estimate's energy
 * per gram with that of the food list, and every weight can be put right before it is logged.
 */
import { motion } from 'motion/react'
import { useCallback, useLayoutEffect, useMemo, useRef, useState } from 'react'
import { back, navigate } from '../../app/router'
import { useReducedMotion } from '../../app/settings'
import { useStore } from '../../app/store'
import type { LensEvent, MealEstimate } from '../../contracts/bridge'
import type { Food } from '../../contracts/nutrition'
import { cover, moved, type Placed, plateIn, useFingers } from '../../lens/placing'
import { squareOf, useLens } from '../../lens/useLens'
import { bridge, type Square } from '../../native/bridge'
import { useI18n } from '../../i18n'
import { FOODS } from '../../nutrition'
import type { MealSlot } from '../../nutrition'
import { Pill, RoundButton, Segmented } from '../../ui/controls'
import { Icon } from '../../ui/icons'
import { DUR, EASE, SPRING } from '../../ui/motion'
import '../../styles/lens.css'
import { dateKey, dec, foodName, int, searchFoods, slotForHour } from './logic'
import { MeasurePlate } from './MeasurePlate'
import { CountUp, FuelCtx, useFuel } from './parts'
import { entriesOf, type Part, range, setGrams, stepGrams, suggestions, toggle, totals } from './photo'
import { type Plate, plates, USUAL, widthOf } from './plates'
import { makeT } from './strings'
import { load, save } from './store'

type Stage = 'aim' | 'place' | 'busy' | 'result'

export function PhotoMealScreen() {
  const { lang } = useI18n()
  const t = useMemo(() => makeT(lang), [lang])
  const reduce = useReducedMotion()
  // One camera at a time: measuring a plate takes the place of the meal, not a place above it.
  const [measuring, setMeasuring] = useState<{ edit: Plate | null } | null>(null)
  const ctx = useMemo(() => ({ t, lang, rtl: lang === 'ar', reduce }), [t, lang, reduce])
  return (
    <FuelCtx.Provider value={ctx}>
      {measuring ? <MeasurePlate edit={measuring.edit} onClose={() => setMeasuring(null)} /> : <PhotoMeal onMeasure={(edit) => setMeasuring({ edit })} />}
    </FuelCtx.Provider>
  )
}

function PhotoMeal({ onMeasure }: { onMeasure: (edit: Plate | null) => void }) {
  const { t, lang, reduce: reduced } = useFuel()
  const root = useRef<HTMLElement>(null)
  const guide = useRef<HTMLDivElement>(null)
  const [stage, setStage] = useState<Stage>('aim')
  const mine = useStore(plates)
  const plate = widthOf(mine, mine.last) ?? 26
  const [photo, setPhoto] = useState<{ src: string; ratio: number } | null>(null)
  const [at, setAt] = useState<Placed | null>(null)
  const [meal, setMeal] = useState<MealEstimate | null>(null)
  const [parts, setParts] = useState<Part[]>([])
  const [query, setQuery] = useState<string | null>(null)
  const [unread, setUnread] = useState(false)

  const on = useCallback((e: LensEvent) => {
    if (e.type === 'photo') {
      const image = new Image()
      image.onload = () => {
        setPhoto({ src: e.photo, ratio: image.naturalHeight / image.naturalWidth })
        const box = root.current!
        setAt(cover(image.naturalWidth, image.naturalHeight, box.clientWidth, box.clientHeight))
        setUnread(false)
        setStage((s) => (e.chosen ? 'place' : s === 'aim' ? 'busy' : s))
      }
      image.src = e.photo
    } else if (e.type === 'meal') {
      setMeal(e)
      setStage('result')
      bridge.haptic(e.known ? 'success' : 'warning')
    } else if (e.type === 'state') {
      if (e.state === 'unreadable') setUnread(true)
      if (e.state === 'failed') setStage((s) => (s === 'busy' ? 'aim' : s))
    }
  }, [])
  const { lens, state, retry } = useLens('meal', guide, on)

  const square = (): Square => squareOf(guide.current!)
  const shoot = (): void => { bridge.haptic('tick'); setStage('busy'); setParts([]); lens.current?.shoot(plate, square()) }
  const measure = (cm: number): void => { if (at) lens.current?.measure(cm, plateIn(at, square())) }
  const again = (): void => { setPhoto(null); setAt(null); setMeal(null); setParts([]); setQuery(null); setStage('aim') }
  const resize = (key: string): void => {
    const cm = widthOf(mine, key) ?? plate
    plates.set((p) => ({ ...p, last: key }))
    // The food keeps its share of the plate, so what was named grows with the area.
    if (stage === 'result') { setParts((p) => p.map((x) => ({ ...x, grams: x.grams * (cm / plate) ** 2 }))); measure(cm) }
  }

  const slot: MealSlot = slotForHour(new Date().getHours())
  const sum = meal ? totals(meal, parts) : null
  const log = (): void => {
    if (!meal) return
    const s = load()
    const today = dateKey(new Date())
    const day = s.logs[today] ?? { entries: [], done: [] }
    save({ ...s, logs: { ...s.logs, [today]: { ...day, entries: [...day.entries, ...entriesOf(meal, parts, t('photoMeal'), slot, new Date().toISOString())] } } })
    bridge.haptic('success')
    navigate('/fuel', { replace: true })
  }

  // Dragging and pinching a chosen picture until the plate fills the ring.
  const track = useFingers(stage === 'place', false, (m) => { const { size } = square(); setAt((p) => p && moved(p, m, size * 0.8, size * 8)) })

  // The plate in use is in sight, even as the last of many.
  const row = useRef<HTMLDivElement>(null)
  useLayoutEffect(() => { row.current?.querySelector('[aria-pressed="true"]')?.scrollIntoView({ block: 'nearest', inline: 'center' }) }, [stage])

  // With the result in, the plate moves up into what the sheet leaves free.
  const [lift, setLift] = useState({ y: 0, scale: 1 })
  useLayoutEffect(() => {
    if (stage !== 'result') { setLift({ y: 0, scale: 1 }); return }
    const box = root.current!
    const g = square()
    const free = box.clientHeight * 0.34
    const scale = Math.min(1, (free - 46) / g.size)
    setLift({ y: free / 2 + 8 - (g.y + g.size / 2) * scale, scale })
  }, [stage])

  const usual = USUAL.map((cm, i) => ({ value: String(cm), label: <>{t((['plateSmall', 'plateNormal', 'plateLarge'] as const)[i])}<em>{cm} cm</em></> }))
  const nameOf = (p: Plate): string => p.name || t('plateMine')
  const plateSize = (
    <div className="plate-size">
      <div>
        <small>{t('plateSize')}</small>
        {stage === 'aim' && <button type="button" className="link" onClick={() => onMeasure(null)}><Icon name="ruler" />{t(mine.list.length ? 'plateAdd' : 'plateMeasure')}</button>}
      </div>
      {mine.list.length === 0
        ? <Segmented options={usual} value={mine.last} onChange={resize} label={t('plateSize')} />
        : (
          <div className="plate-row" role="group" aria-label={t('plateSize')} ref={row}>
            {mine.list.map((p) => {
              const on = p.id === mine.last
              // The plate in use can be changed by tapping it again.
              const opens = on && stage === 'aim'
              return (
                <button key={p.id} type="button" aria-pressed={on} aria-label={opens ? t('plateEdit', { name: nameOf(p) }) : undefined} onClick={() => (opens ? onMeasure(p) : resize(p.id))}>
                  <span>{nameOf(p)}{opens && <Icon name="edit" />}</span><em>{dec(p.cm)} cm</em>
                </button>
              )
            })}
            {USUAL.map((cm, i) => (
              <button key={cm} type="button" aria-pressed={mine.last === String(cm)} onClick={() => resize(String(cm))}>
                <span>{t((['plateSmall', 'plateNormal', 'plateLarge'] as const)[i])}</span><em>{cm} cm</em>
              </button>
            ))}
          </div>
        )}
    </div>
  )
  const trouble = state === 'denied' || state === 'failed'
  const [low, high] = sum ? range(sum.kcal) : [0, 0]
  const hits = query === null ? [] : searchFoods(FOODS, query, lang, null, 8)
  const pick = (f: Food): void => { bridge.haptic('tick'); setParts((p) => toggle(p, f, meal?.grams ?? 0)); setQuery(null) }

  return (
    <main className="lens" ref={root} aria-labelledby="meal-title">
      <motion.div className={`meal-stage ${stage === 'place' ? 'placing' : ''}`} style={{ transformOrigin: '50% 0' }} animate={lift} transition={reduced ? { duration: 0 } : SPRING.figure}
        onPointerDown={track} onPointerMove={track} onPointerUp={track} onPointerCancel={track}>
        {photo && at && <img className="meal-photo" src={photo.src} alt="" draggable={false} style={{ width: at.w, height: at.w * photo.ratio, transform: `translate(${at.x}px, ${at.y}px)` }} />}
        <div className={`lens-guide ring ${stage === 'aim' || stage === 'place' ? 'idle' : ''}`} ref={guide} aria-hidden="true">
          {stage === 'busy' && <svg viewBox="0 0 100 100"><circle cx="50" cy="50" r="49" pathLength={100} /></svg>}
        </div>
      </motion.div>

      <header className="lens-top">
        <RoundButton className="scrim" label={t('back')} onClick={() => (stage === 'aim' ? back() : again())}><Icon name="back" className="flip-rtl" /></RoundButton>
        <h1 id="meal-title">{stage === 'result' ? '' : t('photoTitle')}</h1>
      </header>

      {stage !== 'result' && (
        <section className="lens-dock meal-dock" aria-live="polite">
          <div className="seek">
            <h2>{t(stage === 'busy' ? 'photoBusy' : stage === 'place' ? 'photoPlace' : trouble ? 'photoNoCamera' : 'photoAim')}</h2>
            <p>{t(unread ? 'photoUnread' : stage === 'busy' ? 'photoBusyHow' : stage === 'place' ? 'photoPlaceHow' : trouble ? 'photoNoCameraHow' : 'photoAimHow')}</p>
          </div>
          {plateSize}
          {stage === 'place'
            ? <Pill onClick={() => { setStage('busy'); setParts([]); measure(plate) }}>{t('photoGo')}</Pill>
            : (
              <div className="shutter-row">
                <button type="button" className="link" onClick={() => lens.current?.pick()} disabled={stage === 'busy'}><Icon name="lib" />{t('photoPick')}</button>
                <button type="button" className="shutter" aria-label={t('photo')} disabled={stage === 'busy' || state !== 'ready'} onClick={shoot} />
                {trouble ? <button type="button" className="link" style={{ justifySelf: 'end' }} onClick={retry}>{t('retry')}</button> : <span />}
              </div>
            )}
        </section>
      )}

      {stage === 'result' && meal && sum && (
        <motion.section className="meal-sheet" aria-live="polite" initial={reduced ? { opacity: 0 } : { y: '100%' }} animate={{ y: 0, opacity: 1 }} transition={reduced ? { duration: 0 } : SPRING.ui}>
          <div className="meal-body">
            {!meal.known && parts.length === 0 && <p className="meal-range" style={{ marginBottom: 12 }}>{t('photoNoFood')}</p>}
            <div className="meal-kcal"><b><CountUp value={sum.kcal} format={int} /></b><span>{t('kcal')}</span></div>
            <p className="meal-range">{t('photoRange', { a: int(low), b: int(high) })}</p>
            <dl className="meal-mac">
              {([['photoWeight', sum.grams], ['protein', sum.protein], ['carbs', sum.carbs], ['fat', sum.fat]] as const).map(([k, v]) => (
                <div key={k}><dt>{t(k)}</dt><dd>{v < 10 ? dec(v) : int(v)} g</dd></div>
              ))}
            </dl>

            <h2>{t('photoWhat')}</h2>
            <p>{t('photoWhatHow')}</p>
            <div className="meal-foods">
              {suggestions(meal.matches, FOODS, parts).map((f, i) => (
                <motion.button key={f.id} type="button" layout="position" aria-pressed={parts.some((p) => p.food.id === f.id)} onClick={() => pick(f)}
                  initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: DUR.std, ease: EASE.out, delay: i * 0.03 }} whileTap={{ scale: 0.96 }}>
                  {foodName(f, lang)}
                </motion.button>
              ))}
              <button type="button" aria-expanded={query !== null} onClick={() => setQuery(query === null ? '' : null)}>{t('photoOther')}</button>
            </div>
            {query !== null && (
              <>
                <input className="meal-search" type="search" autoFocus onFocus={(e) => e.currentTarget.scrollIntoView({ block: 'start' })} value={query} onChange={(e) => setQuery(e.target.value)} placeholder={t('search')} aria-label={t('search')} />
                {query.trim() && <div className="meal-foods">{hits.map((f) => <button key={f.id} type="button" onClick={() => pick(f)}>{foodName(f, lang)}</button>)}</div>}
              </>
            )}
            {parts.length > 0 && (
              <ul className="meal-items">
                {parts.map((p) => (
                  <li key={p.food.id}>
                    <span><b>{foodName(p.food, lang)}</b><small>{int((p.food.per100g.kcal * p.grams) / 100)} {t('kcal')}</small></span>
                    <span className="meal-step">
                      <button type="button" aria-label={`${foodName(p.food, lang)} −`} onClick={() => setParts((x) => setGrams(x, p.food.id, stepGrams(p.grams, -1)))}><Icon name="minus" /></button>
                      <b>{int(p.grams)} g</b>
                      <button type="button" aria-label={`${foodName(p.food, lang)} +`} onClick={() => setParts((x) => setGrams(x, p.food.id, stepGrams(p.grams, 1)))}><Icon name="plus" /></button>
                    </span>
                  </li>
                ))}
              </ul>
            )}
            {plateSize}
            <p className="meal-note">{t('photoNote')}</p>
          </div>
          <div className="meal-actions">
            <button type="button" className="ghostbtn" onClick={again}>{t('photoAgain')}</button>
            <Pill small onClick={log}>{t('photoLog', { slot: t(slot) })}</Pill>
          </div>
        </motion.section>
      )}
    </main>
  )
}
