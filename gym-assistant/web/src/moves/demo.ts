/**
 * A demonstration of a movement in this library. The same format as for machines
 * (src/machines/demo.ts); its name and instructions are in words/, so none is given here.
 */
import { defineDemo, type DemoSpec, type MachineDemo } from '../machines/demo'

export function defineMove(id: string, spec: Omit<DemoSpec, 'id' | 'name'>): MachineDemo {
  return defineDemo({ ...spec, id, name: { en: id, de: id, fr: id, ar: id } })
}
