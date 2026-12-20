/**
 * The body as the whole app names it. These names are shared by the camera side (the
 * Android app sends them), the 3D figure and the exercise data, so they must not change.
 */

/** The 17 points the camera's pose model reports, in its order. */
export const JOINTS = [
  'nose',
  'left_eye', 'right_eye',
  'left_ear', 'right_ear',
  'left_shoulder', 'right_shoulder',
  'left_elbow', 'right_elbow',
  'left_wrist', 'right_wrist',
  'left_hip', 'right_hip',
  'left_knee', 'right_knee',
  'left_ankle', 'right_ankle',
] as const
export type JointName = (typeof JOINTS)[number]

/** Muscle groups the figure can light up. */
export const MUSCLES = [
  'neck', 'upper_traps',
  'front_delts', 'side_delts', 'rear_delts',
  'chest',
  'biceps', 'triceps', 'forearms',
  'lats', 'mid_back', 'lower_back',
  'abs', 'obliques',
  'hip_flexors', 'glutes', 'abductors', 'adductors',
  'quads', 'hamstrings', 'calves', 'shins',
] as const
export type MuscleId = (typeof MUSCLES)[number]

/** A point in metres: x to the figure's left, y up from the floor, z toward where it faces. */
export type Vec3 = readonly [number, number, number]

/** Where every joint is. The floor is y = 0 and the figure stands near the origin. */
export type Pose3D = Readonly<Record<JointName, Vec3>>
