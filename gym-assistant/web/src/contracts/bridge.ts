import type { JointName } from './body'

/**
 * What the Android app offers the interface, as `window.GymNative`. Every method takes and
 * returns plain strings (JSON where noted), which is all the Android bridge can pass.
 * In a normal browser the object is missing; native/bridge.ts then supplies sample data.
 */
export interface GymNative {
  /** JSON of DeviceInfo. */
  deviceInfo(): string
  /** Opens the camera coach for one exercise (a NativeExercise name such as "SQUAT"). */
  startCoaching(exercise: string): void
  /** Opens the processor test screen. */
  openProcessorTest(): void
  /** JSON of SetRecord for the most recent set, or "" if there is none yet. */
  lastSet(): string
  /** JSON array of the NativeExercise names the camera coach knows. */
  coachedExercises(): string
  /** Speaks a short line through the phone's text-to-speech. */
  speak(text: string): void
  /** A short vibration: 'tick' | 'success' | 'warning'. */
  haptic(kind: string): void
}

export interface DeviceInfo {
  model: string
  chipset: string
  appVersion: string
}

export type Grade = 'on_target' | 'borderline' | 'fix'

/** A finished set as the camera coach recorded it. */
export interface SetRecord {
  exercise: string
  exerciseTitle: string
  /** Milliseconds since 1970 when the set ended. */
  finishedAt: number
  score: number
  goodReps: number
  verdict: string
  loweringSeconds: number
  liftingSeconds: number
  loweringWord: string
  liftingWord: string
  repWord: string
  works: string[]
  nextSteps: string[]
  notes: string[]
  checks: Array<{
    id: string
    title: string
    aim: string | null
    grade: Grade
    conclusion: string
    /** One per repetition. */
    values: string[]
    grades: Array<Grade | null>
    /** Joints this check is about, for pinning it on the figure. */
    joints: JointName[]
  }>
  reps: RepRecord[]
}

export interface RepRecord {
  number: number
  score: number
  correct: boolean
  durationMs: number
  faults: Array<{ id: string; message: string; joints: JointName[] }>
  /**
   * The movement as the camera saw it: frames of the 17 joints in the order of JOINTS, each
   * [x, y, confidence] with x and y as fractions of the upright camera picture (y down, never
   * mirrored). `tMs` counts from the repetition's first frame. Up to 60 frames.
   */
  frames: Array<{ tMs: number; points: number[][] }>
}

declare global {
  interface Window {
    GymNative?: GymNative
    /** Called by the Android app when it returns from the camera coach with a new set. */
    onNativeSet?: (json: string) => void
    /** Called for the phone's back button; return true if the interface handled it. */
    onNativeBack?: () => boolean
  }
}
