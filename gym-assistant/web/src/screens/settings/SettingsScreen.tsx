/** Settings: language, motion, units, the processor test, mirror mode (coming) and about. */
import { useBodyWords } from '../../body/words'
import { usePersonWords } from '../../person/words'
import { type ReactNode, useMemo, useState } from 'react'
import { type MotionPref, setSetting, type Units, useSettings } from '../../app/settings'
import { LANGUAGES, useI18n } from '../../i18n'
import { navigate } from '../../app/router'
import { useLiveWords } from '../../live/words'
import { bridge, isNative } from '../../native/bridge'
import { ArNotice } from '../../ui/ArNotice'
import { Segmented, TopBar } from '../../ui/controls'
import { toast } from '../../ui/feedback'
import { Icon, type IconName } from '../../ui/icons'
import { Sheet } from '../../ui/Sheet'

function Group({ title, children }: { title: string; children: ReactNode }) {
  return (
    <section className="set-group">
      <h2 className="section-label">{title}</h2>
      {children}
    </section>
  )
}

function Line({ icon, title, sub, trailing, onClick, disabled }: { icon: IconName; title: string; sub?: string; trailing?: ReactNode; onClick?: () => void; disabled?: boolean }) {
  const body = (
    <>
      <Icon name={icon} className="set-icon" />
      <span><b>{title}</b>{sub && <small>{sub}</small>}</span>
      {trailing ?? (onClick ? <Icon name="fwd" className="chev flip-rtl" /> : <span />)}
    </>
  )
  return onClick ? (
    <button type="button" className="row set-row" onClick={onClick} disabled={disabled}>{body}</button>
  ) : (
    <div className={`row set-row ${disabled ? 'dim' : ''}`}>{body}</div>
  )
}

export function SettingsScreen() {
  const { t } = useI18n()
  const s = useSettings()
  const live = useLiveWords()
  const [licences, setLicences] = useState(false)
  const device = useMemo(() => bridge.deviceInfo(), [])
  const native = isNative()
  const body = useBodyWords()
  const person = usePersonWords()

  return (
    <main className="screen settings" aria-labelledby="st-title">
      <TopBar />
      <div className="page-head"><h1 id="st-title">{t('settings_title')}</h1></div>
      <div className="pad">
        <Group title={t('language')}>
          <div className="lang-grid" role="radiogroup" aria-label={t('language')}>
            {LANGUAGES.map((l) => (
              <button key={l.id} type="button" role="radio" aria-checked={s.lang === l.id} lang={l.id} dir={l.id === 'ar' ? 'rtl' : 'ltr'}
                className={`lang ${s.lang === l.id ? 'on' : ''}`} onClick={() => setSetting('lang', l.id)}>
                {l.name}
                {s.lang === l.id && <Icon name="check" />}
              </button>
            ))}
          </div>
        </Group>

        <Group title={t('motion')}>
          <Segmented<MotionPref> label={t('motion')} value={s.motion} onChange={(v) => setSetting('motion', v)}
            options={[{ value: 'system', label: t('motion_system') }, { value: 'reduced', label: t('motion_reduced') }, { value: 'full', label: t('motion_full') }]} />
          <p className="lab set-note">{t('motion_note')}</p>
        </Group>

        <Group title={t('units')}>
          <Segmented<Units> label={t('units')} value={s.units} onChange={(v) => setSetting('units', v)}
            options={[{ value: 'kg', label: t('units_kg') }, { value: 'lb', label: t('units_lb') }]} />
        </Group>

        <Group title={t('tools')}>
          <Line icon="chip" title={t('processor_test')} sub={t('processor_desc')}
            onClick={() => { if (!bridge.openProcessorTest()) toast(t('processor_browser')) }} />
          <Line icon="user" title={person('profile_change')} onClick={() => navigate('/profile')} />
          <Line icon="cam" title={body('title')} sub={body('row_sub')} onClick={() => navigate('/body')} />
          <Line icon="phone" title={body('d_title')} sub={body('d_sub')} onClick={() => navigate('/downloads')} />
          {bridge.livePossible() && <Line icon="mic" title={live('open')} sub={live('row')} onClick={() => navigate('/live')} />}
          <Line icon="tv" title={t('mirror')} sub={t('mirror_desc')} disabled trailing={<span className="chip">{t('coming')}</span>} />
        </Group>

        <Group title={t('about')}>
          <Line icon="phone" title={t('version')} trailing={<span className="val">{device.appVersion}</span>} sub={native ? undefined : t('browser_preview')} />
          <Line icon="chip" title={t('device')} sub={`${device.model} · ${t('chipset')}: ${device.chipset}`} />
          <Line icon="doc" title={t('licences')} onClick={() => setLicences(true)} />
          <Line icon="shield" title={t('privacy')} />
          <ArNotice className="set-ar" text={t('ar_notice')} arcore={t('ar_notice_arcore')} privacy={t('ar_notice_privacy')} />
          <p className="disclaimer">{t('disclaimer')}</p>
        </Group>
      </div>

      <Sheet open={licences} onClose={() => setLicences(false)} title={t('licences')}>
        <dl className="licences">
          <dt>{t('licence_body_title')}</dt><dd>{t('licence_body')}</dd>
          <dt>{t('licence_fonts_title')}</dt><dd>{t('licence_fonts')}</dd>
          <dt>{t('licence_models_title')}</dt><dd>{t('licence_models')}</dd>
          <dt>{t('licence_coach_title')}</dt><dd>{t('licence_coach')}</dd>
          <dt>{t('licence_libs_title')}</dt><dd>{t('licence_libs')}</dd>
        </dl>
      </Sheet>
    </main>
  )
}
