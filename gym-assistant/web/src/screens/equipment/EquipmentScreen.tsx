/**
 * One piece of equipment: what it is, what it trains, the machine in 3D with the figure moving
 * correctly on it, set-up / cues / common faults, how well the
 * camera can coach it, and "Coach me on this" only when the camera coach follows a fitting
 * exercise.
 */
import { AnimatePresence, motion } from 'motion/react'
import { useMemo, useState } from 'react'
import { areaKey, bestSide, equipmentAreas, equipmentById, exercisesOn, heatOf } from '../../app/catalogue'
import { back, navigate } from '../../app/router'
import { useReducedMotion } from '../../app/settings'
import type { Equipment } from '../../contracts/catalogue'
import { muscleList, type MessageKey, useI18n } from '../../i18n'
import { isNative } from '../../native/bridge'
import { startCoaching } from '../../spot/spot'
import { BodyStage } from '../../ui/BodyStage'
import { CoachButton, Pill, RoundButton, Segmented } from '../../ui/controls'
import { toast } from '../../ui/feedback'
import { GradeMark } from '../../ui/grade'
import { Icon } from '../../ui/icons'
import { DUR, EASE, rowIn } from '../../ui/motion'
import { machineText } from '../../know/machineWords'
import { hasDemo } from '../../machines/registry'
import { ExerciseRow } from '../shared'
import { MachineHowTo } from './MachineHowTo'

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
  const coached = fits.find((x) => x.liveCoaching)
  const area = equipmentAreas(e)[0]
  const kind = t(RES_KEY[e.resistance])
  const subtitle = area && area !== 'cardio' ? t('for_area', { kind, area: lang === 'de' ? t(areaKey(area)) : t(areaKey(area)).toLowerCase() }) : kind
  const cam = CAMERA[e.cameraCoaching]
  const text = machineText(e.id, lang)!
  const lines = tab === 'setup' ? text.setup : tab === 'cues' ? text.cues : text.mistakes

  const coach = (): void => {
    if (!coached?.liveCoaching) return
    if (!isNative()) toast(t('preview_note'))
    startCoaching(coached.liveCoaching)
  }

  return (
    <main className={`screen equipment ${coached ? 'has-cta' : ''}`} aria-labelledby="eq-title">
      <div className="eq-top">
        <RoundButton label={t('back')} className="filled" onClick={() => back()}><Icon name="back" className="flip-rtl" /></RoundButton>
        {from === 'find' && <button type="button" className="link" onClick={() => back()}>{t('not_this_one')}</button>}
        <CoachButton className="filled" />
      </div>
      <header className="pad eq-title">
        <motion.h1 id="eq-title" dir="auto" className="disp" layoutId={`eq-name-${e.id}`}>{loc(e.name)}</motion.h1>
        <p className="t2">{subtitle}</p>
      </header>

      <section className="eq-stage">
        {hasDemo(e.id) ? <MachineHowTo e={e} reduced={reduced} /> : (
          <>
            <BodyStage className="how" heat={heat} yaw={bestSide(heat) === 'back' ? 200 : -20} sweep drift reduced={reduced}
              label={t('equipment_figure', { list: muscleList([...e.primaryMuscles, ...e.secondaryMuscles], lang) })} />
            <p className="stage-caption">{t('no_demo')}</p>
          </>
        )}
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
          <p className="t2">{text.camera}</p>
        </section>

        <section className="eq-block">
          <h2 className="section-label">{t('looks_like')}</h2>
          <p className="t2">{text.looks}</p>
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
            <ul className="plain-list">{text.exercises.map((m, i) => <motion.li key={m} {...rowIn(i, reduced)}>{m}</motion.li>)}</ul>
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
