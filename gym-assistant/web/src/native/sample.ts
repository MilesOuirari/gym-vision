/**
 * Sample data for a normal browser, where the Android app (window.GymNative) is missing, so
 * every screen can be built and screenshotted. The set mirrors what the camera coach writes
 * (app/.../SetRecordJson.kt): a 10-rep squat whose depth fades late in the set.
 *
 * The coach writes its sentences in the phone's language; the sample does the same.
 * NEEDS NATIVE REVIEW: the German, French and Arabic sample sentences.
 */
import type { DeviceInfo, Grade, RepRecord, SetRecord } from '../contracts/bridge'
import type { Lang } from '../contracts/catalogue'
import { exerciseAnimation } from '../data/exercises'
import { fakeCameraFrames } from '../three/replay'
import { repProfile, samplePose } from '../three/rig'

export const SAMPLE_DEVICE: DeviceInfo = { model: 'Browser preview', chipset: 'none (no phone connected)', appVersion: 'web preview' }

export const SAMPLE_COACHED = [
  'SQUAT', 'PUSH_UP', 'BICEP_CURL', 'SHOULDER_PRESS', 'BOXING', 'PLANK', 'LUNGE', 'DEADLIFT',
  'LATERAL_RAISE', 'BENT_OVER_ROW', 'GLUTE_BRIDGE', 'SIT_UP', 'JUMPING_JACK',
] as const

interface Words {
  verdict: string
  depth: string; knees: string; torso: string; stand: string
  works: string[]; nextSteps: string[]; notes: string[]
  on: string; borderlineIn: string; fixIn: string
  shallow: string; chest: string
}

const WORDS: Record<Lang, Words> = {
  en: {
    verdict: 'A good set with a few things to tighten up.',
    depth: 'Depth', knees: 'Knee width', torso: 'Torso lean', stand: 'Standing up',
    works: ['Knee width: knees stay over the feet', 'Standing up: stands fully up between reps'],
    nextSteps: [
      'Sit deeper, until your thighs are parallel to the floor. Now 78°, 80°; aim for 90°.',
      'Keep your chest up and your back from tipping forward. Now 41°, 38°; aim for 35°.',
    ],
    notes: ['The way up took 24% longer by rep 10 than in rep 1: a sign of fatigue.'],
    on: 'on target', borderlineIn: 'borderline in reps 8, 10', fixIn: 'fix in reps 7, 9',
    shallow: 'Too shallow — thighs down to parallel', chest: 'Leaning too far forward — chest up',
  },
  de: {
    verdict: 'Ein guter Satz mit ein paar Dingen zum Nachschärfen.',
    depth: 'Tiefe', knees: 'Kniebreite', torso: 'Oberkörperneigung', stand: 'Aufrichten',
    works: ['Kniebreite: Die Knie bleiben über den Füßen', 'Aufrichten: zwischen den Wiederholungen ganz aufgerichtet'],
    nextSteps: [
      'Tiefer setzen, bis die Oberschenkel parallel zum Boden sind. Jetzt 78°, 80°; Ziel 90°.',
      'Brust hoch, den Rücken nicht nach vorn kippen lassen. Jetzt 41°, 38°; Ziel 35°.',
    ],
    notes: ['Das Hochkommen dauerte bei Wiederholung 10 24 % länger als bei Wiederholung 1: ein Zeichen von Ermüdung.'],
    on: 'im Ziel', borderlineIn: 'grenzwertig in Wdh. 8, 10', fixIn: 'korrigieren in Wdh. 7, 9',
    shallow: 'Zu flach – Oberschenkel bis parallel', chest: 'Zu weit vorgebeugt – Brust hoch',
  },
  fr: {
    verdict: 'Une bonne série, avec quelques points à resserrer.',
    depth: 'Profondeur', knees: 'Écart des genoux', torso: 'Inclinaison du buste', stand: 'Remontée',
    works: ['Écart des genoux : les genoux restent au-dessus des pieds', 'Remontée : debout complètement entre les répétitions'],
    nextSteps: [
      'Descendez plus bas, jusqu’aux cuisses parallèles au sol. Ici 78°, 80° ; visez 90°.',
      'Gardez la poitrine haute, sans basculer le dos vers l’avant. Ici 41°, 38° ; visez 35°.',
    ],
    notes: ['La remontée a pris 24 % de temps en plus à la répétition 10 qu’à la 1 : un signe de fatigue.'],
    on: 'dans la cible', borderlineIn: 'limite aux rép. 8, 10', fixIn: 'à corriger aux rép. 7, 9',
    shallow: 'Trop haut — cuisses jusqu’à l’horizontale', chest: 'Trop penché — poitrine haute',
  },
  ar: {
    verdict: 'مجموعة جيدة مع بعض النقاط للتحسين.',
    depth: 'العمق', knees: 'عرض الركبتين', torso: 'ميل الجذع', stand: 'الوقوف',
    works: ['عرض الركبتين: الركبتان فوق القدمين في كل التكرارات', 'الوقوف: وقوف كامل بين التكرارات'],
    nextSteps: [
      'انزل أعمق حتى يوازي فخذاك الأرض. الآن 78°، 80°؛ الهدف 90°.',
      'ارفع صدرك ولا تدع ظهرك يميل إلى الأمام. الآن 41°، 38°؛ الهدف 35°.',
    ],
    notes: ['استغرق الصعود في التكرار 10 وقتًا أطول بـ24% من التكرار 1: علامة تعب.'],
    on: 'ضمن الهدف', borderlineIn: 'على الحدّ في التكرارين 8 و10', fixIn: 'يحتاج تصحيحًا في التكرارين 7 و9',
    shallow: 'نزول غير كافٍ — حتى يوازي الفخذ الأرض', chest: 'ميل زائد إلى الأمام — ارفع صدرك',
  },
}

