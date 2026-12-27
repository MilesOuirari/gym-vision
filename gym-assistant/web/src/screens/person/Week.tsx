/** The week: what comes on which day and why, what the last seven days did to the body, and what the coach noticed. */
import { useMemo, useState } from 'react'
import { navigate } from '../../app/router'
import { useReducedMotion, useSettings } from '../../app/settings'
import type { MuscleId } from '../../contracts/body'
import { useI18n } from '../../i18n'
import { addDays, dayStart, setsPerMuscle, within } from '../../person/log'
import { type Fact, facts } from '../../person/week'
import { useToday } from '../../person/use'
import { type P, usePersonWords } from '../../person/words'
import { thing } from '../../train/things'
import { isPins } from '../../train/memory'
import { loadText, machineName, wordsIn } from '../../train/words'
import { BodyStage } from '../../ui/BodyStage'
import { TopBar } from '../../ui/controls'
import { Icon } from '../../ui/icons'
import { useDayName } from './CoachToday'
import { whyText } from './names'
import { focusName, muscleTitle, placeName } from './parts'
import '../../styles/person.css'

/** Ten good sets a week is where most of the growth is; the figure is as bright as a muscle is close to that. */
const ENOUGH = 10

export function useFactText(): (f: Fact) => string {
  const p = usePersonWords()
  const { lang, t } = useI18n()
  const { units } = useSettings()
  return (f) => {
    switch (f.k) {
      case 'better': case 'heavier': {
        const n = (x: number): string => (f.k === 'heavier' ? isPins(f.id) ? wordsIn(lang)('pins_n', { n: loadText(x, 'pins', lang) }) : `${loadText(x, units, lang)} ${t(units === 'kg' ? 'kg' : 'lb')}` : thing(f.id).unit === 'secs' ? p('secs', { n: x }) : p('reps', { n: x }))
        return p(`fact_${f.k}`, { name: machineName(f.id, lang), from: n(f.from), to: n(f.to), weeks: f.weeks })
      }
      case 'low': return p('fact_low', { muscle: muscleTitle(f.muscle, lang), n: f.sets })
      case 'active': return p('fact_active', { n: f.minutes, goal: f.goal })
      case 'streak': return p('fact_streak', { n: f.weeks })
      case 'pause': return p('fact_pause', { n: f.days })
      default: return p('fact_all_hard')
    }
  }
}

export function WeekScreen() {
  const p = usePersonWords()
  const { lang } = useI18n()
  const reduced = useReducedMotion()
  const { person, week, log } = useToday()
  const dayName = useDayName()
  const text = useFactText()
  const [back, setBack] = useState(false)
  const now = Date.now()
  const sets = useMemo(() => setsPerMuscle(within(log, addDays(dayStart(Date.now()), -6), Date.now() + 1)), [log])
  const heat = useMemo(() => Object.fromEntries(Object.entries(sets).map(([m, n]) => [m, Math.min(1, 0.15 + (0.85 * n) / ENOUGH)])) as Partial<Record<MuscleId, number>>, [sets])
  const most = (Object.entries(sets) as [MuscleId, number][]).sort((a, b) => b[1] - a[1]).slice(0, 5)
  const why = week.today.why.filter((w) => w.k !== 'done').slice(0, 3)
  return (
    <main className="screen pweek" aria-labelledby="week-title">
      <TopBar titleId="week-title" title={p('week')} />
      <ol className="pad pdayslist">
        {week.days.map((d) => (
          <li key={d.at} data-s={d.status}>
            <span className="when"><b>{dayName(d.at)}</b><small className="num">{new Date(d.at).getDate()}</small></span>
            <span className="what">
              <b>{d.focus ? focusName(p, d.focus) : p(d.status === 'missed' ? 'day_missed' : 'day_rest')}</b>
              {d.status === 'done' ? <small>{p('day_done')} · {p('n_min', { n: Math.round(d.done.reduce((a, e) => a + e.minutes, 0)) })}</small> : d.place && <small>{placeName(p, d.place)}</small>}
            </span>
            {d.status === 'done' ? <Icon name="check" className="ok" /> : d.status === 'today' ? <button type="button" className="ghostbtn" onClick={() => navigate('/today')}>{p('day_today')}</button> : null}
          </li>
        ))}
      </ol>
      {why.length > 0 && week.today.focus && <section className="pad psec"><h3>{p('why')}</h3><ul className="plain">{why.map((w, i) => <li key={i}>{whyText(p, w, lang)}</li>)}</ul></section>}

      <section className="psec pbalance">
        <h3 className="pad">{p('balance')}</h3>
        <BodyStage className="pbody" heat={heat} yaw={back ? 180 : -12} drift reduced={reduced} focus={{ center: [0, 0.93, 0], size: [0.8, 1.95, 0.5] }} label={most.map(([m]) => muscleTitle(m, lang)).join(', ')} onTap={() => setBack((x) => !x)} />
        {most.length
          ? <ul className="pad pbars">{most.map(([m, n]) => <li key={m}><span>{muscleTitle(m, lang)}</span><i><u style={{ inlineSize: `${Math.min(100, (n / Math.max(ENOUGH, most[0][1])) * 100)}%` }} /></i><b className="num">{Math.round(n)}</b></li>)}</ul>
          : <p className="pad t2">{p('balance_none')}</p>}
      </section>

      <section className="pad psec"><h3>{p('noticed')}</h3><ul className="plain">{facts(person, log, now).map((f, i) => <li key={i}>{text(f)}</li>)}</ul></section>
      <section className="pad psec"><details className="pmore"><summary>{p('how_decides')}<Icon name="plus" /></summary><p>{p('how_decides_text')}</p></details></section>
    </main>
  )
}
export type { P }
