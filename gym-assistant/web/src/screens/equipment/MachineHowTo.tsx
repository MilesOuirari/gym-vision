/**
 * The machine and the movement: plays in 3D, turns under the finger, and can be dragged
 * through the rep with the bar underneath, which names each half as it happens.
 */
import { AnimatePresence, motion } from 'motion/react'
import { type CSSProperties, useCallback, useEffect, useRef, useState } from 'react'
import type { MuscleId } from '../../contracts/body'
import type { Equipment } from '../../contracts/catalogue'
import { muscleName, type MessageKey, useI18n } from '../../i18n'
import type { MachineDemo } from '../../machines/demo'
import { MachinePlayer } from '../../machines/MachinePlayer'
import { demosNow, loadDemos } from '../../machines/registry'
import { RoundButton, Segmented } from '../../ui/controls'
import { Icon } from '../../ui/icons'
import { DUR, EASE } from '../../ui/motion'

const byStrength = (d: MachineDemo): { main: MuscleId[]; assist: MuscleId[] } => {
  const all = (Object.entries(d.muscles) as [MuscleId, number][]).filter(([, v]) => v > 0).sort((a, b) => b[1] - a[1])
  return { main: all.filter(([, v]) => v >= 0.7).map(([m]) => m).slice(0, 2), assist: all.filter(([, v]) => v < 0.7).map(([m]) => m).slice(0, 2) }
}

export function MachineHowTo({ e, reduced }: { e: Equipment; reduced: boolean }) {
  const { t, loc, lang } = useI18n()
  const [demos, setDemos] = useState<readonly MachineDemo[]>(() => demosNow(e.id) ?? [])
  const [which, setWhich] = useState(0)
  const [playing, setPlaying] = useState(!reduced)
  const [slow, setSlow] = useState(false)
  const [phase, setPhase] = useState<0 | 1>(0)
  /** The moment held by the finger or by pause; undefined while it plays. */
  const [held, setHeld] = useState<number | undefined>(reduced ? 0 : undefined)
  const now = useRef(0)
  const bar = useRef<HTMLDivElement>(null)
  const input = useRef<HTMLInputElement>(null)
  useEffect(() => {
    let here = true
    void loadDemos(e.id).then((d) => { if (here) setDemos(d) })
    return () => { here = false }
  }, [e.id])
  const demo = demos[which]

  const tick = useCallback((at: number) => {
    now.current = at
    bar.current?.style.setProperty('--at', String(at))
    if (input.current && document.activeElement !== input.current) input.current.value = String(at)
  }, [])
  const pause = (): void => { setHeld(now.current); setPlaying(false) }
  const play = (): void => { setHeld(undefined); setPlaying(true) }
  const scrub = (at: number): void => { setHeld(at); setPlaying(false) }

  if (!demo) return <div className="stage-box how" aria-busy="true" aria-label={t('demo_loading')} />
  const { main, assist } = byStrength(demo)
  const turning = demo.cycle ? 1 : demo.peakT
  const word = (i: 0 | 1): string => { const p = demo.phases[i]; return p ? t(`phase_${p}` as MessageKey) : '' }

  return (
    <>
      <div className="stage-box how" role="img" aria-label={t('demo_figure', { name: loc(demo.name), machine: loc(e.name) })}>
        <MachinePlayer
          key={demo.id}
          demo={demo}
          speed={slow ? 0.35 : 1}
          paused={!playing}
          progress={held}
          from={playing ? now.current : undefined}
          orbit="horizontal"
          reducedMotion={reduced && playing ? false : reduced}
          onPhase={setPhase}
          onTick={tick}
        />
      </div>
      <div className="rep-ctl">
        <RoundButton label={t(playing ? 'pause' : 'play')} className="filled" onClick={playing ? pause : play}><Icon name={playing ? 'pause' : 'play'} /></RoundButton>
        <div ref={bar} className="rep-bar" style={{ '--turn': turning } as CSSProperties}>
          <div className="rep-words" aria-hidden="true">
            <span className={phase === 0 ? 'on' : ''}>{word(0)}</span>
            {demo.phases[1] && <span className={phase === 1 ? 'on' : ''}>{word(1)}</span>}
          </div>
          <div className={`rep-track ${demo.phases[1] ? '' : 'one'}`} aria-hidden="true"><i /><i /><b /></div>
          <input ref={input} type="range" min={0} max={0.999} step={0.001} defaultValue={0} aria-label={t('scrub')} onChange={(ev) => scrub(Number(ev.target.value))} />
        </div>
        <button type="button" className="slow" aria-pressed={slow} aria-label={t('slow')} onClick={() => setSlow(!slow)}><span className="num">{slow ? '⅓×' : '1×'}</span></button>
      </div>
      {demos.length > 1 && (
        <div className="pad demo-pick">
          <Segmented<string> small label={t('movement')} value={String(which)} onChange={(v) => { setWhich(Number(v)); setPhase(0); setHeld(reduced ? 0 : undefined); setPlaying(!reduced) }}
            options={demos.map((d, i) => ({ value: String(i), label: loc(d.name) }))} />
        </div>
      )}
      <AnimatePresence mode="wait" initial={false}>
        <motion.div key={demo.id} className="pad demo-line" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} transition={{ duration: DUR.std, ease: EASE.out }}>
          {demos.length === 1 && <b>{loc(demo.name)}</b>}
          <ul>
            {main.map((m) => <li key={m}><i className="sw sw5" />{muscleName(m, lang)}</li>)}
            {assist.map((m, i) => <li key={m} className="as"><i className={`sw ${i ? 'sw1' : 'sw3'}`} />{muscleName(m, lang)}</li>)}
          </ul>
        </motion.div>
      </AnimatePresence>
    </>
  )
}
