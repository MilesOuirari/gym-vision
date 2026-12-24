/** Four tabs and the centre button, which is the coach. */
import { motion } from 'motion/react'
import { navigate, type TabName } from '../app/router'
import { useI18n, type MessageKey } from '../i18n'
import { usePersonWords } from '../person/words'
import { Icon, type IconName } from './icons'
import { DUR, SPRING } from './motion'

const TABS: ReadonlyArray<{ name: TabName; icon: IconName; label: MessageKey; path: string }> = [
  { name: 'today', icon: 'today', label: 'tab_today', path: '/today' },
  { name: 'library', icon: 'lib', label: 'tab_library', path: '/library' },
  { name: 'fuel', icon: 'fuel', label: 'tab_fuel', path: '/fuel' },
  { name: 'progress', icon: 'prog', label: 'tab_progress', path: '/progress' },
]

export function TabBar({ current }: { current: TabName }) {
  const { t } = useI18n()
  const p = usePersonWords()
  const tab = (x: (typeof TABS)[number]) => (
    <motion.button
      key={x.name}
      type="button"
      className="tab"
      aria-current={current === x.name ? 'page' : undefined}
      onClick={() => navigate(x.path)}
      whileTap={{ scale: 0.92 }}
      transition={{ duration: DUR.tap }}
    >
      {current === x.name && <motion.i className="dot" layoutId="tab-dot" transition={SPRING.ui} />}
      <Icon name={x.icon} />
      {t(x.label)}
    </motion.button>
  )
  return (
    <nav className="tabs" aria-label="Sections">
      {tab(TABS[0])}
      {tab(TABS[1])}
      <div className="scan-wrap">
        <motion.button
          type="button"
          className="scan"
          aria-label={p('tell')}
          onClick={() => navigate('/ask')}
          whileTap={{ scale: 0.9 }}
          transition={SPRING.ui}
        >
          <Icon name="coach" />
        </motion.button>
      </div>
      {tab(TABS[2])}
      {tab(TABS[3])}
    </nav>
  )
}
