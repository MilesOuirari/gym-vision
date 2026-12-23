/**
 * The machines the guided workout can use: what each is for, which joints it loads, and a
 * careful first weight. Words are in words.ts.
 */
import type { MuscleId } from '../contracts/body'

export type BodyPart = 'knee' | 'back' | 'shoulder' | 'elbow' | 'wrist' | 'neck' | 'hip' | 'ankle' | 'other'
/** What a machine trains; machines with the same job can stand in for each other. */
export type Job = 'legs' | 'hams' | 'push' | 'pull' | 'core'

export interface GuidedMachine {
  /** Equipment id; there is a 3D demonstration for each. */
  id: string
  job: Job
  main: readonly MuscleId[]
  /** Joints that carry load or bend far under load: left out when one of them hurts. */
  loads: readonly BodyPart[]
  /** First weight as a share of body weight: light on purpose, the first sets find the right one. */
  share: number
  /** The smallest sensible change, kg. */
  step: number
}

const m = (id: string, job: Job, main: readonly MuscleId[], loads: readonly BodyPart[], share: number, step = 2.5): GuidedMachine => ({ id, job, main, loads, share, step })

/** In each job the first machine is the usual choice, later ones stand in for it. */
export const MACHINES: readonly GuidedMachine[] = [
  m('leg_press_horizontal', 'legs', ['quads', 'glutes'], ['knee', 'hip', 'ankle', 'back'], 0.5, 5),
  m('leg_press_45', 'legs', ['quads', 'glutes'], ['knee', 'hip', 'ankle', 'back'], 0.45, 5),
  m('leg_extension', 'legs', ['quads'], ['knee'], 0.2),
  m('hip_abductor', 'legs', ['glutes', 'abductors'], ['hip'], 0.25),
  m('seated_leg_curl', 'hams', ['hamstrings'], ['knee'], 0.2),
  m('lying_leg_curl', 'hams', ['hamstrings'], ['knee', 'back'], 0.15),
  m('back_extension_machine', 'hams', ['lower_back', 'glutes'], ['back', 'hip'], 0.25),
  m('seated_chest_press_machine', 'push', ['chest', 'triceps'], ['shoulder', 'elbow', 'wrist'], 0.2),
  m('pec_deck_machine', 'push', ['chest'], ['shoulder'], 0.15),
  m('incline_chest_press_machine', 'push', ['chest', 'front_delts'], ['shoulder', 'elbow', 'wrist'], 0.15),
  m('triceps_extension_machine', 'push', ['triceps'], ['elbow', 'wrist'], 0.12),
  m('seated_row_machine', 'pull', ['mid_back', 'lats'], ['elbow', 'wrist', 'shoulder'], 0.25),
  m('lat_pulldown', 'pull', ['lats', 'biceps'], ['shoulder', 'elbow', 'wrist', 'neck'], 0.3),
  m('seated_cable_row', 'pull', ['mid_back', 'lats'], ['back', 'elbow', 'wrist', 'shoulder'], 0.25),
  m('reverse_fly_machine', 'pull', ['rear_delts', 'mid_back'], ['shoulder'], 0.08),
  m('biceps_curl_machine', 'pull', ['biceps'], ['elbow', 'wrist'], 0.12),
  m('ab_crunch_machine', 'core', ['abs'], ['back', 'neck', 'hip'], 0.15),
  m('rotary_torso', 'core', ['obliques'], ['back'], 0.15),
]

export const machine = (id: string): GuidedMachine => {
  const found = MACHINES.find((x) => x.id === id)
  if (!found) throw new Error(`no guided machine ${id}`)
  return found
}

/** A machine for the same job that spares `sore` and is not in `used`; null if there is none. */
export function standIn(id: string, used: readonly string[], sore: readonly BodyPart[]): GuidedMachine | null {
  const from = machine(id)
  const free = MACHINES.filter((x) => x.job === from.job && x.id !== id && !used.includes(x.id) && !x.loads.some((p) => sore.includes(p)))
  const alike = (x: GuidedMachine): number => x.main.filter((mu) => from.main.includes(mu)).length
  return free.sort((a, b) => alike(b) - alike(a))[0] ?? null
}

export const roundTo = (kg: number, step: number): number => Math.max(step, Math.round(kg / step) * step)

export const firstLoad = (x: GuidedMachine, bodyKg = 70): number => roundTo(x.share * Math.min(110, Math.max(40, bodyKg)), x.step)

/** The first workout: the whole body on five machines, biggest muscles first. */
export const FIRST_WORKOUT: ReadonlyArray<{ id: string; sets: number; reps: number; rest: number }> = [
  { id: 'leg_press_horizontal', sets: 3, reps: 10, rest: 90 },
  { id: 'seated_chest_press_machine', sets: 3, reps: 10, rest: 90 },
  { id: 'seated_row_machine', sets: 3, reps: 10, rest: 90 },
  { id: 'seated_leg_curl', sets: 2, reps: 12, rest: 75 },
  { id: 'ab_crunch_machine', sets: 2, reps: 12, rest: 60 },
]
