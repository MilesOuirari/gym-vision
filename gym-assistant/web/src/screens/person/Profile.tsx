/** Who the coach thinks you are, drawn on the body: as bright as you are strong. Everything can be changed here. */
import { makeT } from '../fuel/strings'
import { load as loadFuel } from '../fuel/store'
import { dropAll } from '../../body/scan'
import { useBodyWords } from '../../body/words'
import { useMemo, useState } from 'react'
import { back, navigate } from '../../app/router'
import { useReducedMotion, useSettings } from '../../app/settings'
import { pulseIn, ZONES } from '../../cardio/zones'
import type { MuscleId } from '../../contracts/body'
import { useI18n } from '../../i18n'
import { LADDERS, stateOf } from '../../moves/ladders'
import { moveName } from '../../moves/words'
import type { Job } from '../../moves/types'
import { log, useLog } from '../../person/log'
import { change, levelIn, maxPulse, people, type Person, usePersonOr } from '../../person/person'
import { checkIn, own } from '../../person/week'
import { usePersonWords } from '../../person/words'
import { current } from '../../session/current'
import { cardioPlan } from '../../cardio/current'
import { memory } from '../../train/memory'
import { loadText } from '../../train/words'
import { BodyStage } from '../../ui/BodyStage'
import { GhostButton, Pill, RoundButton, TopBar } from '../../ui/controls'
import { Icon } from '../../ui/icons'
import { Sheet } from '../../ui/Sheet'
import { PulseTap } from '../cardio/PulseTap'
import { useDayName } from './CoachToday'
import { gearName, placeName } from './parts'
import type { Step } from './Setup'
import '../../styles/person.css'

const AREAS = [
  { id: 'push', jobs: ['push', 'overhead', 'dip'], on: ['chest', 'front_delts', 'side_delts', 'triceps'] },
  { id: 'pull', jobs: ['pull', 'row'], on: ['lats', 'mid_back', 'biceps', 'rear_delts', 'forearms', 'upper_traps'] },
  { id: 'core', jobs: ['core'], on: ['abs', 'obliques', 'lower_back'] },
  { id: 'legs', jobs: ['legs', 'hinge'], on: ['quads', 'hamstrings', 'glutes', 'calves'] },
] as const satisfies ReadonlyArray<{ id: string; jobs: readonly Job[]; on: readonly MuscleId[] }>
export const areaLevel = (p: Person, jobs: readonly Job[]): number => Math.max(1, Math.round(jobs.reduce((a, j) => a + levelIn(p, j), 0) / jobs.length))

