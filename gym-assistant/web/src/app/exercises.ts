/**
 * The exercises the app really has: the 13 the Android camera coach can follow, plus the lat
 * pulldown, which has a 3D demonstration but no live coaching. Names are translated; the
 * how-to text is here in English and in exerciseWords/ in the other languages.
 *
 * NEEDS NATIVE REVIEW: German, French and Arabic exercise names.
 */
import type { MuscleId } from '../contracts/body'
import type { Exercise } from '../contracts/catalogue'
import type { ExerciseAnimation } from '../contracts/figure'
import { exerciseAnimation } from '../data/exercises'
import type { Lang } from '../contracts/catalogue'
import ar from './exerciseWords/ar.json'
import de from './exerciseWords/de.json'
import fr from './exerciseWords/fr.json'

export interface AppExercise extends Exercise {
  /** Id of the 3D animation in data/exercises, when there is one. */
  animationId?: string
  /** Where to stand the phone, from the camera coach (ExerciseType.cameraHint). */
  cameraHint: string
  /** Held for time (plank) rather than counted. */
  hold?: boolean
  /** How hard each muscle works, 0..1, for the heat on the figure. */
  heat: Partial<Record<MuscleId, number>>
}

const ex = (e: Omit<AppExercise, 'heat'> & { heat?: AppExercise['heat'] }): AppExercise => {
  const anim = e.animationId ? exerciseAnimation(e.animationId) : undefined
  const heat: AppExercise['heat'] = { ...(anim?.muscles ?? {}) }
  if (!anim) {
    for (const m of e.secondaryMuscles) heat[m] = 0.5
    for (const m of e.primaryMuscles) heat[m] = 1
  }
  return { ...e, heat: e.heat ?? heat }
}

