/** The 3D demonstration of each movement; loaded when first shown. */
import type { MachineDemo } from '../machines/demo'
import { demosNow as machinesNow, loadDemos as loadMachine } from '../machines/registry'
import { move } from './list'

const files = import.meta.glob<{ demo: MachineDemo }>('./demos/*.tsx')
const byId = new Map(Object.entries(files).map(([path, load]) => [path.replace(/^.*\/|\.tsx$/g, ''), load]))
const loaded = new Map<string, MachineDemo>()

/** Movements with a file of their own here. */
export const MOVE_DEMO_IDS: readonly string[] = [...byId.keys()].sort()

export function moveDemoNow(id: string): MachineDemo | undefined {
  const { demo } = move(id)
  return demo ? machinesNow(demo.equipment)?.[demo.n] : loaded.get(id)
}
export async function loadMoveDemo(id: string): Promise<MachineDemo | undefined> {
  const { demo } = move(id)
  if (demo) return (await loadMachine(demo.equipment))[demo.n]
  const load = byId.get(id)
  if (!load) return undefined
  const m = await load()
  loaded.set(id, m.demo)
  return m.demo
}
