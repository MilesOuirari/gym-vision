/**
 * Every movement, without words (those are in words/) and without the 3D (that is in demos/).
 * `level` follows the usual order in which calisthenics is taught; `met` the 2024 Adult Compendium
 * of Physical Activities where it lists the activity, otherwise the nearest listed one.
 */
import type { MuscleId } from '../contracts/body'
import type { BodyPart } from '../train/machines'
import type { Job, Move, Need } from './types'

interface More { needs?: Need[]; hold?: true; sides?: true; jump?: true; timed?: true; met?: number; camera?: string; demo?: [string, number] }
const MET: Record<Job, number> = { push: 5, overhead: 5, dip: 5, pull: 5, row: 4.5, core: 3.8, legs: 5, hinge: 4, skill: 4, cardio: 8, warm: 2.5 }

const m = (id: string, job: Job, level: number, main: string, loads: string, range: [number, number], o: More = {}): Move => ({
  id, job, level, range,
  main: main.split(' ') as MuscleId[],
  loads: (loads ? loads.split(' ') : []) as BodyPart[],
  needs: o.needs ?? [], hold: !!o.hold, sides: !!o.sides, jump: !!o.jump, timed: !!o.timed || !!o.hold,
  met: o.met ?? MET[job], camera: o.camera,
  demo: o.demo && { equipment: o.demo[0], n: o.demo[1] },
})

