/**
 * Rep replay: understand one fault. Your rep (stone) next to or over the ideal (glass), a
 * scrubber with Down / Bottom / Up and the fault marker, the fault angle pinned on the joint,
 * and the faults written out below. Depth is estimated from one camera, and it says so.
 */
import { motion } from 'motion/react'
import { useEffect, useMemo, useRef, useState } from 'react'
import { animationOf, exerciseByNative } from '../../app/exercises'
import { useHistory } from '../../app/history'
import { nextSteps, repGrades, resolveSet } from '../../app/report'
import { navigate } from '../../app/router'
import { useReducedMotion } from '../../app/settings'
import type { JointName } from '../../contracts/body'
import type { SetRecord } from '../../contracts/bridge'
import { useI18n } from '../../i18n'
import { framesToTrack } from '../../three/replay'
import { Segmented, TopBar } from '../../ui/controls'
import { GradeMark } from '../../ui/grade'
import { Icon } from '../../ui/icons'
import { rowIn } from '../../ui/motion'
import { RepStrip } from '../../ui/RepStrip'
import { type ReplayClock, ReplayStage } from './ReplayStage'

export function ReplayScreen({ setId, rep, check }: { setId: string; rep: number; check?: string }) {
  const { t, lang } = useI18n()
  const list = useHistory()
  const stored = useMemo(() => resolveSet(setId, list, lang), [setId, list, lang])
  if (!stored || !stored.record.reps.length) {
    return <main className="screen"><TopBar /><div className="empty"><h3>{t('no_set_title')}</h3><p>{t('no_set_body')}</p></div></main>
  }
  const n = Math.min(Math.max(1, rep), stored.record.reps.length)
  return <Replay key={`${stored.id}-${n}`} id={stored.id} r={stored.record} rep={n} checkId={check} />
}

