/**
 * One piece of equipment: what it is, what it trains (heat on the figure), the 3D how-to when
 * one of the app's demonstrations genuinely fits, set-up / cues / common faults, how well the
 * camera can coach it, and "Coach me on this" only when the camera coach follows a fitting
 * exercise.
 */
import { AnimatePresence, motion } from 'motion/react'
import { useMemo, useState } from 'react'
import { areaKey, bestSide, equipmentAreas, equipmentById, exercisesOn, heatOf } from '../../app/catalogue'
import { animationOf } from '../../app/exercises'
import { back, navigate } from '../../app/router'
import { useReducedMotion } from '../../app/settings'
import type { Equipment } from '../../contracts/catalogue'
import { muscleList, muscleName, type MessageKey, useI18n } from '../../i18n'
import { bridge, isNative } from '../../native/bridge'
import { ExercisePlayer } from '../../three/ExercisePlayer'
import { BodyStage } from '../../ui/BodyStage'
import { Pill, RoundButton, Segmented } from '../../ui/controls'
import { toast } from '../../ui/feedback'
import { GradeMark } from '../../ui/grade'
import { Icon } from '../../ui/icons'
import { DUR, EASE, rowIn } from '../../ui/motion'
import { ExerciseRow } from '../shared'

type Tab = 'setup' | 'cues' | 'faults'
const RES_KEY: Record<Equipment['resistance'], MessageKey> = {
  selectorized: 'res_selectorized', plate_loaded: 'res_plate_loaded', cable: 'res_cable', bodyweight: 'res_bodyweight',
  free_weight: 'res_free_weight', cardio: 'res_cardio', other: 'res_other',
}
const CAMERA: Record<Equipment['cameraCoaching'], { key: MessageKey; mark: 'on_target' | 'borderline' | 'fix' }> = {
  good: { key: 'camera_good', mark: 'on_target' },
  partial: { key: 'camera_partial', mark: 'borderline' },
  poor: { key: 'camera_poor', mark: 'fix' },
}

export function EquipmentScreen({ id, from }: { id: string; from?: string }) {
  const e = equipmentById(id)
  const { t } = useI18n()
  if (!e) return <main className="screen"><div className="empty"><h3>{t('not_found')}</h3></div></main>
  return <EquipmentDetail e={e} from={from} />
}

function EquipmentDetail({ e, from }: { e: Equipment; from?: string }) {
  const { t, loc, lang } = useI18n()
  const reduced = useReducedMotion()
  const [tab, setTab] = useState<Tab>('setup')
  const heat = useMemo(() => heatOf(e.primaryMuscles, e.secondaryMuscles), [e])
  const fits = exercisesOn(e)
  const demo = fits.find((x) => animationOf(x))
  const anim = animationOf(demo)
  const coached = fits.find((x) => x.liveCoaching)
  const area = equipmentAreas(e)[0]
  const kind = t(RES_KEY[e.resistance])
  const subtitle = area && area !== 'cardio' ? t('for_area', { kind, area: t(areaKey(area)).toLowerCase() }) : kind
  const cam = CAMERA[e.cameraCoaching]
  const lines = tab === 'setup' ? e.setup : tab === 'cues' ? e.formCues : e.commonMistakes
  const mainM = e.primaryMuscles.slice(0, 2)
  const assistM = e.secondaryMuscles.slice(0, 2)

  const coach = (): void => {
    if (!coached?.liveCoaching) return
    if (!isNative()) toast(t('preview_note'))
    bridge.startCoaching(coached.liveCoaching)
  }

  return (
    <main className={`screen equipment ${coached ? 'has-cta' : ''}`} aria-labelledby="eq-title">
      <div className="eq-top">
        <RoundButton label={t('back')} className="filled" onClick={() => back()}><Icon name="back" className="flip-rtl" /></RoundButton>
        {from === 'find' && <button type="button" className="link" onClick={() => back()}>{t('not_this_one')}</button>}
      </div>
      <header className="pad eq-title">
        <motion.h1 id="eq-title" dir="auto" className="disp" layoutId={`eq-name-${e.id}`}>{loc(e.name)}</motion.h1>
        <p className="t2">{subtitle}</p>
      </header>

      <section className="eq-stage">
        {anim ? (
          <div className="stage-box how" role="img" aria-label={t('exercise_figure', { name: loc(demo!.name) })}>
            <ExercisePlayer animation={anim} orbit="horizontal" reducedMotion={reduced} />
          </div>
        ) : (
          <BodyStage className="how" heat={heat} yaw={bestSide(heat) === 'back' ? 200 : -20} sweep drift reduced={reduced}
            label={t('equipment_figure', { list: muscleList([...e.primaryMuscles, ...e.secondaryMuscles], lang) })} />
        )}
        <ul className="mus" aria-hidden="true">
          {mainM.map((m) => <li key={m}><i className="sw sw5" />{muscleName(m, lang)}<span>{t('main')}</span></li>)}
          {assistM.map((m, i) => <li key={m}><i className={`sw ${i ? 'sw1' : 'sw3'}`} />{muscleName(m, lang)}<span>{t('assist')}</span></li>)}
        </ul>
        <p className="stage-caption">
          {demo ? <><Icon name="turn" />{t('demo_of', { name: loc(demo.name) })}</> : t('no_demo')}
        </p>
      </section>

      <div className="pad">
        <Segmented<Tab>
          label={t('tab_setup')}
          value={tab}
          onChange={setTab}
          options={[
            { value: 'setup', label: t('tab_setup') },
            { value: 'cues', label: t('tab_cues') },
            { value: 'faults', label: t('tab_faults', { n: e.commonMistakes.length }) },
          ]}
        />
        <AnimatePresence mode="wait" initial={false}>
          <motion.ol key={tab} className="steps" initial={{ opacity: 0, y: 6 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0 }} transition={{ duration: DUR.std, ease: EASE.out }}>
            {lines.map((s, i) => (
              <li key={i}>
                {tab === 'faults' ? <GradeMark grade="fix" size={14} className="step-mark" /> : <i className="num">{i + 1}</i>}
                <span>{s}</span>
              </li>
            ))}
          </motion.ol>
        </AnimatePresence>

        <section className="eq-block" aria-label={t(cam.key)}>
          <div className="cam-rating"><GradeMark grade={cam.mark} size={18} /><b>{t(cam.key)}</b></div>
          <p className="t2">{e.cameraNote}</p>
        </section>

        <section className="eq-block">
          <h2 className="section-label">{t('looks_like')}</h2>
          <p className="t2">{e.looksLike}</p>
        </section>

        {fits.length > 0 && (
          <section className="eq-block">
            <h2 className="section-label">{t('exercises_on_it')}</h2>
            <ul className="items">
              {fits.map((x, i) => <ExerciseRow key={x.id} x={x} index={i} reduced={reduced} onOpen={() => navigate(`/exercise/${x.id}`)} />)}
            </ul>
          </section>
        )}
        {fits.length === 0 && e.mainExercises.length > 0 && (
          <section className="eq-block">
            <h2 className="section-label">{t('exercises_on_it')}</h2>
            <ul className="plain-list">{e.mainExercises.map((m, i) => <motion.li key={m} {...rowIn(i, reduced)}>{m}</motion.li>)}</ul>
          </section>
        )}
      </div>

      {coached && (
        <div className="cta-dock">
          <Pill onClick={coach}>{t('coach_me')}</Pill>
        </div>
      )}
    </main>
  )
}
