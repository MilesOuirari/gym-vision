/**
 * "Find your machine", opened by the centre button. Recognising a machine with the camera
 * needs a trained model that does not exist yet, so this does not pretend to: it says so,
 * then narrows by body area and lets the person match the written description.
 */
import { motion } from 'motion/react'
import { useMemo } from 'react'
import { AREA_MUSCLES, AREAS, areaCounts, areaKey, bestSide, equipmentInArea, isArea } from '../../app/catalogue'
import { navigate } from '../../app/router'
import { useReducedMotion } from '../../app/settings'
import { useI18n } from '../../i18n'
import { TopBar } from '../../ui/controls'
import { Icon } from '../../ui/icons'
import { DUR, EASE, rowIn } from '../../ui/motion'
import { Thumb } from '../../ui/Thumb'
import { EquipmentRow } from '../shared'

const COUNTS = areaCounts()

export function FindScreen() {
  const { t } = useI18n()
  const reduced = useReducedMotion()
  return (
    <main className="screen find" aria-labelledby="find-title">
      <TopBar />
      <header className="pad find-head">
        <h1 id="find-title" className="disp">{t('find_title')}</h1>
      </header>
      <motion.section className="pad coming" initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: DUR.sheet, ease: EASE.out, delay: 0.05 }}>
        <div className="coming-frame" aria-hidden="true">
          <i /><i /><i /><i />
          <Icon name="cam" />
        </div>
        <div>
          <h2>{t('find_coming_title')}</h2>
          <p className="t2">{t('find_coming')}</p>
        </div>
      </motion.section>
      <div className="pad">
        <h2 className="section-label find-pick">{t('find_pick')}</h2>
        <ul className="items">
          {AREAS.map((a, i) => (
            <AreaRow key={a} area={a} index={i} reduced={reduced} label={t(areaKey(a))} count={t('find_count', { n: COUNTS[a] })} />
          ))}
        </ul>
      </div>
    </main>
  )
}

function AreaRow({ area, index, reduced, label, count }: { area: (typeof AREAS)[number]; index: number; reduced: boolean; label: string; count: string }) {
  const heat = AREA_MUSCLES[area]
  return (
    <motion.li {...rowIn(index, reduced)}>
      <button type="button" className="row item" onClick={() => navigate(`/find/${area}`)}>
        <Thumb heat={heat} side={bestSide(heat)} />
        <span className="item-text"><b>{label}</b><small>{count}</small></span>
        <Icon name="fwd" className="chev flip-rtl" />
      </button>
    </motion.li>
  )
}

export function FindAreaScreen({ area }: { area: string }) {
  const { t } = useI18n()
  const reduced = useReducedMotion()
  const list = useMemo(() => (isArea(area) ? equipmentInArea(area) : []), [area])
  if (!isArea(area)) return <main className="screen"><TopBar /><div className="empty"><h3>{t('not_found')}</h3></div></main>
  return (
    <main className="screen find" aria-labelledby="finda-title">
      <TopBar title={t('find_title')} />
      <header className="pad find-head">
        <h1 id="finda-title" className="disp">{t('find_area_title', { area: t(areaKey(area)) })}</h1>
        <p className="t2">{t('find_hint')}</p>
      </header>
      <div className="pad">
        <ul className="items">
          {list.map((e, i) => (
            <EquipmentRow key={e.id} e={e} index={i} reduced={reduced} onOpen={() => navigate(`/equipment/${e.id}?from=find`)}
              detail={<span className="looks">{e.looksLike}</span>} />
          ))}
        </ul>
      </div>
    </main>
  )
}
