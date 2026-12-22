/**
 * The centre button: point the camera at a machine and it is named while you look, with the
 * way into its 3D how-to. The camera runs behind this page, which is see-through around the guide.
 */
import { AnimatePresence, motion } from 'motion/react'
import { useCallback, useRef, useState } from 'react'
import { equipmentById } from '../../app/catalogue'
import { back, navigate } from '../../app/router'
import type { Equipment } from '../../contracts/catalogue'
import type { LensEvent } from '../../contracts/bridge'
import { muscleList, useI18n } from '../../i18n'
import { type Finding, NOTHING, settle } from '../../lens/settle'
import { useLens } from '../../lens/useLens'
import { bridge } from '../../native/bridge'
import { GhostButton, Pill, RoundButton } from '../../ui/controls'
import { Icon } from '../../ui/icons'
import { DUR, EASE, SPRING } from '../../ui/motion'
import '../../styles/lens.css'

export function ScanScreen() {
  const { t, loc, lang } = useI18n()
  const guide = useRef<HTMLDivElement>(null)
  const finding = useRef<Finding>(NOTHING)
  const [shown, setShown] = useState<Finding['shown']>(null)
  const on = useCallback((e: LensEvent) => {
    if (e.type !== 'machines') return
    const was = finding.current.shown
    finding.current = settle(finding.current, e, performance.now())
    const now = finding.current.shown
    if (now === was) return
    if (now?.sure && !(was?.sure && was.matches[0].id === now.matches[0].id)) bridge.haptic('success')
    setShown(now)
  }, [])
  const { state, unit, retry } = useLens('machine', guide, on)

  const found = (shown?.matches ?? []).map((m) => equipmentById(m.id)).filter((e): e is Equipment => !!e)
  const top = found[0]
  const open = (e: Equipment): void => navigate(`/equipment/${e.id}?from=find`)
  const trouble = state === 'denied' || state === 'failed'
  return (
    <main className="lens" aria-labelledby="scan-title">
      <header className="lens-top">
        <RoundButton className="scrim" label={t('back')} onClick={back}><Icon name="back" className="flip-rtl" /></RoundButton>
        <h1 id="scan-title">{t('find_title')}</h1>
        <span className="lens-unit" data-on={state === 'ready'}>{unit}</span>
      </header>
      <div className={`lens-guide square ${top ? (shown?.sure ? 'sure' : 'maybe') : 'seeking'}`} ref={guide} aria-hidden="true"><i /><i /><i /><i /></div>

      <section className="lens-dock" aria-live="polite">
        <AnimatePresence mode="wait" initial={false}>
          {top ? (
            <motion.div key={top.id} className="found" initial={{ opacity: 0, y: 14 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, transition: { duration: 0.1 } }} transition={{ duration: DUR.std, ease: EASE.out }}>
              <motion.img src={`${import.meta.env.BASE_URL}machines/${top.id}.webp`} alt="" width={132} height={132} initial={{ scale: 0.86 }} animate={{ scale: 1 }} transition={SPRING.ui} />
              <div className="found-name">
                <small>{t(shown?.sure ? 'scan_sure' : 'scan_maybe')}</small>
                <h2 dir="auto">{loc(top.name)}</h2>
                <p>{muscleList(top.primaryMuscles.slice(0, 3), lang)}</p>
              </div>
            </motion.div>
          ) : (
            <motion.div key={trouble ? state : 'seek'} className="seek" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0, transition: { duration: 0.1 } }} transition={{ duration: DUR.std }}>
              <h2>{t(state === 'denied' ? 'scan_denied' : state === 'failed' ? 'scan_failed' : state === 'loading' ? 'scan_loading' : 'scan_point')}</h2>
              <p>{t(state === 'denied' ? 'scan_denied_how' : state === 'failed' ? 'scan_failed_how' : 'scan_point_how')}</p>
            </motion.div>
          )}
        </AnimatePresence>
        {top ? (
          <>
            <Pill onClick={() => open(top)}><Icon name="play" />{t('scan_show')}</Pill>
            {found.length > 1 && (
              <div className="found-else">
                <small>{t('scan_or')}</small>
                <ul>
                  {found.slice(1, 4).map((e) => (
                    <li key={e.id}>
                      <button type="button" onClick={() => open(e)}>
                        <img src={`${import.meta.env.BASE_URL}machines/${e.id}.webp`} alt="" width={52} height={52} />
                        <span dir="auto">{loc(e.name)}</span>
                      </button>
                    </li>
                  ))}
                </ul>
              </div>
            )}
          </>
        ) : trouble ? <Pill onClick={retry}><Icon name="replay" />{t('scan_retry')}</Pill> : null}
        <GhostButton className="lens-list" onClick={() => navigate('/find/list')}>{t('scan_list')}</GhostButton>
      </section>
    </main>
  )
}
