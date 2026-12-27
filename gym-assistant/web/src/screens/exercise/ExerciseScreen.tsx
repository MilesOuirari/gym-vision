/**
 * Exercise detail and start of coaching: the 3D demo on its turntable, how to, cues, common
 * mistakes, where to put the phone, and "Start with camera", which opens the native coach.
 */
import { AnimatePresence, motion } from 'motion/react'
import { useState } from 'react'
import { bestSide } from '../../app/catalogue'
import { animationOf, exerciseById, exerciseText, heatTiers } from '../../app/exercises'
import { dayOf, useProgramme } from '../../app/programme'
import { navigate } from '../../app/router'
import { useReducedMotion } from '../../app/settings'
import { muscleList, useI18n } from '../../i18n'
import { isNative } from '../../native/bridge'
import { startCoaching } from '../../spot/spot'
import { ExercisePlayer } from '../../three/ExercisePlayer'
import { BodyStage } from '../../ui/BodyStage'
import { Pill, Segmented, TopBar } from '../../ui/controls'
import { toast } from '../../ui/feedback'
import { GradeMark } from '../../ui/grade'
import { Icon } from '../../ui/icons'
import { DUR, EASE } from '../../ui/motion'

type Tab = 'steps' | 'cues' | 'mistakes'

export function ExerciseScreen({ id, k, n }: { id: string; k?: number; n?: number }) {
  const { t, loc, lang } = useI18n()
  const reduced = useReducedMotion()
  const [tab, setTab] = useState<Tab>('steps')
  const p = useProgramme()
  const x = exerciseById(id)
  if (!x) return <main className="screen"><TopBar /><div className="empty"><h3>{t('not_found')}</h3></div></main>
  const anim = animationOf(x)
  const tiers = heatTiers(x.heat)
  const text = exerciseText(x, lang)
  const lines = text[tab]
  const day = dayOf(p)
  const next = k && k < day.items.length ? exerciseById(day.items[k].exercise) : undefined

  const start = (): void => {
    if (!x.liveCoaching) return
    if (!isNative()) toast(t('preview_note'))
    startCoaching(x.liveCoaching)
  }

  return (
    <main className={`screen exercise ${x.liveCoaching ? 'has-cta' : ''}`} aria-labelledby="ex-title">
      <TopBar title={k && n ? t('exercise_k_of_n', { i: k, n }) : undefined} trailing={next ? (
        <button type="button" className="link" onClick={() => navigate(`/exercise/${next.id}?k=${(k ?? 0) + 1}&n=${n ?? day.items.length}`, { replace: true })}>
          {t('next_exercise', { name: loc(next.name) })}
        </button>
      ) : undefined} />
      <header className="pad ex-title">
        <motion.h1 id="ex-title" className="disp" layoutId={`ex-name-${x.id}`}>{loc(x.name)}</motion.h1>
        <p className="t2">{muscleList([...tiers.main, ...tiers.assist].slice(0, 4), lang)}</p>
      </header>

      <section className="ex-stage">
        {anim ? (
          <div className="stage-box demo" role="img" aria-label={t('exercise_figure', { name: loc(x.name) })}>
            <ExercisePlayer animation={anim} orbit="horizontal" reducedMotion={reduced} />
          </div>
        ) : (
          <BodyStage className="demo" heat={x.heat} yaw={bestSide(x.heat) === 'back' ? 200 : -20} sweep drift reduced={reduced}
            label={t('exercise_figure', { name: loc(x.name) })} />
        )}
        <div className="ex-legend" aria-hidden="true">
          <div className="ramp" />
          <div className="ramp-labels"><span>{t('legend_assists')}</span><span>{t('legend_main')}</span></div>
        </div>
        <p className="stage-caption">{anim ? <><Icon name="turn" />{t('drag_to_turn')}</> : t('no_anim')}</p>
      </section>

      <div className="pad">
        <Segmented<Tab> label={t('steps')} value={tab} onChange={setTab}
          options={[{ value: 'steps', label: t('steps') }, { value: 'cues', label: t('cues') }, { value: 'mistakes', label: t('mistakes') }]} />
        <AnimatePresence mode="wait" initial={false}>
          <motion.ol key={tab} className="steps" initial={{ opacity: 0, y: 6 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0 }} transition={{ duration: DUR.std, ease: EASE.out }}>
            {lines.map((s, i) => (
              <li key={i}>
                {tab === 'mistakes' ? <GradeMark grade="fix" size={14} className="step-mark" /> : tab === 'cues' ? <GradeMark grade="on_target" size={16} className="step-mark" /> : <i className="num">{i + 1}</i>}
                <span>{s}</span>
              </li>
            ))}
          </motion.ol>
        </AnimatePresence>

        <section className="eq-block place">
          <div className="cam-rating"><Icon name="tripod" /><b>{t('camera_place')}</b></div>
          <p className="t2">{text.camera}.</p>
        </section>
        {!x.liveCoaching && <p className="note"><Icon name="info" />{t('not_coached')}</p>}
      </div>

      {x.liveCoaching && (
        <div className="cta-dock">
          <Pill onClick={start}><Icon name="cam" />{t('start_camera')}</Pill>
        </div>
      )}
    </main>
  )
}
