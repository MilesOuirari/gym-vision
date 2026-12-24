/** Equipment and body areas, as the screens need them. */
import type { MuscleId } from '../contracts/body'
import type { Equipment } from '../contracts/catalogue'
import equipmentJson from '../data/equipment.json'
import { exercisesForEquipment } from '../data/equipmentExercises'
import type { MessageKey } from '../i18n'
import { type AppExercise, exerciseById } from './exercises'

export const EQUIPMENT = equipmentJson as unknown as readonly Equipment[]
const BY_ID = new Map(EQUIPMENT.map((e) => [e.id, e]))
export const equipmentById = (id: string): Equipment | undefined => BY_ID.get(id)

export type Area = 'legs' | 'back' | 'chest' | 'shoulders' | 'arms' | 'core' | 'cardio'
export const AREAS: readonly Area[] = ['legs', 'back', 'chest', 'shoulders', 'arms', 'core', 'cardio']
export const areaKey = (a: Area): MessageKey => `area_${a}` as MessageKey
export const isArea = (s: string | undefined): s is Area => !!s && (AREAS as readonly string[]).includes(s)

const MUSCLE_AREA: Record<MuscleId, Area> = {
  quads: 'legs', hamstrings: 'legs', glutes: 'legs', calves: 'legs', shins: 'legs', adductors: 'legs', abductors: 'legs', hip_flexors: 'legs',
  lats: 'back', mid_back: 'back', lower_back: 'back', upper_traps: 'back', rear_delts: 'back', neck: 'back',
  chest: 'chest',
  front_delts: 'shoulders', side_delts: 'shoulders',
  biceps: 'arms', triceps: 'arms', forearms: 'arms',
  abs: 'core', obliques: 'core',
}

/** Muscles lit on the filter figure for an area. */
export const AREA_MUSCLES: Record<Area, Partial<Record<MuscleId, number>>> = {
  legs: { quads: 1, glutes: 1, hamstrings: 0.9, calves: 0.75, adductors: 0.75, abductors: 0.6 },
  back: { lats: 1, mid_back: 1, lower_back: 0.9, upper_traps: 0.75, rear_delts: 0.6 },
  chest: { chest: 1, front_delts: 0.4 },
  shoulders: { front_delts: 1, side_delts: 1, rear_delts: 0.75, upper_traps: 0.4 },
  arms: { biceps: 1, triceps: 1, forearms: 0.75 },
  core: { abs: 1, obliques: 0.9, lower_back: 0.4 },
  cardio: { quads: 0.85, glutes: 0.75, hamstrings: 0.7, calves: 0.75, lats: 0.4, front_delts: 0.4 },
}

/** Which way the figure turns to show an area: degrees the figure is turned away from the viewer. */
export const AREA_YAW: Record<Area | 'all', number> = {
  all: 180, legs: 155, back: 180, chest: 0, shoulders: 35, arms: 25, core: 0, cardio: 20,
}

const BACK_SIDE: ReadonlySet<MuscleId> = new Set(['lats', 'mid_back', 'lower_back', 'upper_traps', 'rear_delts', 'glutes', 'hamstrings', 'calves', 'triceps', 'neck'])

export function equipmentAreas(e: Equipment): Area[] {
  if (e.category === 'cardio') return ['cardio']
  const out: Area[] = []
  for (const m of e.primaryMuscles) {
    const a = MUSCLE_AREA[m]
    if (a && !out.includes(a)) out.push(a)
  }
  return out
}

export function heatOf(primary: readonly MuscleId[], secondary: readonly MuscleId[]): Partial<Record<MuscleId, number>> {
  const heat: Partial<Record<MuscleId, number>> = {}
  for (const m of secondary) heat[m] = 0.5
  for (const m of primary) heat[m] = 1
  return heat
}

/** Front or back, whichever shows more of the work. */
export function bestSide(heat: Partial<Record<MuscleId, number>>): 'front' | 'back' {
  let front = 0
  let back = 0
  for (const [m, v] of Object.entries(heat) as [MuscleId, number][]) {
    if (BACK_SIDE.has(m)) back += v
    else front += v
  }
  return back > front ? 'back' : 'front'
}

const RATING: Record<Equipment['cameraCoaching'], number> = { good: 0, partial: 1, poor: 2 }
const name = (e: Equipment): string => e.name.en

export function equipmentInArea(area: Area | null): Equipment[] {
  const list = area ? EQUIPMENT.filter((e) => equipmentAreas(e).includes(area)) : EQUIPMENT.filter((e) => e.primaryMuscles.length > 0)
  return [...list].sort((a, b) => RATING[a.cameraCoaching] - RATING[b.cameraCoaching] || name(a).localeCompare(name(b)))
}

export function areaCounts(): Record<Area, number> {
  const c = Object.fromEntries(AREAS.map((a) => [a, 0])) as Record<Area, number>
  for (const e of EQUIPMENT) for (const a of equipmentAreas(e)) c[a]++
  return c
}

const fold = (s: string): string => s.toLowerCase().replace(/œ/g, 'oe').normalize('NFD').replace(/[\u0300-\u036f]/g, '')

export function searchEquipment(q: string): Equipment[] {
  const needle = fold(q.trim())
  if (!needle) return []
  const score = (e: Equipment): number => {
    const names = [e.name.en, e.name.de, e.name.fr, e.name.ar].filter(Boolean).map((n) => fold(n as string))
    if (names.some((n) => n.startsWith(needle))) return 0
    if (names.some((n) => n.includes(needle))) return 1
    if (e.aliases.some((a) => fold(a).includes(needle))) return 2
    if (e.mainExercises.some((a) => fold(a).includes(needle))) return 3
    return 9
  }
  return EQUIPMENT.map((e) => [e, score(e)] as const).filter(([, s]) => s < 9).sort((a, b) => a[1] - b[1]).map(([e]) => e)
}

export function searchExercises(q: string, all: readonly AppExercise[]): AppExercise[] {
  const needle = fold(q.trim())
  if (!needle) return []
  return all.filter((x) => [x.name.en, x.name.de, x.name.fr, x.name.ar].some((n) => n && fold(n).includes(needle)))
}

/** The app's exercises that fit this equipment, most typical first. */
export function exercisesOn(e: Equipment): AppExercise[] {
  return exercisesForEquipment(e.id).map(exerciseById).filter((x): x is AppExercise => !!x)
}
