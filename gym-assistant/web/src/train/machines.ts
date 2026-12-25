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
  by: Tool
  /** The lightest there is: an empty bar weighs something too. Default: one step. */
  least?: number
  /** One in each hand: the weight is that of one. */
  pair?: boolean
  /** One side, then the other. */
  sides?: boolean
  /** Which demonstration shows it, when it is not the first one of the equipment with this id. */
  demo?: { on: string; n: number }
  /** Takes practice: not put in front of someone who has just started. */
  skilled?: boolean
  /** How much of the body goes up and down with the weight, 0 … 1. */
  body?: number
}

/** What is taken hold of: a machine with a fixed path, a cable, or a free weight. */
export type Tool = 'machine' | 'cable' | 'dumbbell' | 'barbell'
/** As a person chooses: dumbbells, barbells and kettlebells are all free weights. */
export type Kit = 'machine' | 'cable' | 'free'
export const KITS: readonly Kit[] = ['machine', 'cable', 'free']

const m = (id: string, job: Job, main: readonly MuscleId[], loads: readonly BodyPart[], share: number, step = 2.5): GuidedMachine => ({ id, job, main, loads, share, step, by: id === 'lat_pulldown' || id === 'seated_cable_row' ? 'cable' : 'machine' })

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

const lift = (id: string, by: Tool, on: string, n: number, job: Job, main: string, loads: string, share: number, step: number, o: Pick<GuidedMachine, 'least' | 'pair' | 'sides' | 'skilled' | 'body'> = {}): GuidedMachine =>
  ({ id, job, by, main: main.split(' ') as MuscleId[], loads: loads.split(' ') as BodyPart[], share, step, demo: { on, n }, ...o })
const BAR = { least: 20, skilled: true }
const PAIR = { least: 2, pair: true }

/**
 * Cables and free weights. `share` is of body weight as for the machines: for a barbell all of it
 * with the bar, for dumbbells the weight of one. Words are in words/lifts.ts.
 */
