/** One movement: how it goes, in 3D from every side, what passing it takes and where it leads. */
import { navigate } from '../../app/router'
import { useI18n } from '../../i18n'
import { easier, harder, missing, placeOf, stateOf } from '../../moves/ladders'
import { hasMove, move } from '../../moves/list'
import { moveName, moveText } from '../../moves/words'
import { change, usePersonOr } from '../../person/person'
import { usePersonWords } from '../../person/words'
import { justThis } from '../../session/build'
import { startSession } from '../../session/current'
import { useMemory } from '../../train/memory'
import { GhostButton, Pill, TopBar } from '../../ui/controls'
import { Icon } from '../../ui/icons'
import { gearName, MoveStage, muscleTitle, Picture } from '../person/parts'
import { standard } from './Calisthenics'
import '../../styles/person.css'

const RISKY = new Set(['full_planche', 'straddle_planche', 'advanced_tuck_planche', 'tuck_planche', 'muscle_up', 'one_arm_push_up', 'german_hang', 'tuck_back_lever', 'back_lever', 'human_flag', 'tuck_flag', 'dragon_flag', 'ring_dip', 'front_lever', 'handstand', 'wall_handstand_push_up'])

export function MovePage({ id }: { id: string }) {
  const p = usePersonWords()
  const { lang, t } = useI18n()
  const person = usePersonOr()
  const { machines } = useMemory()
  if (!hasMove(id)) return <main className="screen"><TopBar /><div className="empty"><h3>{t('not_found')}</h3></div></main>
  const m = move(id)
  const text = moveText(id, lang)
  const passed = new Set(person.passed)
  const at = placeOf(id)
  const state = at ? stateOf(id, passed) : 'open'
  const first = missing(id, passed)
  const down = easier(id), up = harder(id)
  const toggle = (): void => {
    if (!at) return
    const above = new Set(at.ladder.rungs.slice(at.i).map((r) => r.id))
    change({ passed: state === 'passed' ? person.passed.filter((x) => !above.has(x)).concat(at.i > 0 ? [at.ladder.rungs[at.i - 1].id] : []) : [...person.passed, id] })
  }
  const list = (xs: readonly string[]): string => new Intl.ListFormat(lang, { type: 'unit' }).format(xs)
  return (
    <main className="screen pmove" aria-labelledby="move-title">
      <TopBar title={at ? p(`ladder_${at.ladder.id}`) : undefined} />
      <section className="pmove-stage"><MoveStage id={id} orbit="free" /></section>
      <div className="pad pmove-t">
        <h1 id="move-title">{text.name}</h1>
        {at && <p className="pstate" data-s={state}>{state === 'passed' && <Icon name="check" />}<b>{p(`st_${state}`)}</b><span>{standard(p, id)}</span></p>}
        {first.map((x) => <button key={x} type="button" className="row" onClick={() => navigate(`/move/${x}`)}><Picture id={x} size={56} /><b>{p('m_first', { name: moveName(x, lang) })}</b><Icon name="fwd" className="flip-rtl chev" /></button>)}
        {state !== 'locked' && <Pill onClick={() => startSession(justThis(person, id, machines))}>{p('m_train')}</Pill>}
        {m.camera && <GhostButton onClick={() => navigate(`/exercise/${m.camera}`)}><Icon name="cam" />{p('m_camera')}</GhostButton>}
        <dl className="pmove-how">
          <dt>{p('m_setup')}</dt><dd>{text.setup}</dd>
          <dt>{p('m_form')}</dt><dd>{text.form}</dd>
          <dt>{p('m_avoid')}</dt><dd>{text.avoid}</dd>
          <dt>{p('m_muscles')}</dt><dd>{list(m.main.map((x) => muscleTitle(x, lang)))}</dd>
          <dt>{p('m_needs')}</dt><dd>{m.needs.length ? list(m.needs.map((n) => gearName(p, n))) : p('m_nothing')}</dd>
        </dl>
        {RISKY.has(id) && <p className="note"><Icon name="info" />{p('m_risky')}</p>}
        {(down || up) && <div className="pmove-nb">{[down, up].map((x, i) => x ? <button key={x} type="button" onClick={() => navigate(`/move/${x}`, { replace: true, direction: 'tab' })}><Picture id={x} size={84} /><small>{p(i ? 'm_harder' : 'm_easier')}</small><b>{moveName(x, lang)}</b></button> : <span key={i} />)}</div>}
        {at && <button type="button" className="link" onClick={toggle}>{p(state === 'passed' ? 'm_cannot' : 'm_can')}</button>}
      </div>
    </main>
  )
}
