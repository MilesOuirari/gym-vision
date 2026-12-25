/** What the camera can do, as buttons one cannot miss: name a machine, estimate a meal, check a movement. On Today also talking live. */
import { navigate } from '../../app/router'
import { useI18n } from '../../i18n'
import { useLiveWords } from '../../live/words'
import { bridge } from '../../native/bridge'
import { usePersonWords } from '../../person/words'
import { Icon, type IconName } from '../../ui/icons'
import { makeT } from '../fuel/strings'

/** `meal`: with the meal, as on Today, where everything has to fit above the tabs. */
export function Cameras({ meal = false }: { meal?: boolean }) {
  const p = usePersonWords()
  const { lang } = useI18n()
  const live = useLiveWords()
  const all: ReadonlyArray<readonly [string, IconName, string]> = [
    ...(meal && bridge.livePossible() ? [['/live', 'mic', live('open')] as const] : []),
    ['/find', 'scan', p('cam_machine')],
    ...(meal && bridge.lensReady() ? [['/fuel/photo', 'fuel', makeT(lang)('photo')] as const] : []),
    ['/camera-plan', 'body', p('cam_form')],
  ]
  return (
    <section className={`pad cams ${meal ? 'on-today' : ''}`} aria-label={p('cameras')}>
      {!meal && <h3><Icon name="cam" />{p('cameras')}</h3>}
      <ul>{all.map(([to, icon, name]) => <li key={to}><button type="button" onClick={() => navigate(to)}><Icon name={icon} /><span>{name}</span></button></li>)}</ul>
    </section>
  )
}
