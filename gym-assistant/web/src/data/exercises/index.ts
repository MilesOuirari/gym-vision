import type { ExerciseAnimation } from '../../contracts/figure'
import { bent_over_row } from './bent_over_row'
import { bicep_curl } from './bicep_curl'
import { deadlift } from './deadlift'
import { glute_bridge } from './glute_bridge'
import { lat_pulldown } from './lat_pulldown'
import { lateral_raise } from './lateral_raise'
import { lunge } from './lunge'
import { plank } from './plank'
import { push_up } from './push_up'
import { shoulder_press } from './shoulder_press'
import { squat } from './squat'
import { straight_punch } from './straight_punch'

/** Every authored exercise animation, by exercise id. See AUTHORING.md to add one. */
export const EXERCISE_ANIMATIONS = {
  squat,
  push_up,
  bicep_curl,
  shoulder_press,
  straight_punch,
  plank,
  lunge,
  deadlift,
  lateral_raise,
  bent_over_row,
  glute_bridge,
  lat_pulldown,
} satisfies Record<string, ExerciseAnimation>

export type AnimatedExerciseId = keyof typeof EXERCISE_ANIMATIONS

/** The animation for an exercise id, if one has been authored. */
export function exerciseAnimation(id: string): ExerciseAnimation | undefined {
  return (EXERCISE_ANIMATIONS as Record<string, ExerciseAnimation>)[id]
}