export const EXERCISES: readonly AppExercise[] = [
  ex({
    id: 'squat', liveCoaching: 'SQUAT', animationId: 'squat', equipmentIds: [],
    name: { en: 'Squat', de: 'Kniebeuge', fr: 'Squat', ar: 'القرفصاء (سكوات)' },
    primaryMuscles: ['quads', 'glutes'], secondaryMuscles: ['hamstrings', 'adductors', 'lower_back', 'abs'],
    steps: [
      'Stand with your feet a little wider than your hips, toes turned out slightly.',
      'Breathe in, brace your middle, and send your hips back and down.',
      'Sit down until your thighs are parallel to the floor, knees over your toes.',
      'Drive through your whole foot to stand all the way up.',
    ],
    cues: ['Knees follow your toes', 'Chest up, eyes forward', 'Heels stay down'],
    mistakes: ['Knees caving in on the way up', 'Stopping short of parallel', 'Tipping forward so the chest drops'],
    cameraHint: 'Whole body in frame, side-on or facing the camera',
  }),
  ex({
    id: 'push_up', liveCoaching: 'PUSH_UP', animationId: 'push_up', equipmentIds: ['push_up_handles', 'exercise_mat'],
    name: { en: 'Push-up', de: 'Liegestütz', fr: 'Pompe', ar: 'تمرين الضغط' },
    primaryMuscles: ['chest', 'triceps'], secondaryMuscles: ['front_delts', 'abs'],
    steps: [
      'Hands under your shoulders, a little wider than shoulder width.',
      'Step back into one straight line from head to heels.',
      'Lower your chest to just above the floor, elbows about 45° from your body.',
      'Press the floor away until your arms are straight.',
    ],
    cues: ['One line, head to heels', 'Elbows back, not out', 'Chest all the way down'],
    mistakes: ['Hips sagging toward the floor', 'Half reps that stop high', 'Elbows flared straight out'],
    cameraHint: 'Whole body in frame, side-on to the camera',
  }),
  ex({
    id: 'bicep_curl', liveCoaching: 'BICEP_CURL', animationId: 'bicep_curl', equipmentIds: ['dumbbell', 'ez_curl_bar'],
    name: { en: 'Biceps curl', de: 'Bizepscurl', fr: 'Curl biceps', ar: 'ثني الذراعين (بايسبس)' },
    primaryMuscles: ['biceps'], secondaryMuscles: ['forearms', 'front_delts'],
    steps: [
      'Stand tall, a dumbbell in each hand, palms facing forward.',
      'Pin your elbows to your sides.',
      'Curl the weights up until your forearms are vertical.',
      'Lower slowly until your arms are straight again.',
    ],
    cues: ['Elbows stay by your ribs', 'Slow on the way down', 'No swing from the hips'],
    mistakes: ['Swinging the body to lift the weight', 'Elbows drifting forward', 'Not straightening at the bottom'],
    cameraHint: 'Upper body in frame, side-on or facing the camera',
  }),
  ex({
    id: 'shoulder_press', liveCoaching: 'SHOULDER_PRESS', animationId: 'shoulder_press', equipmentIds: ['dumbbell', 'utility_bench'],
    name: { en: 'Shoulder press', de: 'Schulterdrücken', fr: 'Développé épaules', ar: 'ضغط الكتفين' },
    primaryMuscles: ['front_delts', 'side_delts'], secondaryMuscles: ['triceps', 'upper_traps'],
    steps: [
      'Hold the dumbbells at shoulder height, palms forward, elbows under the wrists.',
      'Brace your middle and squeeze your glutes.',
      'Press straight up until your arms are locked overhead.',
      'Lower under control back to your shoulders.',
    ],
    cues: ['Ribs down', 'Press up, not forward', 'Lock out at the top'],
    mistakes: ['Arching the lower back', 'Stopping before the arms are straight', 'Dropping the elbows behind the body'],
    cameraHint: 'Upper body and raised arms in frame, facing the camera',
  }),
  ex({
    id: 'boxing', liveCoaching: 'BOXING', animationId: 'straight_punch', equipmentIds: ['heavy_punching_bag'],
    name: { en: 'Boxing: straight punches', de: 'Boxen: gerade Schläge', fr: 'Boxe : coups droits', ar: 'ملاكمة: لكمات مستقيمة' },
    primaryMuscles: ['front_delts', 'triceps'], secondaryMuscles: ['chest', 'obliques', 'abs'],
    steps: [
      'Stand side-on, lead foot forward, hands up by your chin.',
      'Turn your back hip and shoulder as the rear hand fires straight out.',
      'Reach full extension with the fist turned palm-down.',
      'Bring the hand straight back to the guard.',
    ],
    cues: ['Snap out, snap back', 'Other hand stays at the chin', 'Turn the back foot'],
    mistakes: ['Dropping the guard hand', 'Leaning over the front foot', 'Arm not reaching full length'],
    cameraHint: 'Straight punches. Upper body in frame, side-on, punching across the picture',
  }),
  ex({
    id: 'plank', liveCoaching: 'PLANK', animationId: 'plank', hold: true, equipmentIds: ['exercise_mat'],
    name: { en: 'Plank', de: 'Unterarmstütz', fr: 'Gainage (planche)', ar: 'البلانك' },
    primaryMuscles: ['abs', 'obliques'], secondaryMuscles: ['front_delts', 'glutes', 'lower_back'],
    steps: [
      'Forearms on the floor, elbows under your shoulders.',
      'Step your feet back and lift into one straight line.',
      'Squeeze your glutes and pull your belly button in.',
      'Hold, breathing steadily.',
    ],
    cues: ['Straight line, ears to ankles', 'Squeeze the glutes', 'Breathe'],
    mistakes: ['Hips sagging', 'Hips piked high', 'Holding the breath'],
    cameraHint: 'Whole body in frame, side-on to the camera',
  }),
  ex({
    id: 'lunge', liveCoaching: 'LUNGE', animationId: 'lunge', equipmentIds: ['dumbbell'],
    name: { en: 'Lunge', de: 'Ausfallschritt', fr: 'Fente', ar: 'الطعن (لانج)' },
    primaryMuscles: ['quads', 'glutes'], secondaryMuscles: ['hamstrings', 'adductors', 'calves'],
    steps: [
      'Stand tall with your feet hip-width apart.',
      'Take a long step forward.',
      'Lower until the front thigh is parallel and the back knee nearly touches the floor.',
      'Push through the front heel to stand back up.',
    ],
    cues: ['Torso tall', 'Front knee over the ankle', 'Stand all the way up'],
    mistakes: ['Front knee caving inward', 'Too short a step, heel lifts', 'Leaning far forward'],
    cameraHint: 'Lunge or split squat. Whole body in frame, side-on to the camera',
  }),
  ex({
    id: 'deadlift', liveCoaching: 'DEADLIFT', animationId: 'deadlift', equipmentIds: ['olympic_barbell', 'trap_bar'],
    name: { en: 'Deadlift', de: 'Kreuzheben', fr: 'Soulevé de terre', ar: 'الرفعة الميتة' },
    primaryMuscles: ['glutes', 'hamstrings', 'lower_back'], secondaryMuscles: ['quads', 'upper_traps', 'lats', 'forearms'],
    steps: [
      'Feet under the bar, hip-width apart; the bar over the middle of your feet.',
      'Hinge down and grip the bar just outside your legs.',
      'Chest up, back flat, pull the slack out of the bar.',
      'Push the floor away and stand up tall, then lower the same way.',
    ],
    cues: ['Bar stays close to the legs', 'Flat back', 'Hips and shoulders rise together'],
    mistakes: ['Rounding the lower back', 'Bar drifting away from the body', 'Leaning back at the top'],
    cameraHint: 'Deadlift or hip hinge. Whole body in frame, side-on to the camera',
  }),
  ex({
    id: 'lateral_raise', liveCoaching: 'LATERAL_RAISE', animationId: 'lateral_raise', equipmentIds: ['dumbbell'],
    name: { en: 'Lateral raise', de: 'Seitheben', fr: 'Élévations latérales', ar: 'الرفع الجانبي' },
    primaryMuscles: ['side_delts'], secondaryMuscles: ['front_delts', 'upper_traps'],
    steps: [
      'Stand tall, dumbbells at your sides, elbows slightly bent.',
      'Raise your arms out to the sides.',
      'Stop when your hands reach shoulder height.',
      'Lower slowly.',
    ],
    cues: ['Lead with the elbows', 'Stop at shoulder height', 'Shoulders down, away from the ears'],
    mistakes: ['Shrugging the weight up', 'Swinging from the hips', 'Raising far above the shoulders'],
    cameraHint: 'Upper body and both arms in frame, facing the camera',
  }),
  ex({
    id: 'bent_over_row', liveCoaching: 'BENT_OVER_ROW', animationId: 'bent_over_row', equipmentIds: ['olympic_barbell', 'dumbbell'],
    name: { en: 'Bent-over row', de: 'Vorgebeugtes Rudern', fr: 'Rowing buste penché', ar: 'التجديف المنحني' },
    primaryMuscles: ['lats', 'mid_back'], secondaryMuscles: ['rear_delts', 'biceps', 'lower_back'],
    steps: [
      'Hold the bar at hip height, hands just outside your legs.',
      'Hinge forward until your torso is about 45° to the floor, knees soft.',
      'Pull the bar to your lower ribs, squeezing your shoulder blades.',
      'Lower it until your arms are straight.',
    ],
    cues: ['Flat back', 'Elbows drive back', 'Torso stays still'],
    mistakes: ['Standing up as you pull', 'Rounding the back', 'Jerking the weight up'],
    cameraHint: 'Whole body in frame, side-on to the camera',
  }),
  ex({
    id: 'glute_bridge', liveCoaching: 'GLUTE_BRIDGE', animationId: 'glute_bridge', equipmentIds: ['exercise_mat', 'hip_thrust_bench'],
    name: { en: 'Glute bridge', de: 'Beckenheben', fr: 'Pont fessier', ar: 'جسر الأرداف' },
    primaryMuscles: ['glutes'], secondaryMuscles: ['hamstrings', 'lower_back', 'abs'],
    steps: [
      'Lie on your back, knees bent, feet flat and hip-width apart.',
      'Press through your heels and lift your hips.',
      'Stop when shoulders, hips and knees form one line; squeeze.',
      'Lower slowly.',
    ],
    cues: ['Push through the heels', 'Squeeze at the top', 'Ribs down'],
    mistakes: ['Arching the lower back at the top', 'Lifting only halfway', 'Knees falling outward'],
    cameraHint: 'Bridge or hip thrust. Lying side-on to the camera, whole body in frame',
  }),
  ex({
    id: 'sit_up', liveCoaching: 'SIT_UP', equipmentIds: ['ab_mat', 'exercise_mat'],
    name: { en: 'Sit-up', de: 'Sit-up', fr: 'Redressement assis', ar: 'الجلوس من الاستلقاء' },
    primaryMuscles: ['abs'], secondaryMuscles: ['hip_flexors', 'obliques'],
    steps: [
      'Lie on your back, knees bent, feet flat.',
      'Cross your arms over your chest.',
      'Curl up, one vertebra at a time, until your chest is near your thighs.',
      'Roll back down with control.',
    ],
    cues: ['Curl, do not yank', 'Breathe out on the way up', 'Feet stay down'],
    mistakes: ['Pulling on the neck', 'Dropping back down fast', 'Feet lifting off the floor'],
    cameraHint: 'Sit-up or crunch. Lying side-on to the camera, whole body in frame',
  }),
  ex({
    id: 'jumping_jack', liveCoaching: 'JUMPING_JACK', equipmentIds: [],
    name: { en: 'Jumping jack', de: 'Hampelmann', fr: 'Jumping jack', ar: 'القفز مع فتح الذراعين' },
    primaryMuscles: ['calves', 'side_delts'], secondaryMuscles: ['quads', 'glutes', 'abductors'],
    steps: [
      'Stand with your feet together and arms by your sides.',
      'Jump your feet out wide as your arms sweep overhead.',
      'Jump back to the start.',
      'Keep a steady rhythm.',
    ],
    cues: ['Land softly', 'Arms all the way up', 'Steady rhythm'],
    mistakes: ['Arms stopping at shoulder height', 'Landing flat-footed and heavy', 'Feet barely opening'],
    cameraHint: 'Whole body in frame with room for your arms overhead, facing the camera',
  }),
  ex({
    id: 'lat_pulldown', animationId: 'lat_pulldown', equipmentIds: ['lat_pulldown'],
    name: { en: 'Lat pulldown', de: 'Latziehen', fr: 'Tirage vertical', ar: 'السحب العالي' },
    primaryMuscles: ['lats'], secondaryMuscles: ['biceps', 'mid_back', 'rear_delts'],
    steps: [
      'Set the thigh pad so your knees lock under it.',
      'Grip the bar a hand wider than your shoulders.',
      'Lean back a little and pull to your collarbone.',
      'Let the bar rise until your arms are nearly straight.',
    ],
    cues: ['Shoulder blades down first', 'Elbows to the ribs', 'Keep the torso angle'],
    mistakes: ['Rocking back to heave the weight', 'Pulling behind the neck', 'Shrugging toward the ears'],
    cameraHint: 'Seated, side-on or from behind at an angle',
  }),
]

