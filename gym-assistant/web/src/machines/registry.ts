/**
 * Every machine demonstration, by equipment id. Each lives in its own file, demos/<equipment
 * id>.tsx, exporting `demos`: one or more movements, the typical one first. Files are found by
 * name and loaded when first shown.
 */
import type { MachineDemo } from './demo'

interface DemoModule { demos: readonly MachineDemo[] }
const files = import.meta.glob<DemoModule>('./demos/*.tsx')
const byId = new Map(Object.entries(files).map(([path, load]) => [path.replace(/^.*\/|\.tsx$/g, ''), load]))
const loaded = new Map<string, readonly MachineDemo[]>()

export const DEMO_IDS: readonly string[] = [...byId.keys()].sort()
export const hasDemo = (equipmentId: string): boolean => byId.has(equipmentId)
/** The demos if they are already in memory. */
export const demosNow = (equipmentId: string): readonly MachineDemo[] | undefined => loaded.get(equipmentId)
export async function loadDemos(equipmentId: string): Promise<readonly MachineDemo[]> {
  const load = byId.get(equipmentId)
  if (!load) return []
  const m = await load()
  loaded.set(equipmentId, m.demos)
  return m.demos
}
