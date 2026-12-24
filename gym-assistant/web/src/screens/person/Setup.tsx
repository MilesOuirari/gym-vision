/**
 * A few short questions. The figure answers along: it shows the body you are building, the skill
 * you want, what is at home, and the movement you are asked about.
 */
import { AnimatePresence, motion } from 'motion/react'
import { useMemo, useState } from 'react'
import { back, navigate } from '../../app/router'
import { useReducedMotion, useSettings } from '../../app/settings'
import type { MuscleId } from '../../contracts/body'
import { useI18n } from '../../i18n'
import { SKILLS, type SkillId } from '../../moves/ladders'
import { moveName } from '../../moves/words'
import { type Aim, AIMS, type Best, change, GEAR, type Person, PLACES, rungsFrom, type Since, usePersonOr } from '../../person/person'
import { AVOID, DIETS, foodProfile, followAim } from '../../person/orders'
import { usePersonWords } from '../../person/words'
import type { BodyPart } from '../../train/machines'
import { BodyStage } from '../../ui/BodyStage'
import { GhostButton, Pill, RoundButton, Segmented } from '../../ui/controls'
import { Icon } from '../../ui/icons'
import { DUR, EASE } from '../../ui/motion'
import { load as loadFuel } from '../fuel/store'
import { makeT } from '../fuel/strings'
import type { Profile } from '../../contracts/nutrition'
import { Dial, gearName, Many, MoveStage, Pick, placeName, Switch } from './parts'
import '../../styles/person.css'

export const STEPS = ['you', 'aim', 'when', 'have', 'food', 'health', 'level'] as const
/** The best sets are not asked for in the beginning: they are guessed from the experience and learnt from training. */
const ASKED: readonly Step[] = STEPS.filter((s) => s !== 'level')
export type Step = (typeof STEPS)[number]
const SORE: readonly BodyPart[] = ['knee', 'back', 'shoulder', 'elbow', 'wrist', 'neck', 'hip', 'ankle']
const SORE_AT: Partial<Record<BodyPart, readonly MuscleId[]>> = { knee: ['quads'], back: ['lower_back'], shoulder: ['front_delts', 'rear_delts'], elbow: ['forearms'], wrist: ['forearms'], neck: ['upper_traps'], hip: ['hip_flexors', 'glutes'], ankle: ['calves'] }
const AIM_HEAT: Record<Aim, Partial<Record<MuscleId, number>>> = {
  muscle: { chest: 1, lats: 1, quads: 1, biceps: 0.8, triceps: 0.8, front_delts: 0.8, glutes: 0.8, hamstrings: 0.7 },
  strength: { quads: 1, glutes: 1, lower_back: 0.9, chest: 0.9, lats: 0.9, hamstrings: 0.8, upper_traps: 0.7 },
  fat: { abs: 1, quads: 0.7, glutes: 0.7, obliques: 0.8 },
  endurance: { quads: 0.8, calves: 1, hamstrings: 0.8, glutes: 0.7 },
  skills: { abs: 1, front_delts: 1, lats: 1, forearms: 0.8 },
  health: { quads: 0.6, chest: 0.6, mid_back: 0.6, abs: 0.6, glutes: 0.6 },
}
const GEAR_SHOWS: Record<string, string> = { bar: 'pull_up', band: 'band_row', dumbbells: 'dumbbell_row', backpack: 'backpack_squat', rope: 'jump_rope', parallettes: 'l_sit', rings: 'ring_dip', anchor: 'nordic_curl' }
interface Eats { diet: Profile['diet']; avoid: string[]; mealsPerDay: Profile['mealsPerDay'] }
/** A usual best set for the experience, a little on the low side. */
const bestFor = (since: Since, sex: 'male' | 'female'): Best => { const m = sex === 'male'; return since === 'new' ? { push: m ? 5 : 2, pull: 0, squat: 15, plank: 20 } : since === 'some' ? { push: m ? 15 : 8, pull: m ? 4 : 1, squat: 30, plank: 60 } : { push: m ? 30 : 18, pull: m ? 10 : 4, squat: 50, plank: 120 } }
const TESTS = [['push', 'push_up', 0, 60, 1], ['pull', 'pull_up', 0, 25, 1], ['squat', 'squat', 0, 100, 5], ['plank', 'plank', 0, 180, 5]] as const

