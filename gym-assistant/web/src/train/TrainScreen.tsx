/**
 * Train with me: the figure leads one whole workout. It counts, shows the pace and the movement,
 * keeps the rests, and changes the plan when it is told something. It cannot see the person.
 */
import { AnimatePresence, motion } from 'motion/react'
import { type ReactNode, useCallback, useEffect, useMemo, useState } from 'react'
import { back, navigate, pushOverlay } from '../app/router'
import { useReducedMotion, useSettings } from '../app/settings'
import { useI18n } from '../i18n'
import { MachinePlayer } from '../machines/MachinePlayer'
import { hasMove } from '../moves/list'
import { pictureOf, preload, useDemo } from '../moves/useDemo'
import { kcalOfItems, kcalOfSet } from '../person/log'
import { personOr } from '../person/person'
import { harder } from '../moves/ladders'
import type { Session } from '../session/build'
import { GhostButton, Pill, RoundButton, Stepper } from '../ui/controls'
import { Icon } from '../ui/icons'
import { DUR, EASE, rowIn, SPRING } from '../ui/motion'
import { Sheet } from '../ui/Sheet'
import { type Item, setsOf, type Workout } from './engine'
import { FindChart } from './FindChart'
import { MORE, PIN_KG } from './finding'
import { type BodyPart, leastOf, machine } from './machines'
import { memory, useMemory } from './memory'
import { SwapSheet } from './SwapSheet'
import { SecondsLine, TempoLine } from './TempoLine'
import { thing } from './things'
import { usePersonWords } from '../person/words'
import { useAskWords } from '../know/askWords'
import { talker, thinker } from '../know/thinker'
import { FIRST_SESSION, type Talk, useTraining } from './useTraining'
import { moveText } from '../moves/words'
import { howTo, loadText, machineName, meaning, type W, wordsIn } from './words'
import type { WordKey } from './words/en'
import '../styles/train.css'

const PARTS: readonly BodyPart[] = ['knee', 'back', 'shoulder', 'elbow', 'wrist', 'neck', 'hip', 'ankle', 'other']