// Per rep: score, depth reached (share of the ideal), depth value, torso value.
const REPS: ReadonlyArray<{ score: number; reach: number; depth: number; torso: number }> = [
  { score: 88, reach: 1.0, depth: 92, torso: 31 },
  { score: 90, reach: 1.02, depth: 91, torso: 30 },
  { score: 94, reach: 1.04, depth: 95, torso: 29 },
  { score: 89, reach: 1.0, depth: 90, torso: 32 },
  { score: 87, reach: 1.0, depth: 91, torso: 33 },
  { score: 86, reach: 0.98, depth: 90, torso: 33 },
  { score: 72, reach: 0.78, depth: 78, torso: 34 },
  { score: 79, reach: 0.92, depth: 86, torso: 41 },
  { score: 74, reach: 0.8, depth: 80, torso: 33 },
  { score: 81, reach: 0.92, depth: 87, torso: 38 },
]

/** Going only `reach` of the way to the turning point, then back the way it came. */
function warp(t: number, peak: number, reach: number): number {
  const turn = 0.52
  const far = peak * Math.min(1, reach)
  return t < turn ? (t / turn) * far : far * (1 - (t - turn) / (1 - turn))
}

export function sampleSet(lang: Lang = 'en', finishedAt = Date.now() - 4 * 60_000): SetRecord {
  const w = WORDS[lang]
  const anim = exerciseAnimation('squat')!
  const peak = repProfile(anim).peakT
  const g = (depth: number, torso: number): { d: Grade; t: Grade } => ({
    d: depth >= 88 ? 'on_target' : depth >= 82 ? 'borderline' : 'fix',
    t: torso <= 35 ? 'on_target' : torso <= 42 ? 'borderline' : 'fix',
  })
  const reps: RepRecord[] = REPS.map((r, i) => {
    const grade = g(r.depth, r.torso)
    const faults: RepRecord['faults'] = []
    if (grade.d === 'fix') faults.push({ id: 'squat_shallow', message: w.shallow, joints: ['left_hip', 'right_hip', 'left_knee', 'right_knee'] })
    if (grade.t !== 'on_target') faults.push({ id: 'squat_chest_down', message: w.chest, joints: ['left_shoulder', 'right_shoulder', 'left_hip', 'right_hip'] })
    const durationMs = 2300 + i * 70
    const frames = fakeCameraFrames((t) => samplePose(anim, warp(t, peak, r.reach)), {
      frames: 44, durationMs, viewAngle: 70, noise: 0.004, drop: 0.04, seed: 11 + i,
    }).map((f) => ({ tMs: f.tMs, points: f.points.map((p) => p.map((v) => Math.round(v * 10000) / 10000)) }))
    return { number: i + 1, score: r.score, correct: faults.length === 0, durationMs, faults, frames }
  })
  const depthGrades = REPS.map((r) => g(r.depth, r.torso).d)
  // torso: only the two late reps the report talks about count as borderline
  const torsoGrades: Grade[] = REPS.map((r) => (r.torso > 35 ? 'borderline' : 'on_target'))
  return {
    exercise: 'SQUAT',
    exerciseTitle: 'Squat',
    finishedAt,
    score: Math.round(REPS.reduce((s, r) => s + r.score, 0) / REPS.length),
    goodReps: reps.filter((r) => r.correct).length,
    verdict: w.verdict,
    loweringSeconds: 2.3,
    liftingSeconds: 1.4,
    loweringWord: 'down',
    liftingWord: 'up',
    repWord: 'rep',
    works: w.works,
    nextSteps: w.nextSteps,
    notes: w.notes,
    checks: [
      { id: 'squat_depth', title: w.depth, aim: '90°', grade: 'fix', conclusion: w.fixIn, values: REPS.map((r) => `${r.depth}°`), grades: depthGrades, joints: ['left_hip', 'left_knee'] },
      { id: 'squat_torso', title: w.torso, aim: '35°', grade: 'borderline', conclusion: w.borderlineIn, values: REPS.map((r) => `${r.torso}°`), grades: torsoGrades, joints: ['left_shoulder', 'left_hip'] },
      { id: 'squat_knees', title: w.knees, aim: '90%', grade: 'on_target', conclusion: w.on, values: REPS.map((_, i) => `${94 + (i % 3)}%`), grades: REPS.map(() => 'on_target'), joints: ['left_knee', 'right_knee'] },
      { id: 'squat_stand', title: w.stand, aim: null, grade: 'on_target', conclusion: w.on, values: REPS.map(() => 'yes'), grades: REPS.map(() => 'on_target'), joints: ['left_hip', 'right_hip'] },
    ],
    reps,
    // Ten repetitions that get slower and slower: about two are left.
    spot: { lift: 'back_squat', load: 60, goal: 10, reserve: 2, scaled: true, limit: 0.3, own: false, failed: false, speeds: [0.74, 0.76, 0.75, 0.73, 0.7, 0.68, 0.61, 0.57, 0.5, 0.44], left: [1, 2, 4] },
  }
}