/** `leave`: it stands in the place of a tab's page and says when that page can come. */
export function PersonSetup({ only, leave }: { only?: Step; leave?: () => void }) {
  const p = usePersonWords()
  const { lang, rtl, t } = useI18n()
  const { units } = useSettings()
  const reduced = useReducedMotion()
  const known = usePersonOr()
  const [d, setD] = useState<Person>(known)
  const steps = only ? [only] : ASKED.filter((s) => s !== 'have' || d.places.includes('home'))
  const [at, setAt] = useState(0)
  const [dir, setDir] = useState(1)
  const [test, setTest] = useState<(typeof TESTS)[number][0]>('push')
  const [gear, setGear] = useState<string>(d.gear[0] ?? 'backpack')
  const step = steps[Math.min(at, steps.length - 1)]
  const [eats, setEats] = useState<Eats>(() => { const f = loadFuel().profile; return { diet: f?.diet ?? 'none', avoid: f?.avoid ?? [], mealsPerDay: f?.mealsPerDay ?? 4 } })
  const fuel = makeT(lang)
  // Nobody is healthy by default: the health question waits for an answer.
  const [answered, setAnswered] = useState(known.asked)
  const set = (part: Partial<Person>): void => setD((x) => ({ ...x, ...part }))
  const basics = (part: Partial<Person['basics']>): void => set({ basics: { ...d.basics, ...part } })
  const go = (to: number): void => { setDir(to > at ? 1 : -1); setAt(to) }
  const last = at >= steps.length - 1
  const finish = (): void => {
    const best = JSON.stringify(d.best) !== JSON.stringify(known.best) || !known.asked
    const passed = best ? [...new Set([...d.passed, ...rungsFrom(d.best, d.since)])] : d.passed
    change({ ...d, passed, asked: true, since_at: known.since_at || Date.now(), aims: d.aims.length ? d.aims : ['health'], days: d.days.length ? [...d.days].sort() : [1, 3, 5], places: d.places.length ? d.places : ['home'] })
    if (only === 'food' || !only) { foodProfile(eats); followAim() }
    if (leave) leave()
    else if (only) back()
    else navigate('/today', { replace: true })
  }
  const next = (): void => (last ? finish() : go(at + 1))

  const heat = useMemo(() => {
    if (step === 'aim') return Object.assign({}, ...[...d.aims].reverse().map((a) => AIM_HEAT[a])) as Partial<Record<MuscleId, number>>
    if (step === 'health') return Object.fromEntries(d.sore.flatMap((x) => (SORE_AT[x] ?? []).map((m) => [m, 1]))) as Partial<Record<MuscleId, number>>
    return {}
  }, [step, d.aims, d.sore])
  const shows = step === 'level' ? TESTS.find((x) => x[0] === test)![1] : step === 'have' ? GEAR_SHOWS[gear] : step === 'aim' && d.aims.includes('skills') && d.skill ? d.skill : step === 'when' ? (d.places.includes('park') ? 'walk' : 'march') : null
  const x = (rtl ? -1 : 1) * 36 * dir
  const lb = 0.45359237
  const dayName = (n: number): string => new Intl.DateTimeFormat(lang === 'ar' ? 'ar-TN-u-nu-latn' : lang, { weekday: 'short' }).format(new Date(2024, 0, n))

  return (
    <main className={`screen fixed psetup ${leave ? 'in-tab' : ''}`}>
      <div className="bar">
        {leave ? <div /> : <RoundButton label={p(at && !only ? 'back' : 'close')} onClick={() => (at && !only ? go(at - 1) : back())}><Icon name={at && !only ? 'back' : 'x'} className="flip-rtl" /></RoundButton>}
        {!only && <div className="psetup-prog" role="progressbar" aria-valuemin={1} aria-valuemax={steps.length} aria-valuenow={at + 1} aria-label={p('step_of', { n: at + 1, total: steps.length })}>{steps.map((s, i) => <i key={s}><motion.u initial={false} animate={{ scaleX: i <= at ? 1 : 0 }} transition={{ duration: DUR.sheet, ease: EASE.out }} /></i>)}</div>}
        <div />
      </div>
      <div className="psetup-figure">
        {shows
          ? <MoveStage key={shows} id={shows} orbit={false} />
          : <BodyStage heat={heat} yaw={step === 'health' && d.sore.length > 0 && d.sore.every((s) => s === 'back') ? 165 : -12} drift reduced={reduced} orbit={false} focus={{ center: [0, 0.95, 0], size: [0.7, 1.95, 0.5] }} label="" />}
      </div>
      <div className="psetup-body">
        <AnimatePresence mode="wait" initial={false}>
          <motion.section key={step} initial={reduced ? { opacity: 0 } : { opacity: 0, x }} animate={{ opacity: 1, x: 0 }} exit={reduced ? { opacity: 0 } : { opacity: 0, x: -x, transition: { duration: 0.14 } }} transition={{ duration: DUR.std, ease: EASE.out }}>
            <header><h1>{p(`q_${step}`)}</h1><p>{p(`q_${step}_sub`)}</p></header>
            {step === 'you' && (
              <>
                <label className="ptext"><span>{p('name')}</span><input value={d.name} maxLength={24} placeholder={p('name_hint')} autoComplete="off" onChange={(e) => set({ name: e.target.value })} /></label>
                <div className="pseg"><span>{p('sex')}</span><Segmented label={p('sex')} value={d.basics.sex} options={[{ value: 'male', label: p('male') }, { value: 'female', label: p('female') }]} onChange={(sex) => basics({ sex })} /></div>
                <Dial label={p('age')} value={d.basics.age} min={14} max={90} text={d.basics.age} onChange={(age) => basics({ age })} />
                <Dial label={p('height')} value={d.basics.heightCm} min={140} max={210} text={<>{d.basics.heightCm}<small>{p('cm')}</small></>} onChange={(heightCm) => basics({ heightCm })} />
                {units === 'kg'
                  ? <Dial label={p('weight')} value={d.basics.weightKg} min={40} max={160} step={0.5} text={<>{d.basics.weightKg}<small>{t('kg')}</small></>} onChange={(weightKg) => basics({ weightKg })} />
                  : <Dial label={p('weight')} value={Math.round(d.basics.weightKg / lb)} min={88} max={352} text={<>{Math.round(d.basics.weightKg / lb)}<small>{t('lb')}</small></>} onChange={(n) => basics({ weightKg: n * lb })} />}
              </>
            )}
            {step === 'aim' && (
              <>
                <Many hide label={p('q_aim')} max={2} value={d.aims} options={AIMS.map((a) => ({ value: a, label: p(`aim_${a}`) }))} onChange={(aims) => set({ aims, skill: aims.includes('skills') ? d.skill ?? 'handstand' : d.skill })} />
                {d.aims.includes('skills') && <Pick<SkillId> label={p('q_skill')} value={d.skill} options={SKILLS.map((s) => ({ value: s, label: moveName(s, lang) }))} onChange={(skill) => set({ skill })} />}
                {!only && <Pick<Since> label={p('q_since')} value={d.since} options={(['new', 'some', 'years'] as const).map((s) => ({ value: s, label: p(`since_${s}`) }))} onChange={(since) => set({ since, best: bestFor(since, d.basics.sex) })} />}
              </>
            )}
            {step === 'food' && (
              <>
                <Pick label={fuel('diet')} hide value={eats.diet} options={DIETS.map((x) => ({ value: x, label: fuel(`diet_${x}`) }))} onChange={(diet) => setEats({ ...eats, diet })} />
                <Many label={fuel('avoid')} value={eats.avoid} options={AVOID.map((x) => ({ value: x, label: fuel(`av_${x}`) }))} onChange={(avoid) => setEats({ ...eats, avoid: [...avoid] })} />
              </>
            )}
            {step === 'when' && (
              <>
                <div className="pick"><h3>{p('days')}</h3><div className="pdays" role="group" aria-label={p('days')}>{[1, 2, 3, 4, 5, 6, 7].map((n) => <button key={n} type="button" aria-pressed={d.days.includes(n)} onClick={() => set({ days: d.days.includes(n) ? d.days.filter((y) => y !== n) : [...d.days, n] })}>{dayName(n)}</button>)}</div></div>
                <Dial label={p('minutes')} value={d.minutes} min={10} max={75} step={5} text={<>{d.minutes}<small>{p('unit_min')}</small></>} onChange={(minutes) => set({ minutes })} />
                <Many label={p('places')} value={d.places} options={PLACES.map((s) => ({ value: s, label: placeName(p, s) }))} onChange={(places) => set({ places })} />
              </>
            )}
            {step === 'have' && (
              <>
                <Many hide label={p('q_have')} value={d.gear} options={GEAR.map((g) => ({ value: g, label: gearName(p, g) }))} onChange={(g) => { const added = g.find((y) => !d.gear.includes(y)); if (added) setGear(added); set({ gear: g }) }} />
                <Switch label={p('quiet')} sub={p('quiet_sub')} on={d.quiet} onChange={(quiet) => set({ quiet })} />
              </>
            )}
            {step === 'level' && (
              <>
                <div className="pseg"><span>{p('since')}</span><Segmented<Since> label={p('since')} value={d.since} options={(['new', 'some', 'years'] as const).map((s) => ({ value: s, label: p(`since_${s}`) }))} onChange={(since) => set({ since })} /></div>
                <div onPointerDownCapture={(e) => { const k = (e.target as HTMLElement).closest('[data-test]')?.getAttribute('data-test'); if (k) setTest(k as typeof test) }}>
                  {TESTS.map(([k, , lo, hi, s]) => (
                    <div key={k} data-test={k} className={`ptest ${test === k ? 'on' : ''}`}>
                      <Dial label={p(`best_${k}`)} value={d.best[k]} min={lo} max={hi} step={s} text={k === 'plank' ? <>{d.best[k]}<small>{p('unit_s')}</small></> : d.best[k]} onChange={(n) => { setTest(k); set({ best: { ...d.best, [k]: n } as Best }) }} />
                    </div>
                  ))}
                </div>
              </>
            )}
            {step === 'health' && (
              <>
                <ul className="phealth">{(['health_1', 'health_2', 'health_3'] as const).map((k) => <li key={k}>{p(k)}</li>)}</ul>
                <div className="pseg wide"><Segmented<string> label={p('q_health')} value={!answered ? '' : d.care ? 'some' : 'none'} options={[{ value: 'none', label: p('health_none') }, { value: 'some', label: p('health_some') }]} onChange={(v) => { setAnswered(true); set({ care: v === 'some' }) }} /></div>
                {d.care && <p className="pcare" role="status"><Icon name="info" />{p('health_care')}</p>}
                <Many label={p('sore_where')} value={d.sore} options={SORE.map((s) => ({ value: s, label: p(`part_${s}` as 'part_knee') }))} onChange={(sore) => set({ sore })} />
              </>
            )}
          </motion.section>
        </AnimatePresence>
      </div>
      <footer className="psetup-foot">
        {leave ? <Pill onClick={finish}>{p('save')}</Pill> : only ? <><GhostButton onClick={() => back()}>{p('close')}</GhostButton><Pill onClick={finish}>{p('save')}</Pill></> : <Pill disabled={step === 'health' && !answered} onClick={next}>{p(last ? 'finish' : 'next')}</Pill>}
      </footer>
    </main>
  )
}