const clock = (ms: number): string => {
  const s = Math.max(0, Math.ceil(ms / 1000))
  return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`
}

/** Without a session: the first workout on machines. */
export function TrainScreen({ session = FIRST_SESSION }: { session?: Session }) {
  const training = useTraining(session)
  const { workout, act, talk } = training
  const { lang } = useI18n()
  const w = useMemo(() => wordsIn(lang), [lang])
  const [leaving, setLeaving] = useState(false)
  const [talking, setTalking] = useState(false)
  const [swapping, setSwapping] = useState<number | null>(null)
  const running = workout.stage === 'ready' || workout.stage === 'count' || workout.stage === 'set' || workout.stage === 'rest'

  // Back, in the middle of a workout, asks first.
  useEffect(() => (running && !leaving && !talking && swapping === null ? pushOverlay(() => setLeaving(true)) : undefined), [running, leaving, talking, swapping])
  // Once a sentence has been acted on, the talk closes and the coach's answer is what is read.
  useEffect(() => { if (talk.ears === 'off' && talk.text && !talk.unsure && !talk.reply) { const t = window.setTimeout(() => setTalking(false), 700); return () => window.clearTimeout(t) } }, [talk])

  const closeTalk = useCallback(() => { training.stopListening(); training.forget(); setTalking(false) }, [training])
  const openTalk = (): void => {
    if (workout.stage === 'set') act([{ do: 'pause' }])
    setTalking(true)
    if (training.mic === 'device' || (training.mic === 'service' && memory.get().micService)) training.listen()
  }

  /** Choosing takes as long as it takes: the rest waits for it. */
  const openSwap = (at: number): void => { if (at < 0) return; if (workout.stage === 'rest') workout.paused = true; setSwapping(at) }
  const closeSwap = useCallback(() => { workout.paused = false; setSwapping(null) }, [workout])

  return (
    <main className="screen fixed train" data-stage={workout.stage} data-find={workout.finding ? (workout.asked === 'more' ? 'ask' : 'on') : showsFound(workout) ? 'found' : undefined}>
      {workout.stage === 'plan' && <Plan workout={workout} session={session} w={w} onSwap={openSwap} onStart={() => { workout.begin(); training.redraw() }} />}
      {running && <Floor training={training} w={w} onLeave={() => setLeaving(true)} onTalk={openTalk} onSwap={() => openSwap(workout.target)} />}
      {workout.stage === 'done' && <Done workout={workout} opened={training.opened} w={w} onCarryOn={() => { workout.carryOn(); training.redraw() }} />}
      {workout.stage === 'unwell' && <Unwell workout={workout} w={w} onChange={training.redraw} />}

      <Sheet open={leaving && running} onClose={() => setLeaving(false)} title={w('leave_title')}>
        <p className="t2">{w('leave_text')}</p>
        <div className="train-two">
          <GhostButton onClick={() => { setLeaving(false); act([{ do: 'stop' }]) }}>{w('leave_yes')}</GhostButton>
          <Pill small onClick={() => setLeaving(false)}>{w('leave_no')}</Pill>
        </div>
      </Sheet>
      <Sheet open={talking && running} onClose={closeTalk}>
        <TalkPanel training={training} w={w} onClose={closeTalk} />
      </Sheet>
      <SwapSheet workout={workout} at={swapping} w={w} onClose={closeSwap} onChange={training.redraw} />
    </main>
  )
}

// ---------------------------------------------------------------- before

function MachinePicture({ id }: { id: string }) {
  return <img src={pictureOf(id)} alt="" width={84} height={84} decoding="async" />
}

/** The weight has just been found, and no working set done with it yet. */
const showsFound = (w: Workout): boolean => w.stage === 'rest' && !!w.now.find?.over && w.now.find.found !== null && !w.now.done.length

function useLoad(): (kg: number, pins?: boolean) => string {
  const { units } = useSettings()
  const { t, lang } = useI18n()
  return (kg, pins) => (pins ? wordsIn(lang)('pins_short', { n: loadText(kg, 'pins', lang) }) : `${loadText(kg, units, lang)} ${t(units === 'kg' ? 'kg' : 'lb')}`)
}

/** "3 × 10", "3 × 30 s", with "per side" and the weight where there is one. */
export function useAmount(): (it: Pick<Item, 'id' | 'sets' | 'reps' | 'load' | 'pins' | 'find'>) => ReactNode {
  const load = useLoad()
  const { lang } = useI18n()
  const w = wordsIn(lang)
  return (it) => {
    const t = thing(it.id)
    return (
      <>
        <span className="ltr">{t.unit === 'secs' ? `${it.sets} × ${it.reps} ${w('sec_short')}` : w('sets_reps', { sets: it.sets, reps: it.reps })}</span>
        {t.sides && <> {w('per_side')}</>}
        {t.step > 0 && it.load > 0 && !(it.find && !it.find.over) && <> · <span className="ltr">{load(it.load, it.pins)}</span>{machine(it.id).pair && <> {w('per_hand')}</>}</>}
      </>
    )
  }
}

function Plan({ workout, session, w, onStart, onSwap }: { workout: Workout; session: Session; w: W; onStart: () => void; onSwap: (at: number) => void }) {
  const { lang } = useI18n()
  const reduced = useReducedMotion()
  const amount = useAmount()
  const known = useMemory().workouts.length > 0
  const first = session === FIRST_SESSION
  const minutes = first ? Math.round(workout.remaining() / 300_000) * 5 : Math.max(1, Math.round(workout.remaining() / 60_000))
  const warm = workout.items.filter((x) => x.role === 'warm')
  const main = workout.items.filter((x) => x.role === 'main')
  const row = (it: Item, i: number): ReactNode => (
    <motion.li key={it.id} {...rowIn(i, reduced)}>
      <MachinePicture id={it.id} />
      <div><b>{machineName(it.id, lang)}</b><small className="num">{amount(it)}</small>{it.find && !it.find.over ? <small className="fresh">{w('find_plan')}</small> : it.fresh && !first && it.role === 'main' && <small className="fresh">{w('first_time_here')}</small>}</div>
      {it.role === 'main' && <button type="button" className="train-swap" aria-label={`${w('swap')}: ${machineName(it.id, lang)}`} onClick={() => onSwap(workout.items.indexOf(it))}><Icon name="swap" /><span>{w('swap')}</span></button>}
    </motion.li>
  )
  return (
    <>
      <div className="bar"><RoundButton label={w('close')} onClick={() => back()}><Icon name="x" /></RoundButton><h2 /><div /></div>
      <div className="train-plan">
        <header className="pad">
          <h1>{first ? w('title') : w(`focus_${session.focus}` as WordKey)}</h1>
          <p>{w('tagline')}</p>
        </header>
        <div className="pad train-what">
          <h2>{first ? (known ? w('next_workout_sub') : w('first_workout_sub')) : session.style === 'circuit' ? w('rounds', { n: Math.max(...main.map((x) => x.sets)) }) : w('n_moves', { n: main.length })}</h2>
          <span className="num">{w('about_min', { min: minutes })}</span>
        </div>
        {warm.length > 0 && <><h3 className="pad train-part">{w('warm_up')}</h3><ol className="pad">{warm.map(row)}</ol><h3 className="pad train-part">{w('main_part')}</h3></>}
        <ol className="pad">{main.map((it, i) => row(it, warm.length + i))}</ol>
        <div className="pad train-notes"><p>{w('safety_note')}</p><p>{w('no_camera')}</p></div>
      </div>
      <div className="train-foot"><Pill onClick={onStart}>{w('start')}</Pill></div>
    </>
  )
}

// ---------------------------------------------------------------- training

type Training = ReturnType<typeof useTraining>

function Floor({ training, w, onLeave, onTalk, onSwap }: { training: Training; w: W; onLeave: () => void; onTalk: () => void; onSwap: () => void }) {
  const { workout, act, caption, voice, setVoice } = training
  const p = usePersonWords()
  const { lang, t } = useI18n()
  const reduced = useReducedMotion()
  const load = useLoad()
  const { stage, timed } = workout
  const shown = workout.next ?? workout.now
  const demo = useDemo(shown.id)
  const working = stage === 'set' || stage === 'count'
  useEffect(() => { if (demo) workout.setTiming({ repMs: demo.animation.durationMs, peak: demo.peakT, lowers: demo.phases[0] === 'lower' }) }, [demo, workout])
  const after = workout.items[workout.items.indexOf(shown) + 1]?.id
  useEffect(() => { if (after) preload([after]) }, [after])
  const moment = useCallback(() => workout.moment, [workout])

  const big = stage === 'count' ? String(Math.ceil(workout.left / 1000)) : stage === 'set' ? (timed ? String(Math.max(0, workout.now.reps - workout.rep)) : workout.rep ? String(workout.rep) : w('go')) : stage === 'rest' ? clock(workout.left) : ''
  const ahead = workout.changing
  const word = stage === 'set' && !timed && !workout.rep
  const t0 = thing(workout.now.id)
  const { round } = workout
  const where = workout.finding ? w('test_n', { n: workout.testNo }) : round ? w('round_of', { n: round.n, total: round.of }) : w('set_of', { n: workout.setNo, total: workout.now.sets })
  const burned = burnedSoFar(workout)
  const cue = stage === 'count' ? w(workout.otherSide ? 'switch_side' : 'get_ready')
    : !demo ? ''
    : timed ? (hasMove(workout.now.id) && demo.phases[0] !== 'hold' ? w('keep_going') : w('hold_on'))
    : workout.moment < demo.peakT || demo.cycle ? t(`phase_${demo.phases[0]}` as Parameters<typeof t>[0])
    : t0.kind === 'move' && demo.phases[1] ? t(`phase_${demo.phases[1]}` as Parameters<typeof t>[0]) : w('back_slowly')

  return (
    <>
      <div className="bar train-bar">
        <RoundButton label={w('leave_yes')} onClick={onLeave}><Icon name="x" /></RoundButton>
        <h2>
          {stage === 'rest' ? w('rest') : machineName(shown.id, lang)}
          <small>{ahead ? `${w('up_next')}: ${machineName(shown.id, lang)}` : <>{where}{t0.sides && working ? <> · {w(workout.otherSide ? 'right_side' : 'left_side')}</> : t0.step > 0 && <> · <span className="ltr num">{load(workout.asked === 'more' ? workout.finding!.tries.at(-1)!.load : workout.now.load, workout.now.pins)}</span></>}</>}</small>
        </h2>
        <RoundButton label={w(voice ? 'voice_on' : 'voice_off')} aria-pressed={voice} onClick={() => setVoice(!voice)}><Icon name={voice ? 'sound' : 'mute'} /></RoundButton>
      </div>

      <div className={`train-stage ${working ? 'working' : ''} ${workout.paused ? 'paused' : ''}`}>
        <div className={`train-big num ${stage === 'rest' ? 'time' : word ? 'word' : ''}`} aria-live={stage === 'rest' ? 'off' : 'polite'} aria-atomic="true">
          <AnimatePresence mode="popLayout" initial={false}>
            {big && (
              <motion.b key={stage === 'rest' ? 'rest' : `${stage}${big}`} className={stage === 'rest' ? 'time' : word ? 'word' : undefined} initial={reduced ? { opacity: 0 } : { opacity: 0, scale: stage === 'count' ? 1.25 : 0.94 }} animate={{ opacity: 1, scale: 1 }} exit={{ opacity: 0, transition: { duration: 0.1 } }} transition={SPRING.count}>{big}</motion.b>
            )}
          </AnimatePresence>
        </div>
        {stage !== 'rest' && workout.setsDone > 0 && <p className="train-burnt"><b className="num">{burned}</b> kcal</p>}
        {demo && (
          <MachinePlayer
            key={demo.id}
            className={`train-figure ${workout.otherSide ? 'mirror' : ''}`}
            demo={demo}
            picture
            grounded
            clock={working ? moment : undefined}
            speed={0.7}
            orbit="horizontal"
            reducedMotion={working ? false : reduced}
            showPath={false}
          />
        )}
      </div>

      <div className="train-dock">
        <p className="train-caption" aria-live="polite">{workout.paused ? w('say_paused') : caption}</p>
        {stage === 'ready' && <Ready training={training} w={w} />}
        {working && demo && (
          <>
            <div className="train-cue">
              <b>{cue}</b>
              <span className="num">{timed ? w('of_secs', { n: workout.now.reps }) : w('of_n', { n: workout.goal })}</span>
            </div>
            {timed ? <SecondsLine workout={workout} label={w('how_to_move')} /> : <TempoLine demo={demo} workout={workout} reps={workout.goal} label={w('how_to_move')} />}
          </>
        )}
        {stage === 'rest' && <Rest training={training} w={w} />}
        {stage === 'rest' && !workout.finding && !showsFound(workout) && <Burnt workout={workout} total={burned} w={w} />}

        <div className="train-ctl">
          {stage === 'ready' && <CtlButton label={w('swap')} icon="swap" onClick={onSwap} />}
          {stage === 'ready' && <Pill onClick={() => act([{ do: 'resume' }])}>{w('im_ready')}</Pill>}
          {working && <CtlButton label={w(workout.paused ? 'resume' : 'pause')} icon={workout.paused ? 'play' : 'pause'} strong={workout.paused} onClick={() => act([{ do: workout.paused ? 'resume' : 'pause' }])} />}
          {stage === 'rest' && <CtlButton label={w('skip_rest')} icon="fwd" onClick={() => act([{ do: 'restSkip' }])} />}
          {stage === 'rest' && <CtlButton label={w('swap')} icon="swap" onClick={onSwap} />}
          <CtlButton label={p('coach')} icon="coach" big={stage !== 'ready'} onClick={onTalk} />
          {working && <CtlButton label={w('end_set')} icon="check" onClick={() => { workout.endSet(); training.redraw() }} />}
          {stage === 'rest' && <CtlButton label="+30 s" icon="plus" onClick={() => act([{ do: 'restMore' }])} />}
        </div>
      </div>
    </>
  )
}

function CtlButton({ label, icon, onClick, big, strong }: { label: string; icon: Parameters<typeof Icon>[0]['name']; onClick: () => void; big?: boolean; strong?: boolean }) {
  return (
    <motion.button type="button" className={`train-btn ${big ? 'big' : ''} ${strong ? 'strong' : ''}`} whileTap={{ scale: 0.94 }} transition={{ duration: DUR.tap }} onClick={onClick}>
      <i><Icon name={icon} className={icon === 'fwd' ? 'flip-rtl' : ''} /></i><span>{label}</span>
    </motion.button>
  )
}

function LoadStepper({ item, w, act, bare }: { item: Item; w: W; act: Training['act']; bare?: boolean }) {
  const { units } = useSettings()
  const load = useLoad()
  const m = machine(item.id)
  const step = item.pins ? PIN_KG : units === 'lb' ? 5 * 0.45359237 : m.step
  return (
    <div className="train-load">
      {!bare && <span>{w(m.pair ? 'each_hand' : m.by === 'barbell' ? 'with_bar' : 'weight')}</span>}
      <Stepper value={item.load} step={step} min={item.pins ? PIN_KG : m.by === 'barbell' ? leastOf(m) : 0} max={500} format={(kg) => load(kg, item.pins)} labelLess={w('less')} labelMore={w('more')} onChange={(n) => act([{ do: 'weight', n }])} />
    </div>
  )
}

function Ready({ training, w }: { training: Training; w: W }) {
  const { workout, act } = training
  const { asked, finding, now: item } = workout
  const { lang } = useI18n()
  const tool = hasMove(item.id) ? null : machine(item.id).by
  if (asked === 'swap') {
    return (
      <div className="train-two">
        <GhostButton onClick={() => act([{ do: 'no' }])}>{w('no')}</GhostButton>
        <Pill small onClick={() => act([{ do: 'yes' }])}>{w('yes')}</Pill>
      </div>
    )
  }
  if (hasMove(item.id)) {
    return (
      <dl className="train-how">
        <dt>{w('how_to_start')}</dt><dd>{moveText(item.id, lang).setup}</dd>
        <dt>{w('look_out')}</dt><dd>{moveText(item.id, lang).avoid}</dd>
      </dl>
    )
  }
  return (
    <>
      <LoadStepper item={item} w={w} act={act} />
      {finding && !finding.tries.length && (
        <div className="find-ways">
          <button type="button" onClick={() => { workout.known(); training.redraw() }}>{w('i_know')}</button>
          {(tool === 'machine' || tool === 'cable') && <button type="button" onClick={() => { workout.usePins(!item.pins); training.redraw() }}>{w(item.pins ? 'pins_off' : 'pins_on')}</button>}
        </div>
      )}
      <dl className="train-how">
        <dt>{w(machine(item.id).demo ? 'how_to_start' : 'how_to_sit')}</dt><dd>{howTo(item.id, 'setup', lang)}</dd>
        <dt>{w('how_to_move')}</dt><dd>{howTo(item.id, 'form', lang)}</dd>
      </dl>
    </>
  )
}

function Rest({ training, w }: { training: Training; w: W }) {
  const { workout, act } = training
  const { lang } = useI18n()
  const amount = useAmount()
  const next = workout.next
  const done = workout.now.done[workout.now.done.length - 1]
  const body = hasMove(workout.now.id)
  const { units } = useSettings()
  const loadShort = (kg: number): string => loadText(kg, workout.now.pins ? 'pins' : units, lang)
  if (workout.doubt !== null) {
    return (
      <div className="train-two">
        <GhostButton onClick={() => act([{ do: 'no' }])}>{w('no')}</GhostButton>
        <Pill small onClick={() => act([{ do: 'yes' }])}>{w('yes')}</Pill>
      </div>
    )
  }
  if (workout.asked === 'more') {
    return (
      <div className="find-ask">
        <div className="train-feel find-more" role="group" aria-label={w('more_q')}>
          {MORE.map((n, i) => <button key={n} type="button" className={i && i < 5 ? 'num ltr' : ''} onClick={() => { workout.more(n); training.redraw() }}>{w(`more_${i}` as WordKey)}</button>)}
        </div>
      </div>
    )
  }
  if (workout.finding) return <><FindChart find={workout.finding} next={workout.now.load} format={loadShort} left={w} /><LoadStepper item={workout.now} w={w} act={act} /></>
  if (showsFound(workout)) {
    const it = workout.now
    return (
      <div className="find-done">
        <div><small>{w('your_weight')}</small><LoadStepper item={it} w={w} act={act} bare /><span>{machine(it.id).pair && <>{w('per_hand')}, </>}{w('found_for', { reps: it.reps })}</span></div>
        <FindChart find={it.find!} next={it.find!.found!} format={loadShort} left={w} found />
      </div>
    )
  }
  if (workout.asked === 'effort') {
    return (
      <div className="train-feel" role="group" aria-label={w('how_was_it')}>
        <button type="button" onClick={() => act([{ do: 'harder' }])}>{w(body ? 'chip_easy' : 'easy')}</button>
        <button type="button" onClick={() => act([{ do: 'good' }])}>{w('right')}</button>
        <button type="button" onClick={() => act([{ do: 'easier' }])}>{w(body ? 'chip_hard' : 'hard')}</button>
      </div>
    )
  }
  if (workout.asked === 'reps' && done) {
    const from = Math.max(1, done.reps - 5)
    return (
      <div className="train-feel nums" role="group" aria-label={w('how_many')}>
        {Array.from({ length: Math.min(6, done.reps) }, (_, i) => from + i).map((n) => <button key={n} type="button" className="num" onClick={() => act([{ do: 'reps', n }])}>{n}</button>)}
      </div>
    )
  }
  if (!next) return null
  return !workout.changing && !body
    ? <LoadStepper item={workout.now} w={w} act={act} />
    : <div className="train-next"><MachinePicture id={next.id} /><div><small>{w('up_next')}</small><b>{machineName(next.id, lang)}</b><span className="num">{amount({ ...next, sets: next.sets - next.done.length })}</span></div></div>
}

const didOf = (items: readonly Item[]) => items.filter((x) => setsOf(x).length).map((x) => ({ id: x.id, sets: setsOf(x).map((d) => ({ n: d.reps, kg: d.load })) }))
const burnedSoFar = (workout: Workout): number => kcalOfItems(didOf(workout.items), workout.elapsed / 60_000, personOr().basics.weightKg)

/** What the set just done has cost, and the whole visit up to now. */
function Burnt({ workout, total, w }: { workout: Workout; total: number; w: W }) {
  const d = workout.now.done[workout.now.done.length - 1]
  if (!d) return null
  const set = Math.max(1, Math.round(kcalOfSet(workout.now.id, { n: d.reps, kg: d.load }, personOr().basics.weightKg)))
  return (
    <dl className="train-kcal">
      <div><dt>{w('kcal_set')}</dt><dd><b className="num">{set}</b> kcal</dd></div>
      <div><dt>{w('kcal_so_far')}</dt><dd><b className="num">{total}</b> kcal</dd></div>
    </dl>
  )
}

// ---------------------------------------------------------------- talking

function TalkPanel({ training, w, onClose }: { training: Training; w: W; onClose: () => void }) {
  const { talk, tell, listen, confirm, mic, brain, act } = training
  const { micService } = useMemory()
  const l = useAskWords()
  const { lang } = useI18n()
  const { units } = useSettings()
  const [typed, setTyped] = useState('')
  const [more, setMore] = useState<'pain' | 'time' | null>(null)
  // The bigger model is only woken while somebody talks.
  useEffect(() => thinker.want(), [])
  const tap = (actions: Parameters<typeof act>[0]): void => { act(actions); onClose() }
  const body = hasMove((training.workout.next ?? training.workout.now).id)
  const quick: ReadonlyArray<[WordKey, () => void]> = [
    ...(body ? [['chip_hard', () => tap([{ do: 'easier' }])], ['chip_easy', () => tap([{ do: 'harder' }])], ['chip_other', () => tap([{ do: 'swap', why: 'other' }])]] as [WordKey, () => void][] : []),
    ...(body ? [] : [['chip_heavy', () => tap([{ do: 'easier' }])], ['chip_light', () => tap([{ do: 'harder' }])], ['chip_taken', () => tap([{ do: 'swap', why: 'taken' }])]] as [WordKey, () => void][]),
    ['chip_pain', () => setMore('pain')], ['chip_time', () => setMore('time')], ['chip_unwell', () => tap([{ do: 'unwell' }])],
  ]
  const head = (t: Talk): ReactNode => {
    if (t.unsure?.actions.some((a) => a.do === 'unwell')) return w('say_ask_unwell')
    if (t.unsure) return w('did_you_mean', { what: t.unsure.actions.map((a) => meaning(a, lang, training.workout.now.pins ? 'pins' : units)).join(lang === 'ar' ? '، ' : ', ') })
    if (t.ears === 'denied') return w('mic_denied')
    if (t.ears === 'failed') return w('mic_failed')
    if (t.reply) return t.reply.text
    if (t.text) return t.text
    if (t.ears === 'listening') return w('listening')
    return w('try_saying')
  }
  const askFirst = mic === 'service' && !micService
  return (
    <div className="talk">
      <div className={`talk-ear ${talk.ears}`} aria-hidden="true"><i /><i /><i /><i /><i /></div>
      <p className={`talk-text ${talk.text && !talk.unsure ? 'said' : ''} ${(talk.reply?.text.length ?? 0) > 90 ? 'long' : ''}`} aria-live="polite">{head(talk)}</p>
      {talk.reply && <div className="talk-reply">{talk.reply.after.map((x) => <p key={x}>{x}</p>)}{talk.reply.undo && <button type="button" className="link" onClick={() => { talk.reply?.undo?.(); training.forget() }}>{l('undo')}</button>}</div>}
      {!talk.text && !talk.unsure && !askFirst && talk.ears !== 'denied' && <ul className="talk-eg">{(body ? ['eg_m_1', 'eg_m_2', 'eg_m_3', 'eg_m_4'] as const : ['eg_1', 'eg_2', 'eg_3', 'eg_4'] as const).map((k) => <li key={k}><button type="button" onClick={() => tell(w(k))}>{w(k)}</button></li>)}</ul>}
      {talk.unsure && (
        <div className="train-two"><GhostButton onClick={() => confirm(false)}>{w('no')}</GhostButton><Pill small onClick={() => { confirm(true); onClose() }}>{w('yes')}</Pill></div>
      )}
      {more === 'pain' && <div className="talk-chips"><h4>{w('where_hurts')}</h4>{PARTS.map((part) => <button key={part} type="button" onClick={() => tap([{ do: 'pain', part }])}>{w(`part_${part}`)}</button>)}</div>}
      {more === 'time' && <div className="talk-chips"><h4>{w('how_long')}</h4>{[10, 15, 20, 30].map((n) => <button key={n} type="button" onClick={() => tap([{ do: 'time', n }])}>{w('min', { n })}</button>)}</div>}
      {!more && !talk.unsure && !talk.reply && <div className="talk-chips">{quick.map(([k, go]) => <button key={k} type="button" onClick={go}>{w(k)}</button>)}</div>}
      {askFirst && <div className="talk-notice"><p>{w('mic_service')}</p><GhostButton onClick={() => { memory.set((m) => ({ ...m, micService: true })); listen() }}>{w('mic_ok')}</GhostButton></div>}
      <form className="talk-type" onSubmit={(e) => { e.preventDefault(); tell(typed); setTyped('') }}>
        <input value={typed} onChange={(e) => setTyped(e.target.value)} placeholder={w('type_here')} aria-label={w('type_here')} maxLength={200} enterKeyHint="send" />
        {typed.trim()
          ? <RoundButton label={w('send')} onClick={() => { tell(typed); setTyped('') }}><Icon name="fwd" className="flip-rtl" /></RoundButton>
          : <RoundButton label={w('talk')} disabled={!mic || askFirst} onClick={listen}><Icon name="mic" /></RoundButton>}
      </form>
      <small className="talk-where">{mic ? w(brain === 'rules' && !talker() ? 'understands_rules' : 'understands_local') : w('mic_none')}</small>
    </div>
  )
}

// ---------------------------------------------------------------- after

function Done({ workout, opened, w, onCarryOn }: { workout: Workout; opened: readonly string[]; w: W; onCarryOn: () => void }) {
  const { lang, t } = useI18n()
  const { units } = useSettings()
  const reduced = useReducedMotion()
  const load = useLoad()
  const next = useMemo(() => workout.learned(), [workout, workout.version])
  const trained = workout.items.filter((x) => setsOf(x).length)
  const left = workout.items.filter((x) => !setsOf(x).length || x.state === 'todo')
  const moved = units === 'lb' ? Math.round(workout.moved / 0.45359237) : Math.round(workout.moved)
  const { reps, secs } = workout.amount
  const kcal = burnedSoFar(workout)
  // Each exercise with its share of the breaks, so that they add up to the total.
  const alone = trained.map((x) => setsOf(x).reduce((a, d) => a + kcalOfSet(x.id, { n: d.reps, kg: d.load }, personOr().basics.weightKg), 0))
  const working = alone.reduce((a, b) => a + b, 0)
  // The one big number: what was lifted, or without weights how often the body was.
  const [big, unit, label] = moved > 0 ? [moved, t(units === 'kg' ? 'kg' : 'lb'), w('stat_moved')] : reps > 0 ? [reps, '', w('stat_reps')] : [secs, w('sec_short'), w('stat_secs')]
  const number = new Intl.NumberFormat(lang === 'ar' ? 'ar-TN-u-nu-latn' : lang)
  return (
    <>
      <div className="train-done">
        <h1 className="pad">{w(left.length ? 'done_part' : 'done_title')}</h1>
        <motion.div className="pad train-moved" initial={reduced ? { opacity: 0 } : { opacity: 0, y: 16 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: DUR.sheet, ease: EASE.out }}>
          <b className="num ltr">{number.format(big)}{unit && <small>{unit}</small>}</b><span>{label}</span>
        </motion.div>
        <dl className="pad train-stats">
          <div><dt>{w('stat_time')}</dt><dd className="num ltr">{clock(workout.elapsed)}</dd></div>
          <div><dt>{w('stat_sets')}</dt><dd className="num">{workout.setsDone}</dd></div>
          {!moved && reps > 0 && secs > 0 && <div><dt>{w('stat_secs')}</dt><dd className="num">{secs}</dd></div>}
        </dl>
        {kcal > 0 && <p className="pad train-total"><b className="num">{kcal}</b><span>{w('stat_kcal_all')}</span></p>}
        {opened.length > 0 && (
          <div className="pad train-opened">
            {opened.map((id) => <p key={id}><Icon name="check" /><b>{machineName(id, lang)}</b>{harder(id) && <span>{w('opened')}: {machineName(harder(id)!, lang)}</span>}</p>)}
          </div>
        )}
        <ol className="pad train-list">
          {trained.map((it, i) => (
            <motion.li key={it.id} {...rowIn(i, reduced)}>
              <MachinePicture id={it.id} />
              <div>
                <b>{machineName(it.id, lang)}</b>
                <small className="num ltr">{setsOf(it).slice(it.done.length ? it.find?.tries.length ?? 0 : 0).map((d) => d.reps).join(' · ')}{thing(it.id).unit === 'secs' ? ` ${w('sec_short')}` : ''}{thing(it.id).step ? <> × {load(setsOf(it).at(-1)!.load, it.pins)}</> : null}</small>
                {working > 0 && kcal > 0 && <small className="num burnt">{Math.max(1, Math.round((kcal * alone[i]) / working))} kcal</small>}
              </div>
              {next[it.id] && <em><small>{w('next_time')}</small><span className="num ltr">{next[it.id].reps}{thing(it.id).unit === 'secs' ? ` ${w('sec_short')}` : ''}{thing(it.id).step ? <> × {load(next[it.id].load, it.pins)}</> : null}</span></em>}
            </motion.li>
          ))}
        </ol>
        {left.length > 0 && <p className="pad train-left">{w('not_done')}: {left.map((x) => machineName(x.id, lang)).join(lang === 'ar' ? '، ' : ', ')}</p>}
      </div>
      <div className="train-foot">
        {workout.items.some((x) => x.state === 'todo') && <GhostButton onClick={onCarryOn}>{w('carry_on')}</GhostButton>}
        <Pill onClick={() => navigate('/today', { replace: true, direction: 'pop' })}>{w('finish')}</Pill>
      </div>
    </>
  )
}

function Unwell({ workout, w, onChange }: { workout: Workout; w: W; onChange: () => void }) {
  return (
    <div className="train-unwell pad" role="alert">
      <h1>{w('unwell_title')}</h1>
      <p>{w('unwell_text')}</p>
      <p className="call">{w('unwell_call')}</p>
      <Pill onClick={() => { workout.finish(); onChange() }}>{w('unwell_end')}</Pill>
      <button type="button" className="link" onClick={() => { workout.carryOn(); onChange() }}>{w('unwell_mistake')}</button>
    </div>
  )
}