export const LIFTS: readonly GuidedMachine[] = [
  lift('back_squat', 'barbell', 'power_rack', 0, 'legs', 'quads glutes', 'knee hip back ankle', 0.35, 2.5, { ...BAR, body: 0.7 }),
  lift('smith_squat', 'machine', 'smith_machine', 0, 'legs', 'quads glutes', 'knee hip back ankle', 0.25, 2.5, { least: 10, body: 0.7 }),
  lift('romanian_deadlift', 'barbell', 'bumper_plate', 0, 'hams', 'hamstrings glutes lower_back', 'back hip', 0.4, 2.5, { ...BAR, body: 0.4 }),
  lift('deadlift', 'barbell', 'lifting_platform', 0, 'hams', 'glutes hamstrings lower_back', 'back hip knee', 0.5, 2.5, { ...BAR, body: 0.5 }),
  lift('trap_bar_deadlift', 'barbell', 'trap_bar', 0, 'hams', 'glutes quads hamstrings', 'back hip knee', 0.5, 2.5, { ...BAR, body: 0.5 }),
  lift('barbell_hip_thrust', 'barbell', 'hip_thrust_bench', 0, 'hams', 'glutes hamstrings', 'hip back', 0.4, 2.5, { ...BAR, body: 0.3 }),
  lift('kettlebell_swing', 'dumbbell', 'kettlebell', 0, 'hams', 'glutes hamstrings lower_back', 'back hip', 0.18, 4, { least: 4, skilled: true, body: 0.3 }),

  lift('bench_press', 'barbell', 'olympic_flat_bench', 0, 'push', 'chest triceps front_delts', 'shoulder elbow wrist', 0.3, 2.5, BAR),
  lift('incline_bench_press', 'barbell', 'olympic_incline_bench', 0, 'push', 'chest front_delts triceps', 'shoulder elbow wrist', 0.25, 2.5, BAR),
  lift('dumbbell_bench_press', 'dumbbell', 'flat_bench', 0, 'push', 'chest triceps front_delts', 'shoulder elbow wrist', 0.1, 2, PAIR),
  lift('incline_dumbbell_press', 'dumbbell', 'adjustable_bench', 0, 'push', 'chest front_delts triceps', 'shoulder elbow wrist', 0.09, 2, PAIR),
  lift('cable_fly', 'cable', 'cable_crossover', 0, 'push', 'chest front_delts', 'shoulder', 0.06, 2.5, { pair: true }),
  lift('cable_chest_press', 'cable', 'functional_trainer', 0, 'push', 'chest triceps front_delts', 'shoulder elbow wrist', 0.1, 2.5, { pair: true }),
  lift('barbell_shoulder_press', 'barbell', 'olympic_shoulder_press_bench', 0, 'push', 'front_delts triceps side_delts', 'shoulder elbow wrist neck', 0.22, 2.5, BAR),
  lift('seated_dumbbell_press', 'dumbbell', 'utility_bench', 0, 'push', 'front_delts side_delts triceps', 'shoulder elbow wrist', 0.08, 2, PAIR),
  lift('side_raise', 'dumbbell', 'dumbbell', 0, 'push', 'side_delts', 'shoulder', 0.05, 1, PAIR),
  lift('triceps_pushdown', 'cable', 'adjustable_cable_column', 0, 'push', 'triceps', 'elbow wrist', 0.15, 2.5),

  lift('barbell_row', 'barbell', 'olympic_barbell', 0, 'pull', 'mid_back lats biceps', 'back shoulder elbow', 0.3, 2.5, BAR),
  lift('one_arm_dumbbell_row', 'dumbbell', 'flat_bench', 1, 'pull', 'lats mid_back biceps', 'elbow shoulder', 0.14, 2, { least: 2, sides: true }),
  lift('chest_supported_row', 'dumbbell', 'adjustable_bench', 1, 'pull', 'mid_back lats rear_delts', 'elbow shoulder', 0.1, 2, PAIR),
  lift('standing_cable_row', 'cable', 'functional_trainer', 1, 'pull', 'mid_back lats biceps', 'back elbow shoulder', 0.12, 2.5, { pair: true }),
  lift('straight_arm_pulldown', 'cable', 'cable_attachments', 1, 'pull', 'lats', 'shoulder', 0.15, 2.5),
  lift('one_arm_cable_row', 'cable', 'cable_attachments', 2, 'pull', 'lats mid_back biceps', 'elbow shoulder', 0.12, 2.5, { sides: true }),
  lift('face_pull', 'cable', 'adjustable_cable_column', 1, 'pull', 'rear_delts mid_back', 'shoulder', 0.12, 2.5),
  lift('ez_bar_curl', 'barbell', 'ez_curl_bar', 0, 'pull', 'biceps forearms', 'elbow wrist', 0.15, 2.5, { least: 7.5 }),
  lift('dumbbell_curl', 'dumbbell', 'utility_bench', 1, 'pull', 'biceps forearms', 'elbow wrist', 0.07, 1, PAIR),
  lift('cable_curl', 'cable', 'adjustable_cable_column', 2, 'pull', 'biceps forearms', 'elbow wrist', 0.14, 2.5),
  lift('wood_chop', 'cable', 'functional_trainer', 2, 'core', 'obliques abs', 'back shoulder', 0.08, 2.5, { sides: true }),
]

/** Everything with a weight that a workout can lead. */
export const WEIGHTED: readonly GuidedMachine[] = [...MACHINES, ...LIFTS]
const byId = new Map(WEIGHTED.map((x) => [x.id, x]))
export const isWeighted = (id: unknown): boolean => typeof id === 'string' && byId.has(id)
export const isLift = (id: string): boolean => !!byId.get(id)?.demo
/** The equipment something is done on: the page in the library, and what is taken when it is taken. */
export const equipmentOf = (id: string): string => byId.get(id)?.demo?.on ?? id
export const kitOf = (x: GuidedMachine): Kit => (x.by === 'machine' || x.by === 'cable' ? x.by : 'free')
/** "Never the flat bench" also means what is done on it. */
export const refused = (id: string, list: readonly string[] = []): boolean => list.includes(id) || list.includes(equipmentOf(id))
export const leastOf = (x: GuidedMachine): number => x.least ?? x.step

export const machine = (id: string): GuidedMachine => {
  const found = byId.get(id)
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

export const firstLoad = (x: GuidedMachine, bodyKg = 70): number => Math.max(leastOf(x), roundTo(x.share * Math.min(110, Math.max(40, bodyKg)), x.step))

/** The first workout: the whole body on five machines, biggest muscles first. */
export const FIRST_WORKOUT: ReadonlyArray<{ id: string; sets: number; reps: number; rest: number }> = [
  { id: 'leg_press_horizontal', sets: 3, reps: 10, rest: 90 },
  { id: 'seated_chest_press_machine', sets: 3, reps: 10, rest: 90 },
  { id: 'seated_row_machine', sets: 3, reps: 10, rest: 90 },
  { id: 'seated_leg_curl', sets: 2, reps: 12, rest: 75 },
  { id: 'ab_crunch_machine', sets: 2, reps: 12, rest: 60 },
]
