import { useEffect, useState } from 'react'
import type { MachineDemo } from '../machines/demo'
import { demosNow, loadDemos } from '../machines/registry'
import { hasMove } from './list'
import { equipmentOf, isLift, machine } from '../train/machines'
import { loadMoveDemo, moveDemoNow } from './registry'

const nth = (id: string): number => (isLift(id) ? machine(id).demo!.n : 0)
const now = (id: string): MachineDemo | undefined => (hasMove(id) ? moveDemoNow(id) : demosNow(equipmentOf(id))?.[nth(id)])
const load = async (id: string): Promise<MachineDemo | undefined> => (hasMove(id) ? loadMoveDemo(id) : (await loadDemos(equipmentOf(id)))[nth(id)])

/** The 3D demonstration of a machine or a movement; undefined while it loads. */
export function useDemo(id: string): MachineDemo | undefined {
  const [demo, setDemo] = useState(() => ({ id, demo: now(id) }))
  useEffect(() => {
    let here = true
    void load(id).then((d) => { if (here) setDemo({ id, demo: d }) })
    return () => { here = false }
  }, [id])
  return demo.id === id ? demo.demo : now(id)
}
/** Loads what comes next, so that it is there when it is shown. */
export const preload = (ids: readonly string[]): void => { for (const id of ids) if (!now(id)) void load(id) }
/** The small picture of a machine or movement. */
export const pictureOf = (id: string): string => {
  const base = import.meta.env.BASE_URL
  return `${base}${hasMove(id) ? 'moves' : isLift(id) ? 'lifts' : 'machines'}/${id}.webp`
}