function Replay({ id, r, rep, checkId }: { id: string; r: SetRecord; rep: number; checkId?: string }) {
  const { t, loc } = useI18n()
  const reduced = useReducedMotion()
  const ex = exerciseByNative(r.exercise)
  const ideal = animationOf(ex)
  const record = r.reps[rep - 1]
  const grades = repGrades(r)
  const track = useMemo(() => framesToTrack(record.frames), [record])
  const [layout, setLayout] = useState<'side' | 'over'>('side')
  const [playing, setPlaying] = useState(false)
  const clock = useRef<ReplayClock>({ t: track.peak, playing: false })
  const input = useRef<HTMLInputElement>(null)

  // The checks this rep missed, worst first; the one asked for (or the worst) is pinned on the body.
  const off = r.checks
    .map((c) => ({ c, g: c.grades[rep - 1], v: c.values[rep - 1] }))
    .filter((x) => x.g && x.g !== 'on_target')
    .sort((a, b) => (a.c.id === checkId ? -1 : b.c.id === checkId ? 1 : (b.g === 'fix' ? 1 : 0) - (a.g === 'fix' ? 1 : 0)))
  const advice = new Map(nextSteps(r).filter((s) => s.checkId).map((s) => [s.checkId!, s.title]))
  const pinned = off[0]
  const pin: JointName | undefined = pinned?.c.joints[0] ?? record.faults[0]?.joints[0]
  const faultJoints = pin ? [pin] : []

  const show = (v: number): void => {
    const el = input.current
    if (el) { el.value = String(Math.round(v * 1000)); el.style.setProperty('--p', `${v * 100}%`) }
  }
  useEffect(() => {
    clock.current.onTick = show
    show(clock.current.t)
  }, [])
  useEffect(() => { clock.current.playing = playing; clock.current.kick?.() }, [playing])

  const peak = track.peak
  const phases = [Math.max(0.08, peak - 0.1), 0.2, Math.max(0.08, 1 - peak - 0.1)]
  const bars = r.reps.map((x, i) => ({ number: x.number, score: x.score, grade: grades[i] }))

  if (!record.frames.length) {
    return (
      <main className="screen replay">
        <TopBar title={t('rep_of', { n: rep, total: r.reps.length })} sub={ex ? loc(ex.name) : r.exerciseTitle} />
        <div className="empty"><p>{t('no_frames')}</p></div>
      </main>
    )
  }

  const youLabel = pinned && (
    <div className={`pin ${pinned.g === 'fix' ? 'g-fix' : 'g-near'}`}>
      <b className="num">{t('now_value', { v: pinned.v })}</b>
      {pinned.c.aim && <span className="num">{t('aim_for', { a: pinned.c.aim })}</span>}
    </div>
  )
  const idealLabel = pinned?.c.aim && <div className="pin ideal"><b className="num">{pinned.c.aim}</b></div>

  return (
    <main className="screen replay" aria-labelledby="rp-title">
      <TopBar
        titleId="rp-title"
        title={t('rep_of', { n: rep, total: r.reps.length })}
        sub={ex ? loc(ex.name) : r.exerciseTitle}
        trailing={<span className="rp-score"><GradeMark grade={grades[rep - 1]} size={16} /><b className="num">{record.score}</b></span>}
      />
      <div className="rp-seg">
        <Segmented small label={t('side_by_side')} value={layout} onChange={setLayout}
          options={[{ value: 'side', label: t('side_by_side') }, { value: 'over', label: t('overlaid') }]} />
      </div>

      <section className="rp-stage">
        <ReplayStage
          className="rp-canvas"
          track={track}
          ideal={ideal}
          side={layout === 'side'}
          clock={clock}
          faultJoints={faultJoints}
          pin={pin}
          youLabel={youLabel}
          idealLabel={idealLabel}
          reduced={reduced}
          label={t('replay_figure')}
        />
        <motion.div className="who" animate={{ opacity: layout === 'side' ? 1 : 0.0 }}>
          <span className="you">{t('you_rep', { n: rep })}</span>
          {ideal && <span className="ideal">{t('ideal')}</span>}
        </motion.div>
      </section>

      <div className="pad scrub ltr">
        <motion.button type="button" className="play" aria-label={playing ? t('pause') : t('play')} onClick={() => setPlaying((p) => !p)} whileTap={{ scale: 0.92 }}>
          <Icon name={playing ? 'pause' : 'play'} />
        </motion.button>
        <div className="tl">
          <div className="ph" style={{ gridTemplateColumns: `${phases[0]}fr ${phases[1]}fr ${phases[2]}fr` }}>
            <span>{t('phase_down')}</span><span>{t('phase_bottom')}</span><span>{t('phase_up')}</span>
          </div>
          {pinned && <span className="mk" style={{ left: `${peak * 100}%` }}><GradeMark grade={pinned.g!} size={10} /></span>}
          <input
            ref={input}
            type="range"
            min={0}
            max={1000}
            defaultValue={Math.round(track.peak * 1000)}
            aria-label={t('position')}
            onPointerDown={() => setPlaying(false)}
            onInput={(e) => {
              const v = Number((e.target as HTMLInputElement).value) / 1000
              clock.current.t = v
              show(v)
              clock.current.kick?.()
            }}
          />
        </div>
      </div>

      <section className="pad faults">
        {off.length === 0 && <p className="t2 fault-none"><GradeMark grade="on_target" size={16} /> {t('no_faults')}</p>}
        {off.map((x, i) => (
          <motion.div key={x.c.id} className="f" {...rowIn(i, reduced)}>
            <GradeMark grade={x.g!} size={18} />
            <b>{x.c.title}</b>
            <em className="num">{x.c.aim ? t('now_aim', { v: x.v, a: x.c.aim }) : x.v}</em>
            {advice.get(x.c.id) && <p>{advice.get(x.c.id)}.</p>}
          </motion.div>
        ))}
        <p className="note est"><Icon name="info" />{t('estimated')}</p>
      </section>

      <section className="pad rp-reps">
        <RepStrip reps={bars} numbers height={34} selected={rep} reduced delay={0}
          onSelect={(n) => navigate(`/replay/${id}/${n}`, { replace: true })} />
      </section>
    </main>
  )
}
