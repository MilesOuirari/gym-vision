/**
 * Calisthenics: the skill you are after, large and moving; what stands between you and it; and
 * thirteen ladders to climb, each rung a figure a little higher than the one before.
 */
import { motion } from 'motion/react'
import { useEffect, useMemo, useRef, useState } from 'react'
import { navigate } from '../../app/router'
import { useReducedMotion } from '../../app/settings'
import { useI18n } from '../../i18n'
import { type Ladder, LADDERS, type SkillId, SKILLS, stateOf, wayTo, working } from '../../moves/ladders'
import { moveName } from '../../moves/words'
import { tired, useLog } from '../../person/log'
import { change, usePersonOr } from '../../person/person'
import { type P, usePersonWords } from '../../person/words'
import { aroundOf, buildSession, skillWork } from '../../session/build'
import { startSession } from '../../session/current'
import { useMemory } from '../../train/memory'
import { thing } from '../../train/things'
import { GhostButton, Pill, Segmented, TopBar } from '../../ui/controls'
import { Icon } from '../../ui/icons'
import { DUR, EASE } from '../../ui/motion'
import { Sheet } from '../../ui/Sheet'
import { MoveStage, Picture } from '../person/parts'
import '../../styles/person.css'

const BRANCHES = ['push', 'pull', 'middle', 'legs'] as const

export function CalisthenicsScreen() {
  const p = usePersonWords()
  const { lang } = useI18n()
  const reduced = useReducedMotion()
  const person = usePersonOr()
  const entries = useLog()
  const { machines } = useMemory()
  const passed = useMemo(() => new Set(person.passed), [person.passed])
  const goal: SkillId = person.skill ?? 'handstand'
  const [choosing, setChoosing] = useState(false)
  const [branch, setBranch] = useState<Ladder['branch']>(() => LADDERS.find((l) => l.rungs.some((r) => r.id === goal))?.branch ?? 'push')
  const left = wayTo(goal, passed)
  const total = wayTo(goal, new Set()).length
  const done = total - left.length
  const place = person.places.includes('park') || !person.gear.includes('bar') ? 'park' : 'home'
  const now = skillWork(person, goal, aroundOf(person, { place })).slice(0, 2)
  const train = (): void => startSession(buildSession(person, { focus: 'skill', skill: goal, place, minutes: person.minutes, known: machines, tired: tired(entries, Date.now()), turn: entries.length }))
  const name = moveName(goal, lang)
  return (
    <main className="screen pcali" aria-labelledby="cali-title">
      <TopBar title={p('way_calisthenics')} trailing={<button type="button" className="link" onClick={() => setChoosing(true)}>{p('cali_choose')}</button>} />
      <section className="pgoal">
        <MoveStage key={goal} id={goal} />
        <motion.div key={`${goal}t`} className="pgoal-t" initial={reduced ? { opacity: 0 } : { opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: DUR.sheet, ease: EASE.out }}>
          <small>{p('cali_goal')}</small><h1 id="cali-title" className={name.length > 13 ? 'long' : ''}>{name}</h1>
        </motion.div>
      </section>
      <section className="pad pway">
        <div className="pway-n"><b className="num">{left.length ? p('cali_steps', { n: done, total }) : p('cali_reached')}</b></div>
        <div className="pway-bar" aria-hidden="true">{Array.from({ length: total }, (_, i) => <motion.i key={i} data-on={i < done ? '' : undefined} initial={reduced ? false : { scaleY: 0 }} animate={{ scaleY: 1 }} transition={{ duration: DUR.std, delay: i * 0.02, ease: EASE.out }} style={{ height: 10 + (i / Math.max(1, total - 1)) * 34 }} />)}</div>
        {now.length > 0 && <><h3>{p('cali_next')}</h3><ul className="plist">{now.map((m) => <li key={m.id}><button type="button" onClick={() => navigate(`/move/${m.id}`)}><Picture id={m.id} size={64} /><span><b>{moveName(m.id, lang)}</b><small>{standard(p, m.id)}</small></span><Icon name="fwd" className="flip-rtl chev" /></button></li>)}</ul></>}
        <div className="pway-go"><Pill onClick={train}>{p('cali_train')}</Pill><GhostButton onClick={() => navigate('/park-training')}>{p('cali_whole')}</GhostButton></div>
      </section>

      <section className="pladders">
        <div className="pad"><Segmented label={p('cali_all')} value={branch} options={BRANCHES.map((b) => ({ value: b, label: p(`branch_${b}`) }))} onChange={setBranch} /></div>
        {LADDERS.filter((l) => l.branch === branch).map((l) => <LadderRow key={l.id} ladder={l} passed={passed} p={p} />)}
      </section>
      <div className="pad"><button type="button" className="row ptest-row" onClick={() => navigate('/profile/setup/level')}><span><b>{p('test')}</b><small>{p('test_sub')}</small></span><Icon name="fwd" className="flip-rtl chev" /></button></div>

      <Sheet open={choosing} onClose={() => setChoosing(false)} title={p('cali_choose')}>
        <p className="t2">{p('cali_pick_sub')}</p>
        <ul className="pskills">{SKILLS.map((s) => <li key={s}><button type="button" aria-pressed={s === goal} onClick={() => { change({ skill: s }); setBranch(LADDERS.find((l) => l.rungs.some((r) => r.id === s))!.branch); setChoosing(false) }}><Picture id={s} size={92} /><b>{moveName(s, lang)}</b></button></li>)}</ul>
      </Sheet>
    </main>
  )
}

export function standard(p: P, id: string): string {
  const r = LADDERS.flatMap((l) => l.rungs).find((x) => x.id === id)
  if (!r) return ''
  return `${p('m_standard')}: ${p('m_standard_n', { sets: r.pass.sets, n: amountOf(p, id, r.pass.n) })}`
}
const amountOf = (p: P, id: string, n: number): string => (isSecs(id) ? p('secs', { n }) : String(n))
const isSecs = (id: string): boolean => thing(id).unit === 'secs'

const STEP_W = 128
const RISE = 10
function LadderRow({ ladder, passed, p }: { ladder: Ladder; passed: ReadonlySet<string>; p: P }) {
  const { lang, rtl } = useI18n()
  const box = useRef<HTMLDivElement>(null)
  const at = working(ladder, passed)
  const i = at ? ladder.rungs.indexOf(at) : ladder.rungs.length - 1
  // start at the rung being worked on
  useEffect(() => { box.current?.scrollTo({ left: (rtl ? -1 : 1) * Math.max(0, (i - 0.6) * STEP_W) }) }, [i, rtl])
  const n = ladder.rungs.length
  return (
    <div className="pladder">
      <h3 className="pad">{p(`ladder_${ladder.id}`)}</h3>
      <div className="pladder-scroll" ref={box}>
        <ol style={{ height: 176 + (n - 1) * RISE }}>
          {ladder.rungs.map((r, k) => {
            const s = stateOf(r.id, passed)
            return (
              <li key={r.id} data-s={s} data-now={r === at && s === 'open' ? '' : undefined} style={{ width: STEP_W, marginBlockStart: (n - 1 - k) * RISE }}>
                <button type="button" onClick={() => navigate(`/move/${r.id}`)}>
                  <Picture id={r.id} size={100} />
                  <i />
                  <b>{moveName(r.id, lang)}</b>
                  <small>{s === 'passed' ? <Icon name="check" /> : null}{p(`st_${s}`)}</small>
                </button>
              </li>
            )
          })}
        </ol>
      </div>
    </div>
  )
}
