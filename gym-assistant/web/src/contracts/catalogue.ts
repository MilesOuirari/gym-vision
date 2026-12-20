import type { MuscleId } from './body'

export type Lang = 'en' | 'de' | 'fr' | 'ar'

/** Text in the app's languages. English is always present; others fall back to it. */
export type Localized = { en: string } & Partial<Record<Exclude<Lang, 'en'>, string>>

export type EquipmentCategory =
  | 'upper_body_push_and_arms' | 'back_and_core' | 'legs_and_glutes'
  | 'cables_racks_benches' | 'cardio' | 'free_weights_and_functional'

/** One type of gym equipment, from the researched catalogue (data/equipment.json). */
export interface Equipment {
  id: string
  name: Localized
  aliases: string[]
  category: EquipmentCategory
  resistance: 'selectorized' | 'plate_loaded' | 'cable' | 'bodyweight' | 'free_weight' | 'cardio' | 'other'
  primaryMuscles: MuscleId[]
  secondaryMuscles: MuscleId[]
  /** Names of the exercises done on it, as researched. */
  mainExercises: string[]
  /** Ids of entries in data/exercises that have a 3D demonstration, most typical first. */
  exerciseIds: string[]
  setup: string[]
  formCues: string[]
  commonMistakes: string[]
  looksLike: string
  /** How well a phone camera a few metres away can judge the movement on it. */
  cameraCoaching: 'good' | 'partial' | 'poor'
  cameraNote: string
  exampleModels: string[]
}

/** One exercise with a 3D demonstration (data/exercises). */
export interface Exercise {
  id: string
  name: Localized
  /** Equipment ids it can be done with; empty for bodyweight. */
  equipmentIds: string[]
  primaryMuscles: MuscleId[]
  secondaryMuscles: MuscleId[]
  steps: string[]
  cues: string[]
  mistakes: string[]
  /** Set when the camera can count and score it live: the Android side's exercise name. */
  liveCoaching?: NativeExercise
}

/** The exercises the Android camera coach knows. Must match ExerciseType in the Android code. */
export type NativeExercise = string
