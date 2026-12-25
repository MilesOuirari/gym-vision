/**
 * A session for here and now: time, focus, what is there. Every change shows at once, on the
 * body and in the list below it; starting is always one tap away.
 */
import { AnimatePresence, motion } from 'motion/react'
import { useMemo, useState } from 'react'
import { useReducedMotion } from '../../app/settings'
import { navigate } from '../../app/router'
import { useI18n } from '../../i18n'
import { hasMove } from '../../moves/list'
import type { Need } from '../../moves/types'
import { tired, useLog } from '../../person/log'
import { change, GEAR, HOME_ALWAYS, type Place, usePersonOr } from '../../person/person'
import { usePersonWords } from '../../person/words'
import { buildSession, type Focus, heatOf, minutesOf } from '../../session/build'
import { startSession } from '../../session/current'
import { equipmentOf, type Kit, KITS } from '../../train/machines'
import { useMemory } from '../../train/memory'
import { useAmount } from '../../train/TrainScreen'
import { machineName } from '../../train/words'
import { BodyStage } from '../../ui/BodyStage'
import { Pill, Segmented, TopBar } from '../../ui/controls'
import { Icon } from '../../ui/icons'
import { DUR, EASE } from '../../ui/motion'
import { focusName, gearName, Many, Pick, Picture, Switch } from '../person/parts'
import '../../styles/person.css'

const FOCI: Record<Place, readonly Focus[]> = { gym: ['full', 'upper', 'lower', 'push', 'pull', 'core'], home: ['full', 'upper', 'lower', 'core', 'light'], park: ['full', 'skill', 'push', 'pull', 'lower', 'core'] }
const TIMES = [10, 15, 20, 30, 45, 60] as const

export function BuildScreen({ place, focus: first }: { place: Place; focus?: Focus }) {
  const p = usePersonWords()
  const { lang, rtl } = useI18n()
  const reduced = useReducedMotion()
  const person = usePersonOr()
  const entries = useLog()
  const { machines } = useMemory()
  const amount = useAmount()
  const [minutes, setMinutes] = useState<number>(() => TIMES.reduce((a, b) => (Math.abs(b - person.minutes) < Math.abs(a - person.minutes) ? b : a)))
  const [focus, setFocus] = useState<Focus>(first && FOCI[place].includes(first) ? first : 'full')
  const [style, setStyle] = useState<'sets' | 'circuit' | null>(null)
  const [mix, setMix] = useState(0)
  const home = place === 'home'
  const s = useMemo(() => buildSession(person, { focus, place, minutes, style: style ?? undefined, turn: entries.length, mix, known: machines, tired: tired(entries, Date.now()) }), [person, focus, place, minutes, style, mix, machines, entries])
  const heat = useMemo(() => heatOf(s.steps), [s])
  const main = s.steps.filter((x) => x.role === 'main')
  return (
    <main className="screen fixed pbuild" aria-labelledby="build-title">
      <TopBar titleId="build-title" title={p(`build_${place}`)} sub={p(`build_${place}_sub`)} />
      <div className="pbuild-body">
        <section className="pbuild-hero">
          <BodyStage className="hero-stage" heat={heat} sweep yaw={rtl ? 14 : -14} drift reduced={reduced} focus={{ center: [rtl ? 0.36 : -0.36, 0.95, 0], size: [1.5, 1.95, 0.5] }} label={focusName(p, focus)} />
          <div className="pbuild-num"><small>{p('n_moves', { n: main.length })}</small><AnimatePresence mode="popLayout" initial={false}><motion.b key={minutesOf(s)} className="num" initial={{ opacity: 0, y: 14 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: -14 }} transition={{ duration: DUR.std, ease: EASE.out }}>{minutesOf(s)}</motion.b></AnimatePresence><span>{p('unit_min')}</span></div>
        </section>
        <div className="pad">
          <Pick className="times" label={p('time')} value={minutes} options={TIMES.map((n) => ({ value: n, label: <span className="num">{n}</span> }))} onChange={setMinutes} />
          <Pick label={p('body_part')} value={focus} options={FOCI[place].map((f) => ({ value: f, label: focusName(p, f) }))} onChange={setFocus} />
          {place === 'gym' && <Many<Kit> label={p('train_with')} value={person.kits} options={KITS.map((k) => ({ value: k, label: p(`kit_${k}`) }))} onChange={(kits) => { if (kits.length) change({ kits }) }} />}
          {home && <Many<Need> label={p('use')} value={person.gear} options={GEAR.filter((g) => !HOME_ALWAYS.includes(g)).map((g) => ({ value: g, label: gearName(p, g) }))} onChange={(gear) => change({ gear })} />}
          {place !== 'gym' && focus !== 'light' && focus !== 'skill' && <div className="pstyle"><Segmented label={p('style_sets')} value={s.style} options={[{ value: 'sets', label: p('style_sets') }, { value: 'circuit', label: p('style_circuit') }]} onChange={setStyle} /><p>{p(`style_${s.style}_sub`)}</p></div>}
          {home && <Switch label={p('quiet')} sub={p('quiet_sub')} on={person.quiet} onChange={(quiet) => change({ quiet })} />}
          <div className="plist-head"><h3>{p('warm_up')}</h3><button type="button" className="link" onClick={() => setMix((n) => n + 1)}><Icon name="swap" />{p('mix')}</button></div>
          <ol className="plist">
            <AnimatePresence mode="popLayout" initial={false}>
              {main.map((x) => (
                <motion.li key={x.id} layout={!reduced} initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} transition={{ duration: DUR.std, ease: EASE.out }}>
                  <button type="button" onClick={() => navigate(hasMove(x.id) ? `/move/${x.id}` : `/equipment/${equipmentOf(x.id)}`)}>
                    <Picture id={x.id} size={64} /><span><b>{machineName(x.id, lang)}</b><small className="num">{amount({ ...x, load: 0 })}</small></span><Icon name="fwd" className="flip-rtl chev" />
                  </button>
                </motion.li>
              ))}
            </AnimatePresence>
          </ol>
          {place === 'gym' && person.never.length > 0 && (
            <div className="pnever"><h3>{p('not_planned')}</h3><ul>{person.never.map((id) => <li key={id}><button type="button" aria-label={`${p('plan_again')}: ${machineName(id, lang)}`} onClick={() => change({ never: person.never.filter((x) => x !== id) })}>{machineName(id, lang)}<Icon name="x" /></button></li>)}</ul></div>
          )}
        </div>
      </div>
      <footer className="pfoot"><Pill onClick={() => startSession(s)}>{p('start')}</Pill></footer>
    </main>
  )
}
