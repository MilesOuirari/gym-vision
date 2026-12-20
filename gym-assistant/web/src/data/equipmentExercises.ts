/**
 * Which of the app's exercises (app/exercises.ts) can be done on each piece of equipment.
 * Listed only where the movement genuinely fits: the 3D demonstration shows what you do on it,
 * and "Coach me on this" appears only when the first match is one the camera coach follows.
 * Most typical exercise first. Equipment not listed here gets the muscle figure and the
 * written set-up instead.
 */
export const EQUIPMENT_EXERCISES: Readonly<Record<string, readonly string[]>> = {
  // cable pulldowns: the lat pulldown demo is exactly this movement (not camera-coached)
  lat_pulldown: ['lat_pulldown'],
  fixed_arm_pulldown: ['lat_pulldown'],
  plate_loaded_lat_pulldown: ['lat_pulldown'],
  lat_pulldown_low_row_combo: ['lat_pulldown'],
  cable_multi_station_tower: ['lat_pulldown'],

  // racks and stands: the squat (and the deadlift from the floor)
  power_rack: ['squat'],
  half_rack: ['squat'],
  squat_stand: ['squat'],
  olympic_squat_rack: ['squat'],
  combo_rack: ['squat'],
  safety_squat_bar: ['squat'],
  lifting_platform: ['deadlift', 'squat'],

  // bars
  olympic_barbell: ['squat', 'deadlift', 'bent_over_row'],
  trap_bar: ['deadlift'],
  ez_curl_bar: ['bicep_curl'],
  fixed_barbell: ['bicep_curl', 'bent_over_row'],
  studio_barbell_set: ['squat', 'bent_over_row', 'shoulder_press'],

  // dumbbells and benches
  dumbbell: ['bicep_curl', 'shoulder_press', 'lateral_raise', 'lunge', 'bent_over_row'],
  adjustable_dumbbell: ['bicep_curl', 'shoulder_press', 'lateral_raise', 'lunge'],
  utility_bench: ['shoulder_press'],
  olympic_shoulder_press_bench: ['shoulder_press'],
  hip_thrust_bench: ['glute_bridge'],
  kettlebell: ['deadlift', 'squat'],

  // floor work
  exercise_mat: ['plank', 'glute_bridge', 'sit_up', 'push_up'],
  ab_mat: ['sit_up'],
  push_up_handles: ['push_up'],

  // boxing
  heavy_punching_bag: ['boxing'],
  freestanding_punching_bag: ['boxing'],
  boxing_gloves: ['boxing'],
  focus_mitts: ['boxing'],
}

export const exercisesForEquipment = (id: string): readonly string[] => EQUIPMENT_EXERCISES[id] ?? []
