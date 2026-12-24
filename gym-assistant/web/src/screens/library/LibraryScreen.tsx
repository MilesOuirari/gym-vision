/**
 * Library: the body is the filter. Tap an area on the figure, or its row, and the figure turns
 * to face it (600 ms spring) while the list below changes. Search covers machines and exercises.
 */
import { MOVES } from '../../moves/list'
import { moveName } from '../../moves/words'
import { plain } from '../../person/tell'
import { usePersonWords } from '../../person/words'
import { Ways } from '../person/CoachToday'
import { Picture } from '../person/parts'
import '../../styles/person.css'
import { AnimatePresence, motion } from 'motion/react'
import { type MouseEvent, useMemo, useRef, useState } from 'react'
import { type Area, AREA_MUSCLES, AREA_YAW, AREAS, areaCounts, areaKey, EQUIPMENT, equipmentInArea, isArea, searchEquipment, searchExercises } from '../../app/catalogue'
import { EXERCISES } from '../../app/exercises'
import { navigate } from '../../app/router'
import { useReducedMotion } from '../../app/settings'
import { useI18n } from '../../i18n'
import { BodyStage } from '../../ui/BodyStage'
import { Icon } from '../../ui/icons'
import { DUR, EASE, SPRING } from '../../ui/motion'
import { EquipmentRow, ExerciseRow } from '../shared'

const COUNTS = areaCounts()
const FILTER_FOCUS = { center: [0, 0.92, 0] as const, size: [0.62, 1.9, 0.5] as const }

/** Which area a tap on the filter figure means, from where on the figure it landed. */
function areaAt(e: MouseEvent<HTMLDivElement>, yawDeg: number): Area | null {
  const box = e.currentTarget.getBoundingClientRect()
  const x = (e.clientX - box.left) / box.width - 0.5
  const y = (e.clientY - box.top) / box.height
  const facingBack = Math.cos((yawDeg * Math.PI) / 180) < 0
  if (y < 0.08 || y > 0.97 || Math.abs(x) > 0.36) return null
  if (y < 0.2) return Math.abs(x) > 0.08 ? 'shoulders' : facingBack ? 'back' : 'shoulders'
  if (y < 0.5 && Math.abs(x) > 0.14) return 'arms'
  if (y < 0.36) return facingBack ? 'back' : 'chest'
  if (y < 0.52) return facingBack ? 'back' : 'core'
  return 'legs'
}

