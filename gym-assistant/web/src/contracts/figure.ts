import type { JointName, MuscleId, Pose3D } from './body'

/**
 * One exercise as the 3D trainer performs it: a looping list of poses. Authored as joint
 * angles of a rig (see three/rig), sampled into joint positions for drawing.
 */
export interface ExerciseAnimation {
  /** Same id as the exercise it shows. */
  id: string
  /** One full repetition, in milliseconds, at normal speed. */
  durationMs: number
  /** Poses over one repetition; `t` runs 0..1 and the first and last pose match so it loops. */
  keyframes: ReadonlyArray<{ t: number; pose: RigPose }>
  /** Where the camera should start: degrees around the figure (0 = front, 90 = its left side). */
  viewAngle: number
  /** Equipment drawn with the figure, if any. */
  prop?: PropKind
  /** How far each muscle works, 0..1, for the highlight. */
  muscles: Readonly<Partial<Record<MuscleId, number>>>
}

/** Simple shapes drawn with the figure so the exercise reads at a glance. */
export type PropKind =
  | 'barbell' | 'dumbbells' | 'kettlebell' | 'bench' | 'incline_bench' | 'seat'
  | 'cable_high' | 'cable_low' | 'pullup_bar' | 'machine_seat_back' | 'leg_press_sled'
  | 'punching_bag' | 'mat' | 'box' | 'none'

/**
 * A pose of the rig, as angles in degrees. Everything is optional: missing values are the
 * neutral standing pose with the arms hanging. Positive directions are documented in three/rig.
 */
export interface RigPose {
  /** Where the pelvis is, in metres, relative to neutral standing (x left, y up, z forward). */
  root?: { x?: number; y?: number; z?: number }
  /** Whole-body lean: pitch forward, roll to the left, yaw turning left. */
  pelvis?: { pitch?: number; roll?: number; yaw?: number }
  /** Bend of the spine relative to the pelvis. */
  spine?: { pitch?: number; roll?: number; yaw?: number }
  head?: { pitch?: number; yaw?: number }
  leftShoulder?: ShoulderAngles
  rightShoulder?: ShoulderAngles
  /** Elbow bend: 0 straight, 150 fully bent. */
  leftElbow?: number
  rightElbow?: number
  leftHip?: HipAngles
  rightHip?: HipAngles
  /** Knee bend: 0 straight, 150 fully bent. */
  leftKnee?: number
  rightKnee?: number
  /** Ankle: positive points the toes down. */
  leftAnkle?: number
  rightAnkle?: number
}

export interface ShoulderAngles {
  /** Arm raised forward (positive) or back (negative): 0 hanging, 90 horizontal, 180 overhead. */
  flex?: number
  /** Arm raised out to the side: 0 hanging, 90 horizontal. */
  abduct?: number
  /** Twist of the upper arm about its own axis; positive turns the forearm outward. */
  rotate?: number
}

export interface HipAngles {
  /** Thigh raised forward (positive) or back (negative). */
  flex?: number
  /** Thigh moved out to the side. */
  abduct?: number
  /** Twist of the thigh; positive turns the knee outward. */
  rotate?: number
}

/** What the figure component draws. Implemented in three/Figure. */
export interface FigureProps {
  pose: Pose3D
  /** Muscles to light up, each 0..1. */
  muscles?: Readonly<Partial<Record<MuscleId, number>>>
  /** Joints to mark as the place of a fault. */
  faultJoints?: ReadonlyArray<JointName>
  /** 'solid' is the trainer; 'ghost' is a see-through figure for comparing two movements. */
  variant?: 'solid' | 'ghost'
  /** Overrides the body colour, e.g. to tell "you" from "ideal". */
  tint?: string
}