export const MOVES: readonly Move[] = [
  // ---- pushing
  m('wall_push_up', 'push', 1, 'chest triceps front_delts', 'wrist', [10, 20], { needs: ['wall'], met: 3 }),
  m('incline_push_up', 'push', 2, 'chest triceps front_delts', 'wrist shoulder elbow', [8, 15], { needs: ['chair'], met: 3.8 }),
  m('knee_push_up', 'push', 2, 'chest triceps front_delts', 'wrist shoulder elbow', [8, 15], { met: 3.8 }),
  m('push_up', 'push', 3, 'chest triceps front_delts', 'wrist shoulder elbow', [6, 15], { camera: 'push_up' }),
  m('decline_push_up', 'push', 4, 'chest front_delts triceps', 'wrist shoulder elbow', [6, 12], { needs: ['chair'] }),
  m('diamond_push_up', 'push', 5, 'triceps chest front_delts', 'wrist shoulder elbow', [6, 12]),
  m('archer_push_up', 'push', 6, 'chest triceps front_delts', 'wrist shoulder elbow', [3, 8], { sides: true }),
  m('pseudo_planche_push_up', 'push', 7, 'front_delts chest triceps', 'wrist shoulder elbow', [4, 8]),
  m('one_arm_push_up', 'push', 8, 'chest triceps front_delts', 'wrist shoulder elbow', [1, 5], { sides: true }),
  // ---- overhead
  m('pike_push_up', 'overhead', 4, 'front_delts triceps upper_traps', 'wrist shoulder elbow neck', [6, 12]),
  m('elevated_pike_push_up', 'overhead', 5, 'front_delts triceps upper_traps', 'wrist shoulder elbow neck', [5, 10], { needs: ['chair'] }),
  m('wall_handstand', 'overhead', 5, 'front_delts upper_traps triceps', 'wrist shoulder neck', [15, 45], { needs: ['wall'], hold: true }),
  m('wall_handstand_push_up', 'overhead', 7, 'front_delts triceps upper_traps', 'wrist shoulder elbow neck', [3, 8], { needs: ['wall'] }),
  m('handstand', 'overhead', 7, 'front_delts upper_traps forearms', 'wrist shoulder neck', [5, 30], { hold: true }),
  m('band_overhead_press', 'overhead', 2, 'front_delts triceps', 'shoulder elbow', [8, 15], { needs: ['band'], met: 3.5 }),
  m('dumbbell_overhead_press', 'overhead', 2, 'front_delts triceps', 'shoulder elbow wrist', [8, 12], { needs: ['dumbbells'], met: 3.5, camera: 'shoulder_press', demo: ['adjustable_dumbbell', 0] }),
  m('dumbbell_lateral_raise', 'overhead', 2, 'side_delts', 'shoulder', [10, 15], { needs: ['dumbbells'], met: 3.5, camera: 'lateral_raise', demo: ['dumbbell', 0] }),
  // ---- dips
  m('bench_dip', 'dip', 2, 'triceps chest front_delts', 'shoulder wrist elbow', [8, 15], { needs: ['chair'], met: 3.8 }),
  m('support_hold', 'dip', 3, 'triceps front_delts chest', 'shoulder wrist elbow', [15, 40], { needs: ['dip_bars'], hold: true }),
  m('negative_dip', 'dip', 4, 'chest triceps front_delts', 'shoulder elbow wrist', [3, 6], { needs: ['dip_bars'] }),
  m('dip', 'dip', 5, 'chest triceps front_delts', 'shoulder elbow wrist', [5, 12], { needs: ['dip_bars'], demo: ['dip_bars', 0] }),
  m('ring_dip', 'dip', 7, 'triceps chest front_delts', 'shoulder elbow wrist', [3, 8], { needs: ['rings'], demo: ['gymnastic_rings', 0] }),
  // ---- pulling down
  m('dead_hang', 'pull', 1, 'forearms lats', 'shoulder wrist', [15, 45], { needs: ['bar'], hold: true, met: 3 }),
  m('scapular_pull_up', 'pull', 2, 'lats mid_back forearms', 'shoulder wrist', [6, 12], { needs: ['bar'], met: 3.8 }),
  m('negative_pull_up', 'pull', 3, 'lats biceps mid_back', 'shoulder elbow wrist', [3, 6], { needs: ['bar'] }),
  m('chin_up', 'pull', 4, 'lats biceps mid_back', 'shoulder elbow wrist', [3, 10], { needs: ['bar'], met: 6 }),
  m('pull_up', 'pull', 5, 'lats biceps mid_back', 'shoulder elbow wrist', [3, 10], { needs: ['bar'], met: 6, demo: ['pull_up_bar', 0] }),
  m('archer_pull_up', 'pull', 7, 'lats biceps mid_back', 'shoulder elbow wrist', [2, 6], { needs: ['bar'], sides: true, met: 6 }),
  m('high_pull_up', 'pull', 7, 'lats mid_back biceps', 'shoulder elbow wrist', [3, 6], { needs: ['bar'], met: 7 }),
  m('muscle_up', 'pull', 8, 'lats chest triceps', 'shoulder elbow wrist', [1, 5], { needs: ['bar'], met: 8 }),
  // ---- pulling toward you
  m('table_row', 'row', 2, 'mid_back lats biceps', 'shoulder elbow wrist', [6, 12], { needs: ['table'], met: 3.8 }),
  m('inverted_row', 'row', 3, 'mid_back lats biceps', 'shoulder elbow wrist', [6, 12], { needs: ['low_bar'] }),
  m('backpack_row', 'row', 1, 'mid_back lats biceps', 'back elbow', [8, 15], { needs: ['backpack'], met: 3.5, camera: 'bent_over_row' }),
  m('band_row', 'row', 1, 'mid_back lats biceps', 'elbow', [10, 15], { needs: ['band'], met: 3.5 }),
  m('dumbbell_row', 'row', 2, 'lats mid_back biceps', 'back elbow', [8, 12], { needs: ['dumbbells'], sides: true, met: 3.5 }),
  m('tuck_front_lever_row', 'row', 7, 'lats mid_back biceps', 'shoulder elbow wrist', [3, 8], { needs: ['bar'] }),
  // ---- the middle
  m('dead_bug', 'core', 1, 'abs hip_flexors', '', [8, 14], { met: 3 }),
  m('plank', 'core', 2, 'abs obliques', 'shoulder elbow', [20, 60], { hold: true, met: 3.3, camera: 'plank' }),
  m('side_plank', 'core', 3, 'obliques abs abductors', 'shoulder elbow', [15, 45], { hold: true, sides: true, met: 3.3 }),
  m('bicycle_crunch', 'core', 2, 'obliques abs hip_flexors', 'neck back', [12, 24]),
  m('hollow_hold', 'core', 3, 'abs hip_flexors', 'back neck', [15, 40], { hold: true }),
  m('hanging_knee_raise', 'core', 4, 'abs hip_flexors', 'shoulder wrist', [6, 15], { needs: ['bar'] }),
  m('hanging_leg_raise', 'core', 6, 'abs hip_flexors', 'shoulder wrist back', [5, 12], { needs: ['bar'] }),
  m('toes_to_bar', 'core', 7, 'abs hip_flexors lats', 'shoulder wrist back', [3, 10], { needs: ['bar'] }),
  m('dragon_flag', 'core', 8, 'abs lats hip_flexors', 'back neck shoulder', [2, 6], { needs: ['anchor'] }),
  m('superman', 'core', 1, 'lower_back glutes', 'back neck', [8, 15], { met: 3 }),
  m('bird_dog', 'core', 1, 'lower_back glutes abs', 'wrist knee', [6, 12], { sides: true, met: 3 }),
  // ---- legs
  m('squat', 'legs', 1, 'quads glutes', 'knee hip ankle', [10, 25], { camera: 'squat' }),
  m('wall_sit', 'legs', 2, 'quads glutes', 'knee', [20, 60], { needs: ['wall'], hold: true, met: 3.8 }),
  m('step_up', 'legs', 2, 'quads glutes', 'knee hip', [8, 15], { needs: ['chair'], sides: true, met: 6, demo: ['step_platform', 0] }),
  m('split_squat', 'legs', 2, 'quads glutes', 'knee hip ankle', [8, 15], { sides: true, camera: 'lunge' }),
  m('reverse_lunge', 'legs', 2, 'quads glutes hamstrings', 'knee hip ankle', [8, 14], { sides: true, camera: 'lunge' }),
  m('backpack_squat', 'legs', 3, 'quads glutes', 'knee hip ankle back', [8, 15], { needs: ['backpack'], camera: 'squat' }),
  m('bulgarian_split_squat', 'legs', 4, 'quads glutes', 'knee hip ankle', [6, 12], { needs: ['chair'], sides: true, camera: 'lunge' }),
  m('cossack_squat', 'legs', 4, 'quads adductors glutes', 'knee hip ankle', [5, 10], { sides: true }),
  m('jump_squat', 'legs', 4, 'quads glutes calves', 'knee hip ankle', [6, 12], { jump: true, met: 8 }),
  m('calf_raise', 'legs', 1, 'calves', 'ankle', [12, 25], { met: 3 }),
  m('box_pistol', 'legs', 5, 'quads glutes', 'knee hip ankle', [4, 10], { needs: ['chair'], sides: true }),
  m('shrimp_squat', 'legs', 6, 'quads glutes', 'knee hip ankle', [3, 8], { sides: true }),
  m('pistol_squat', 'legs', 7, 'quads glutes hip_flexors', 'knee hip ankle', [2, 8], { sides: true }),
  // ---- back of the legs
  m('glute_bridge', 'hinge', 1, 'glutes hamstrings', '', [10, 20], { met: 3, camera: 'glute_bridge', demo: ['exercise_mat', 0] }),
  m('single_leg_bridge', 'hinge', 3, 'glutes hamstrings', 'hip', [6, 14], { sides: true }),
  m('dumbbell_deadlift', 'hinge', 2, 'hamstrings glutes lower_back', 'back hip', [8, 12], { needs: ['dumbbells'], met: 5, camera: 'deadlift' }),
  m('nordic_curl', 'hinge', 7, 'hamstrings glutes', 'knee', [2, 8], { needs: ['anchor'] }),
  // ---- skills that are held
  m('frog_stand', 'skill', 3, 'front_delts forearms abs', 'wrist elbow shoulder', [10, 30], { hold: true }),
  m('planche_lean', 'skill', 4, 'front_delts chest abs', 'wrist shoulder elbow', [10, 30], { hold: true }),
  m('tuck_planche', 'skill', 6, 'front_delts chest abs', 'wrist shoulder elbow', [5, 20], { hold: true }),
  m('advanced_tuck_planche', 'skill', 7, 'front_delts chest abs', 'wrist shoulder elbow', [5, 15], { hold: true }),
  m('straddle_planche', 'skill', 9, 'front_delts chest abs', 'wrist shoulder elbow', [3, 10], { hold: true }),
  m('full_planche', 'skill', 10, 'front_delts chest abs', 'wrist shoulder elbow', [2, 8], { hold: true }),
  m('tuck_front_lever', 'skill', 5, 'lats abs mid_back', 'shoulder elbow wrist', [8, 20], { needs: ['bar'], hold: true }),
  m('advanced_tuck_front_lever', 'skill', 6, 'lats abs mid_back', 'shoulder elbow wrist', [6, 15], { needs: ['bar'], hold: true }),
  m('one_leg_front_lever', 'skill', 7, 'lats abs mid_back', 'shoulder elbow wrist', [5, 12], { needs: ['bar'], hold: true, sides: true }),
  m('front_lever', 'skill', 9, 'lats abs mid_back', 'shoulder elbow wrist', [3, 10], { needs: ['bar'], hold: true }),
  m('german_hang', 'skill', 4, 'chest front_delts biceps', 'shoulder elbow wrist', [8, 20], { needs: ['bar'], hold: true }),
  m('tuck_back_lever', 'skill', 5, 'lats chest front_delts', 'shoulder elbow wrist', [6, 15], { needs: ['bar'], hold: true }),
  m('back_lever', 'skill', 8, 'lats chest front_delts', 'shoulder elbow wrist back', [3, 10], { needs: ['bar'], hold: true }),
  m('tuck_l_sit', 'skill', 3, 'abs hip_flexors triceps', 'wrist shoulder elbow', [10, 25], { needs: ['parallettes'], hold: true }),
  m('l_sit', 'skill', 5, 'abs hip_flexors triceps', 'wrist shoulder elbow', [8, 20], { needs: ['parallettes'], hold: true }),
  m('tuck_flag', 'skill', 7, 'obliques lats side_delts', 'shoulder elbow wrist', [4, 12], { needs: ['pole'], hold: true, sides: true }),
  m('human_flag', 'skill', 9, 'obliques lats side_delts', 'shoulder elbow wrist', [2, 8], { needs: ['pole'], hold: true, sides: true }),
  // ---- cardio, by the clock
  m('march', 'cardio', 1, 'quads hip_flexors', '', [30, 60], { timed: true, met: 3.8 }),
  m('step_touch', 'cardio', 1, 'abductors quads', '', [30, 60], { timed: true, met: 4.5 }),
  m('shadow_boxing', 'cardio', 2, 'front_delts obliques', 'shoulder elbow', [30, 60], { timed: true, met: 6, camera: 'straight_punch', demo: ['boxing_gloves', 0] }),
  m('step_back_burpee', 'cardio', 2, 'quads chest abs', 'wrist shoulder', [20, 45], { timed: true, met: 6 }),
  m('jumping_jack', 'cardio', 2, 'calves side_delts abductors', 'knee ankle shoulder', [20, 60], { timed: true, jump: true, met: 8 }),
  m('butt_kicks', 'cardio', 2, 'hamstrings calves', 'knee ankle', [20, 45], { timed: true, jump: true, met: 8 }),
  m('high_knees', 'cardio', 3, 'hip_flexors quads calves', 'knee ankle hip', [20, 45], { timed: true, jump: true, met: 8 }),
  m('mountain_climber', 'cardio', 3, 'abs hip_flexors front_delts', 'wrist shoulder', [20, 45], { timed: true, met: 8 }),
  m('plank_jack', 'cardio', 3, 'abs abductors front_delts', 'wrist shoulder ankle', [20, 40], { timed: true, jump: true, met: 8 }),
  m('skater_hop', 'cardio', 4, 'glutes abductors quads', 'knee ankle hip', [20, 45], { timed: true, jump: true, met: 8 }),
  m('burpee', 'cardio', 5, 'quads chest abs', 'wrist shoulder knee ankle', [20, 45], { timed: true, jump: true, met: 10 }),
  m('jump_rope', 'cardio', 3, 'calves forearms', 'knee ankle', [30, 90], { needs: ['rope'], timed: true, jump: true, met: 11, demo: ['skipping_rope', 0] }),
  m('walk', 'cardio', 1, 'calves glutes quads', '', [300, 3600], { needs: ['outdoors'], timed: true, met: 4.3 }),
  m('run', 'cardio', 3, 'quads hamstrings calves', 'knee ankle hip', [60, 3600], { needs: ['outdoors'], timed: true, jump: true, met: 9.8 }),
  // ---- warming up and loosening
  m('arm_circles', 'warm', 1, 'side_delts rear_delts', '', [20, 40], { timed: true }),
  m('cat_cow', 'warm', 1, 'abs lower_back', 'wrist', [30, 45], { timed: true }),
  m('wrist_rocks', 'warm', 1, 'forearms', 'wrist', [20, 40], { timed: true }),
  m('deep_squat_hold', 'warm', 1, 'adductors glutes', 'knee hip ankle', [20, 45], { hold: true }),
  m('inchworm', 'warm', 2, 'hamstrings abs front_delts', 'wrist shoulder', [30, 45], { timed: true, met: 4 }),
  m('lunge_reach', 'warm', 1, 'hip_flexors obliques', 'knee', [20, 40], { timed: true }),
]

const byId = new Map(MOVES.map((x) => [x.id, x]))
export const hasMove = (id: string): boolean => byId.has(id)
export function move(id: string): Move {
  const found = byId.get(id)
  if (!found) throw new Error(`no movement ${id}`)
  return found
}