export function ProfileScreen() {
  const p = usePersonWords()
  const { lang, t, rtl } = useI18n()
  const { units } = useSettings()
  const reduced = useReducedMotion()
  const d = usePersonOr()
  const entries = useLog()
  const dayName = useDayName()
  const [turned, setTurned] = useState(false)
  const [asking, setAsking] = useState(false)
  const [changing, setChanging] = useState(false)
  const [tapping, setTapping] = useState(false)
  const levels = useMemo(() => AREAS.map((a) => ({ ...a, n: areaLevel(d, a.jobs) })), [d])
  const heat = useMemo(() => Object.fromEntries(levels.flatMap((a) => a.on.map((m) => [m, Math.min(1, 0.12 + a.n * 0.1)]))) as Partial<Record<MuscleId, number>>, [levels])
  const passed = new Set(d.passed)
  const steps = LADDERS.flatMap((l) => l.rungs).filter((r) => stateOf(r.id, passed) === 'passed').length
  const hours = entries.reduce((a, e) => a + e.minutes, 0) / 60
  const kg = `${loadText(d.basics.weightKg, units, lang)} ${t(units === 'kg' ? 'kg' : 'lb')}`
  const list = (xs: readonly string[]): string => new Intl.ListFormat(lang, { type: 'unit' }).format(xs)
  const body = useBodyWords()
  const foodT = makeT(lang)
  const eats = loadFuel().profile
  const rows: ReadonlyArray<readonly [Step, string, string]> = [
    ['you', p('p_you'), list([p(d.basics.sex), p('years_n', { n: d.basics.age }), `${d.basics.heightCm} ${p('cm')}`, kg])],
    ['aim', p('p_aim'), list([...d.aims.map((a) => p(`aim_${a}`)), ...(d.skill ? [moveName(d.skill, lang)] : [])])],
    ['when', p('p_days'), `${list(d.days.map((n) => dayName(new Date(2024, 0, n).getTime())))} · ${p('n_min', { n: d.minutes })} · ${list(d.places.map((x) => placeName(p, x)))}`],
    ['have', p('p_have'), list([...(d.gear.length ? d.gear.map((g) => gearName(p, g)) : [gearName(p, 'wall'), gearName(p, 'chair'), gearName(p, 'table')]), ...(d.quiet ? [p('quiet')] : [])])],
    ['level', p('p_level'), list([`${p('best_push')} ${d.best.push}`, `${p('best_pull')} ${d.best.pull}`, `${p('best_squat')} ${d.best.squat}`, `${p('best_plank')} ${p('secs', { n: d.best.plank })}`])],
    ['food', p('p_food'), eats ? list([foodT(`diet_${eats.diet}`), ...(eats.avoid.length ? [`${foodT('avoid')}: ${eats.avoid.map((x) => foodT(`av_${x}` as 'av_fish')).join(', ')}`] : [])]) : '–'],
    ['health', p('p_health'), list([p(d.care ? 'health_gentle' : 'health_fine'), ...d.sore.map((s) => p(`part_${s}` as 'part_knee'))])],
  ]
  const forget = (): void => {
    dropAll()
    people.set(null); log.set([]); checkIn.set(null); own.set(null); current.set(null); cardioPlan.set(null)
    memory.set((m) => ({ ...m, machines: {}, workouts: [] }))
    setAsking(false)
    navigate('/today', { replace: true })
  }
  const answers = rows.map(([step, name, value]) => <button key={step} type="button" className="row" onClick={() => { setChanging(false); navigate(`/profile/setup/${step}`) }}><span><small>{name}</small><b>{value}</b></span><Icon name="fwd" className="flip-rtl chev" /></button>)
  return (
    <main className="screen pprofile" aria-labelledby="profile-title">
      <TopBar titleId="profile-title" title={p('profile')} trailing={<RoundButton label={t('settings')} onClick={() => navigate('/settings')}><Icon name="gear" /></RoundButton>} onBack={() => back()} />
      <section className="hero pstrong">
        <BodyStage className="hero-stage" heat={heat} yaw={turned ? 168 : rtl ? 14 : -14} drift reduced={reduced} focus={{ center: [rtl ? 0.3 : -0.3, 0.93, 0], size: [1.45, 1.92, 0.5] }} label={levels.map((a) => `${p(`area_${a.id}`)} ${p('lvl', { n: a.n })}`).join(', ')} onTap={() => setTurned((x) => !x)} />
        <div className="plan-title"><h2 className={`disp-xl ${(d.name || p('strength_map')).length > 11 ? 'long' : ''}`}>{d.name || p('strength_map')}</h2><p>{p('strength_sub')}</p></div>
        <ul className="plevels">{levels.map((a) => <li key={a.id}><span>{p(`area_${a.id}`)}</span><i aria-label={p('lvl', { n: a.n })}>{Array.from({ length: 10 }, (_, i) => <u key={i} data-on={i < a.n ? Math.min(5, 1 + Math.floor(a.n / 2)) : undefined} />)}</i></li>)}</ul>
      </section>
      <div className="pad pchange"><GhostButton className="with-icon" onClick={() => setChanging(true)}><Icon name="edit" />{p('profile_change')}</GhostButton></div>
      <dl className="pad pstats"><div><dt>{p('sessions')}</dt><dd className="num">{entries.length}</dd></div><div><dt>{p('hours')}</dt><dd className="num">{new Intl.NumberFormat(lang === 'ar' ? 'ar-TN-u-nu-latn' : lang, { maximumFractionDigits: hours < 10 ? 1 : 0 }).format(hours)}</dd></div><div><dt>{p('skills_passed')}</dt><dd className="num">{steps}</dd></div></dl>

      <section className="pad psec">
        <div className="ppulse">
          <div><span>{p('resting')}</span><b className="num">{d.pulse === null ? p('resting_none') : p('bpm', { n: d.pulse })}</b></div>
          <div><span>{p('max_pulse')}</span><b className="num">{p('bpm', { n: maxPulse(d.basics.age) })}</b></div>
          <GhostButton onClick={() => setTapping(true)}>{p('my_pulse')}</GhostButton>
        </div>
        <ol className="pzones">{ZONES.map((z) => { const [lo, hi] = pulseIn(z, d.basics.age, d.pulse); return <li key={z}><i data-z={z} /><span>{p(`zone_${z}`)}</span><b className="num ltr">{p('bpm_range', { lo, hi })}</b></li> })}</ol>
        {d.pulse === null && <p className="t3 psmall">{p('zones_est')}</p>}
      </section>

      <section className="pad psec panswers">{([['/body', body('title'), body('row_sub')], ['/downloads', body('d_title'), body('d_sub')]] as const).map(([to, a, b]) => <button key={to} type="button" className="row" onClick={() => navigate(to)}><span><b>{a}</b><small>{b}</small></span><Icon name="fwd" className="flip-rtl" /></button>)}</section>
      <section className="pad psec panswers">{answers}</section>
      <section className="pad psec"><p className="note"><Icon name="shield" />{p('on_phone')}</p><button type="button" className="link" onClick={() => setAsking(true)}>{p('forget')}</button></section>

      <Sheet open={changing} onClose={() => setChanging(false)} title={p('profile_change')}><div className="panswers">{answers}</div></Sheet>
      <Sheet open={asking} onClose={() => setAsking(false)} title={p('forget')}>
        <p className="t2">{p('forget_text')}</p>
        <div className="train-two"><GhostButton onClick={forget}>{p('forget_yes')}</GhostButton><Pill small onClick={() => setAsking(false)}>{p('close')}</Pill></div>
      </Sheet>
      <Sheet open={tapping} onClose={() => setTapping(false)} title={p('my_pulse')}><PulseTap resting onSave={(n) => { change({ pulse: n }); setTapping(false) }} /></Sheet>
    </main>
  )
}
