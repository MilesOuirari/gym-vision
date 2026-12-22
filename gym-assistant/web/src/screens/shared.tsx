/** Rows shared by Library and Find. */
import { motion } from 'motion/react'
import { type ReactNode, useMemo, useState } from 'react'
import { bestSide, heatOf } from '../app/catalogue'
import type { AppExercise } from '../app/exercises'
import type { Equipment } from '../contracts/catalogue'
import { muscleList, useI18n } from '../i18n'
import { Icon } from '../ui/icons'
import { rowIn } from '../ui/motion'
import { MachineThumb, Thumb } from '../ui/Thumb'

export function EquipmentRow({ e, index, reduced, onOpen, detail }: { e: Equipment; index: number; reduced: boolean; onOpen: () => void; detail?: ReactNode }) {
  const { loc, lang } = useI18n()
  const heat = useMemo(() => heatOf(e.primaryMuscles, e.secondaryMuscles), [e])
  const side = bestSide(heat)
  const [picture, setPicture] = useState(true)
  const muscles = muscleList([...e.primaryMuscles, ...e.secondaryMuscles].slice(0, 3), lang)
  return (
    <motion.li {...rowIn(index, reduced)}>
      <button type="button" className={`row item with-machine ${detail ? 'tall' : ''}`} onClick={onOpen}>
        {picture ? <MachineThumb id={e.id} onMissing={() => setPicture(false)} /> : <Thumb heat={heat} side={side} />}
        <span className="item-text">
          <motion.b dir="auto" layoutId={`eq-name-${e.id}`} transition={{ duration: 0.38, ease: [0.22, 1, 0.36, 1] }}>{loc(e.name)}</motion.b>
          <small>{detail ?? muscles}</small>
        </span>
        <Icon name="fwd" className="chev flip-rtl" />
      </button>
    </motion.li>
  )
}

export function ExerciseRow({ x, index, reduced, onOpen }: { x: AppExercise; index: number; reduced: boolean; onOpen: () => void }) {
  const { loc, lang } = useI18n()
  const side = bestSide(x.heat)
  return (
    <motion.li {...rowIn(index, reduced)}>
      <button type="button" className="row item" onClick={onOpen}>
        <Thumb heat={x.heat} side={side} />
        <span className="item-text">
          <motion.b layoutId={`ex-name-${x.id}`} transition={{ duration: 0.38, ease: [0.22, 1, 0.36, 1] }}>{loc(x.name)}</motion.b>
          <small>{muscleList([...x.primaryMuscles, ...x.secondaryMuscles].slice(0, 3), lang)}</small>
        </span>
        <Icon name="fwd" className="chev flip-rtl" />
      </button>
    </motion.li>
  )
}
