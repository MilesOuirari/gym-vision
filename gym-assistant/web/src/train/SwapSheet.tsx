/**
 * The machine is taken, is not there, or is not liked: everything that trains the same, across
 * machines, cables, free weights and the body alone, and the ways around it.
 */
import { motion } from 'motion/react'
import { useMemo, useState } from 'react'
import { useReducedMotion } from '../app/settings'
import { muscleList, useI18n } from '../i18n'
import { pictureOf } from '../moves/useDemo'
import { change, personOr } from '../person/person'
import { toast } from '../ui/feedback'
import { Icon } from '../ui/icons'
import { rowIn } from '../ui/motion'
import { Sheet } from '../ui/Sheet'
import type { Workout } from './engine'
import { equipmentOf, type Kit } from './machines'
import { kitFor, thing } from './things'
import { machineName, type W } from './words'
import type { WordKey } from './words/en'

const KINDS: ReadonlyArray<Kit | 'body'> = ['machine', 'cable', 'free', 'body']
const MOST = 12

/** `at`: which exercise of the plan; null closes it. */
export function SwapSheet({ workout, at, w, onClose, onChange }: { workout: Workout; at: number | null; w: W; onClose: () => void; onChange: () => void }) {
  const [last, setLast] = useState(at)
  // What it showed stays in place while it slides away.
  if (at !== null && at !== last) setLast(at)
  const { lang } = useI18n()
  const it = last === null ? undefined : workout.items[last]
  return (
    <Sheet open={at !== null && !!it} onClose={onClose} title={it ? w('swap_title', { x: machineName(it.id, lang) }) : ''}>
      {it && last !== null && <Choice key={`${last}${it.id}`} workout={workout} at={last} w={w} onDone={() => { onClose(); onChange() }} />}
    </Sheet>
  )
}

function Choice({ workout, at, w, onDone }: { workout: Workout; at: number; w: W; onDone: () => void }) {
  const { lang } = useI18n()
  const reduced = useReducedMotion()
  const [only, setOnly] = useState<Kit | 'body' | null>(null)
  // The list stays as it was opened, whatever happens behind it.
  const all = useMemo(() => workout.choices(at), [workout, at])
  const kinds = KINDS.filter((k) => all.some((id) => kitFor(id) === k))
  const shown = all.filter((id) => !only || kitFor(id) === only).slice(0, MOST)
  const id = workout.items[at].id
  const act = (what: () => void) => (): void => { what(); onDone() }
  const never = (): void => {
    const p = personOr()
    change({ never: [...new Set([...p.never, equipmentOf(id)])] })
    workout.avoid(id)
    const best = workout.choices(at)[0]
    if (best) workout.choose(at, best); else workout.drop(at)
    toast(w('swap_never_done', { x: machineName(id, lang) }))
  }
  return (
    <div className="swap">
      {kinds.length > 1 && (
        <div className="swap-kinds" role="group" aria-label={w('swap')}>
          {[null, ...kinds].map((k) => <button key={k ?? 'all'} type="button" aria-pressed={only === k} onClick={() => setOnly(k)}>{w(`kit_${k ?? 'all'}` as WordKey)}</button>)}
        </div>
      )}
      {shown.length === 0 ? <p className="t2">{w('swap_nothing')}</p> : (
        <ul className="swap-list">
          {shown.map((x, i) => (
            <motion.li key={x} {...rowIn(i, reduced)}>
              <button type="button" onClick={act(() => workout.choose(at, x))}>
                <img src={pictureOf(x)} alt="" width={64} height={64} decoding="async" />
                <span><b>{machineName(x, lang)}</b><small>{w(`kit_${kitFor(x)}` as WordKey)} · {muscleList(thing(x).main.slice(0, 2), lang)}</small></span>
              </button>
            </motion.li>
          ))}
        </ul>
      )}
      <ul className="swap-ways">
        {workout.canWait(at) && <li><button type="button" onClick={act(() => workout.later(at))}><Icon name="turn" /><span><b>{w('swap_later')}</b><small>{w('swap_later_sub')}</small></span></button></li>}
        {workout.canGo(at) && <li><button type="button" onClick={act(() => workout.drop(at))}><Icon name="x" /><span><b>{w('swap_drop')}</b></span></button></li>}
        {kitFor(id) !== 'body' && <li><button type="button" onClick={act(never)}><Icon name="trash" /><span><b>{w('swap_never')}</b><small>{w('swap_never_sub')}</small></span></button></li>}
      </ul>
    </div>
  )
}