export function LibraryScreen({ area: areaParam, q: initialQ }: { area?: string; q?: string }) {
  const { t, rtl, lang } = useI18n()
  const p = usePersonWords()
  const reduced = useReducedMotion()
  const area: Area = isArea(areaParam) ? areaParam : 'back'
  const [q, setQ] = useState(initialQ ?? '')
  const yawNow = useRef<number>(AREA_YAW[area])
  const list = useMemo(() => equipmentInArea(area), [area])
  const searching = q.trim().length > 0
  const found = useMemo(() => (searching ? searchEquipment(q) : []), [q, searching])
  const foundMoves = useMemo(() => { const x = plain(q); return x ? MOVES.filter((m) => plain(moveName(m.id, lang)).includes(x) || m.id.replaceAll('_', ' ').includes(x)).slice(0, 12) : [] }, [q, lang])
  const foundEx = useMemo(() => (searching ? searchExercises(q, EXERCISES) : []), [q, searching])
  const pick = (a: Area): void => navigate(`/library/${a}`, { replace: true })

  return (
    <main className="screen has-tabs library" aria-labelledby="lib-title">
      <div className="page-head">
        <h1 id="lib-title">{t('library_title')}</h1>
        <span className="meta">{t('n_items', { n: EQUIPMENT.length })}</span>
      </div>

      <div className="pad">
        <label className="find-field">
          <Icon name="search" />
          <input
            type="search"
            value={q}
            onChange={(e) => setQ(e.target.value)}
            placeholder={t('search_placeholder')}
            aria-label={t('search_placeholder')}
            enterKeyHint="search"
          />
          {searching && (
            <button type="button" className="clear" aria-label={t('search_clear')} onClick={() => setQ('')}><Icon name="x" /></button>
          )}
        </label>
      </div>

      <AnimatePresence mode="wait" initial={false}>
        {searching ? (
          <motion.section key="search" className="pad search-results" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} transition={{ duration: DUR.std }}>
            {found.length + foundEx.length + foundMoves.length === 0 ? (
              <p className="t2 no-results">{t('no_results', { q })}</p>
            ) : (
              <>
                {foundEx.length > 0 && (
                  <>
                    <div className="sub"><span>{t('exercises_heading')}</span><span className="num">{foundEx.length}</span></div>
                    <ul className="items">{foundEx.map((x, i) => <ExerciseRow key={x.id} x={x} index={i} reduced={reduced} onOpen={() => navigate(`/exercise/${x.id}`)} />)}</ul>
                  </>
                )}
                {foundMoves.length > 0 && (
                  <>
                    <div className="sub"><span>{p('movements')}</span><span className="num">{foundMoves.length}</span></div>
                    <ul className="found-moves">
                      {foundMoves.map((m) => (
                        <li key={m.id}><button type="button" className="row" onClick={() => navigate(`/move/${m.id}`)}><Picture id={m.id} /><b>{moveName(m.id, lang)}</b></button></li>
                      ))}
                    </ul>
                  </>
                )}
                {found.length > 0 && (
                  <>
                    <div className="sub"><span>{t('results_for', { q })}</span><span className="num">{found.length}</span></div>
                    <ul className="items">{found.slice(0, 60).map((e, i) => <EquipmentRow key={e.id} e={e} index={i} reduced={reduced} onOpen={() => navigate(`/equipment/${e.id}`)} />)}</ul>
                  </>
                )}
              </>
            )}
          </motion.section>
        ) : (
          <motion.section key="browse" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} transition={{ duration: DUR.std }}>
            <section className="pad pways lib-ways" aria-label={p('ways')}><h3>{p('ways')}</h3><Ways /></section>
            <div className="pad lib-cams">
            <button type="button" className="row coach-cam" onClick={() => navigate('/find')}><Icon name="scan" /><b>{t('tab_scan')}</b><Icon name="fwd" className="flip-rtl chev" /></button>
            <button type="button" className="row coach-cam" onClick={() => navigate('/camera-plan')}><Icon name="cam" /><b>{p('m_camera')}</b><Icon name="fwd" className="flip-rtl chev" /></button>
            </div>
            <div className="filter">
              <BodyStage
                className="filter-stage"
                heat={AREA_MUSCLES[area]}
                yaw={rtl ? -AREA_YAW[area] : AREA_YAW[area]}
                sweep
                orbit={false}
                focus={FILTER_FOCUS}
                elevation={8}
                reduced={reduced}
                label={t('filter_figure', { area: t(areaKey(area)) })}
                onYaw={(d) => { yawNow.current = d }}
                onTap={(e) => { const a = areaAt(e, yawNow.current); if (a) pick(a) }}
              />
              <div className="areas" role="group" aria-label={t('filter_figure', { area: t(areaKey(area)) })}>
                {AREAS.map((a) => (
                  <button key={a} type="button" aria-pressed={a === area} onClick={() => pick(a)}>
                    {a === area && <motion.i className="area-dot" layoutId="area-dot" transition={SPRING.ui} />}
                    <span className="nm">{t(areaKey(a))}</span>
                    <span className="num ct">{COUNTS[a]}</span>
                  </button>
                ))}
              </div>
            </div>
            <div className="pad">
              <div className="sub"><span>{t('area_sorted', { area: t(areaKey(area)) })}</span><span className="num">{list.length}</span></div>
              <AnimatePresence mode="wait" initial={false}>
                <motion.ul key={area} className="items" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0, transition: { duration: 0.12 } }} transition={{ duration: DUR.std, ease: EASE.out }}>
                  {list.map((e, i) => <EquipmentRow key={e.id} e={e} index={i} reduced={reduced} onOpen={() => navigate(`/equipment/${e.id}`)} />)}
                </motion.ul>
              </AnimatePresence>
            </div>
          </motion.section>
        )}
      </AnimatePresence>
    </main>
  )
}