interface Text { steps: readonly string[]; cues: readonly string[]; mistakes: readonly string[]; camera: string }
const WORDS: Partial<Record<Lang, Readonly<Record<string, Text>>>> = { ar, de, fr }
/** What the page says about an exercise, in the language of the app. */
export const exerciseText = (x: AppExercise, lang: Lang): Text => WORDS[lang]?.[x.id] ?? { steps: x.steps, cues: x.cues, mistakes: x.mistakes, camera: x.cameraHint }

const BY_ID = new Map(EXERCISES.map((e) => [e.id, e]))
const BY_NATIVE = new Map(EXERCISES.filter((e) => e.liveCoaching).map((e) => [e.liveCoaching as string, e]))

export const exerciseById = (id: string): AppExercise | undefined => BY_ID.get(id)
export const exerciseByNative = (name: string): AppExercise | undefined => BY_NATIVE.get(name)
export const animationOf = (e: AppExercise | undefined): ExerciseAnimation | undefined =>
  e?.animationId ? exerciseAnimation(e.animationId) : undefined

/** Main movers, then assisting muscles, then stabilisers, for the legend and the heat sweep. */
export function heatTiers(heat: Partial<Record<MuscleId, number>>): { main: MuscleId[]; assist: MuscleId[]; light: MuscleId[] } {
  const sorted = (Object.entries(heat) as [MuscleId, number][]).filter(([, v]) => v > 0).sort((a, b) => b[1] - a[1])
  return {
    main: sorted.filter(([, v]) => v >= 0.85).map(([m]) => m),
    assist: sorted.filter(([, v]) => v >= 0.5 && v < 0.85).map(([m]) => m),
    light: sorted.filter(([, v]) => v < 0.5).map(([m]) => m),
  }
}
