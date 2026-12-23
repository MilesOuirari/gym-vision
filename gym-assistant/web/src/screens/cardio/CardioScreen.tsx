/** Cardio: what to do, how, and how long. The skyline shows the whole session before it starts. */
import { useMemo, useState } from 'react'
import { navigate } from '../../app/router'
import { ACTIVITIES, type Activity, ACTIVITY_IDS, activitiesFor, buildCardio, LONGEST, RUN_STEPS, type Style, stylesFor, totalSecs } from '../../cardio/plan'
import { cardioPlan } from '../../cardio/current'
import { pulseIn, type Zone } from '../../cardio/zones'
import { addDays, mondayOf, useLog, within } from '../../person/log'
import { gearAt, type Person, type Place, usePersonOr } from '../../person/person'
import { activeMinutes } from '../../person/week'
import { type P, usePersonWords } from '../../person/words'
import { useI18n } from '../../i18n'
import { moveName } from '../../moves/words'
import { Pill, TopBar } from '../../ui/controls'
import { Dial, MoveStage, Pick, Picture } from '../person/parts'
import { ZoneShape } from './ZoneShape'
import '../../styles/person.css'

export const demoOf = (a: Activity): string => ACTIVITIES[a].demo.move ?? ACTIVITIES[a].demo.equipment!
export const placeForCardio = (p: Person, a: Activity): Place => p.places.find((x) => ACTIVITIES[a].places.includes(x)) ?? ACTIVITIES[a].places[0]
const time = (p: P, s: number): string => (s % 60 && s < 180 ? p('secs', { n: s }) : p('n_min', { n: Math.round(s / 60) }))

export function CardioScreen() {
  const p = usePersonWords()
  const { lang } = useI18n()
  const person = usePersonOr()
  const entries = useLog()
  const can = useMemo(() => { const x = new Set((['park', 'gym', 'home'] as const).flatMap((pl) => activitiesFor(person, pl))); return ACTIVITY_IDS.filter((a) => x.has(a)) }, [person])
  const likes = useMemo(() => can.filter((a) => person.places.some((pl) => ACTIVITIES[a].places.includes(pl))), [can, person.places])
  const [picked, setActivity] = useState<Activity | null>(null)
  const activity = picked && can.includes(picked) ? picked : (likes.includes('run') ? 'run' : likes[0] ?? can[0])
  const styles = stylesFor(person, activity)
  const [wanted, setStyle] = useState<Style | null>(null)
  const style = wanted && styles.includes(wanted) ? wanted : styles[0]
  const [minutes, setMinutes] = useState(Math.min(60, Math.max(15, person.minutes)))
  const fixed = style === 'walk_run'
  const place = placeForCardio(person, activity)
  const plan = useMemo(() => buildCardio(person, activity, style, fixed ? 60 : minutes, place, gearAt(person, place)), [person, activity, style, fixed, minutes, place])
  const hardest = Math.max(...plan.stretches.map((s) => s.zone)) as Zone
  const [lo, hi] = pulseIn(hardest, person.basics.age, person.pulse)
  const monday = mondayOf(Date.now())
  const active = activeMinutes(within(entries, monday, addDays(monday, 7)))
  const step = RUN_STEPS[Math.min(person.runStep, RUN_STEPS.length - 1)]
  const total = Math.round(totalSecs(plan) / 60)
  const work = plan.stretches.filter((s) => s.part === 'work')
  return (
    <main className="screen fixed pcardio" aria-labelledby="cardio-title">
      <TopBar title={p('cardio')} sub={p('cardio_sub')} titleId="cardio-title" trailing={<span className="pactive"><b className="num">{active}</b><small>{p('of_150')} {p('unit_min')}</small><span className="sr-only">{p('active_week')}</span></span>} />
      <div className="pbuild-body">
        <section className="pcardio-hero">
          <MoveStage id={demoOf(activity)} orbit={false} speed={[0.8, 0.95, 1.05, 1.15, 1.25][hardest - 1]} />
          <div className="pbuild-num"><b className="num">{total}</b><span>{p('unit_min')}</span></div>
        </section>
        <ul className="pacts" aria-label={p('cardio')}>{can.map((a) => <li key={a}><button type="button" aria-pressed={a === activity} onClick={() => setActivity(a)}><Picture id={demoOf(a)} size={72} /><b>{p(`act_${a}`)}</b></button></li>)}</ul>
        <div className="pad">
          <div className="pshape">
            <ZoneShape stretches={plan.stretches} label={p(`st_${style}`)} tall />
            <p><b>{p('zone_n', { n: hardest })} · {p(`zone_${hardest}`)}</b><span className="num ltr">{p('bpm_range', { lo, hi })}</span></p>
          </div>
          {styles.length > 1 && <Pick hide label={p('cardio')} value={style} options={styles.map((s) => ({ value: s, label: p(`st_${s}`) }))} onChange={setStyle} />}
          <p className="t2 pcardio-sub">{fixed ? p(step[1] ? 'run_step' : 'run_step_whole', { n: Math.min(person.runStep, RUN_STEPS.length - 1) + 1, total: RUN_STEPS.length, run: time(p, step[0]), walk: time(p, step[1]), times: step[2] }) : p(`st_${style}_sub`)}</p>
          <p className="pcardio-talk">{p(`talk_${hardest}`)}</p>
          {!fixed && <Dial label={p('time')} value={Math.min(minutes, LONGEST[style])} min={10} max={Math.min(75, LONGEST[style])} step={5} text={<>{Math.min(minutes, LONGEST[style])}<small>{p('unit_min')}</small></>} onChange={setMinutes} />}
          {plan.stretches.some((s) => s.move && s.part === 'work') && <ul className="pcirc">{[...new Set(work.map((s) => s.move!))].map((m) => <li key={m}><button type="button" onClick={() => navigate(`/move/${m}`)}><Picture id={m} size={76} /><b>{moveName(m, lang)}</b></button></li>)}</ul>}
          <p className="t3 psmall">{person.pulse === null ? p('zones_est') : ''} {p('cardio_stop')}</p>
        </div>
      </div>
      <footer className="pfoot"><Pill onClick={() => { cardioPlan.set(plan); navigate('/cardio/go') }}>{p('start')}</Pill></footer>
    </main>
  )
}
