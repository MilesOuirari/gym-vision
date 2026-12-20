/* NEEDS NATIVE REVIEW: German, French and Arabic muscle names were translated without a native speaker's check. */
import type { MuscleId } from '../contracts/body'
import type { Lang } from '../contracts/catalogue'

type Names = Record<MuscleId, string>

const en: Names = {
  neck: 'Neck', upper_traps: 'Upper traps', front_delts: 'Front shoulders', side_delts: 'Side shoulders',
  rear_delts: 'Rear shoulders', chest: 'Chest', biceps: 'Biceps', triceps: 'Triceps', forearms: 'Forearms',
  lats: 'Lats', mid_back: 'Upper back', lower_back: 'Lower back', abs: 'Abs', obliques: 'Obliques',
  hip_flexors: 'Hip flexors', glutes: 'Glutes', abductors: 'Outer hips', adductors: 'Inner thighs',
  quads: 'Quads', hamstrings: 'Hamstrings', calves: 'Calves', shins: 'Shins',
}
const de: Names = {
  neck: 'Nacken', upper_traps: 'Oberer Trapez', front_delts: 'Vordere Schulter', side_delts: 'Seitliche Schulter',
  rear_delts: 'Hintere Schulter', chest: 'Brust', biceps: 'Bizeps', triceps: 'Trizeps', forearms: 'Unterarme',
  lats: 'Latissimus', mid_back: 'Oberer Rücken', lower_back: 'Unterer Rücken', abs: 'Bauch', obliques: 'Seitliche Bauchmuskeln',
  hip_flexors: 'Hüftbeuger', glutes: 'Gesäß', abductors: 'Hüftabduktoren', adductors: 'Adduktoren',
  quads: 'Oberschenkel vorn', hamstrings: 'Oberschenkel hinten', calves: 'Waden', shins: 'Schienbeinmuskeln',
}
const fr: Names = {
  neck: 'Cou', upper_traps: 'Trapèzes', front_delts: 'Épaules avant', side_delts: 'Épaules côté',
  rear_delts: 'Épaules arrière', chest: 'Pectoraux', biceps: 'Biceps', triceps: 'Triceps', forearms: 'Avant-bras',
  lats: 'Grand dorsal', mid_back: 'Haut du dos', lower_back: 'Bas du dos', abs: 'Abdominaux', obliques: 'Obliques',
  hip_flexors: 'Fléchisseurs de hanche', glutes: 'Fessiers', abductors: 'Abducteurs', adductors: 'Adducteurs',
  quads: 'Quadriceps', hamstrings: 'Ischio-jambiers', calves: 'Mollets', shins: 'Tibias',
}
const ar: Names = {
  neck: 'الرقبة', upper_traps: 'شبه المنحرفة العلوية', front_delts: 'الكتف الأمامي', side_delts: 'الكتف الجانبي',
  rear_delts: 'الكتف الخلفي', chest: 'الصدر', biceps: 'البايسبس', triceps: 'الترايسبس', forearms: 'الساعدان',
  lats: 'الظهرية العريضة', mid_back: 'أعلى الظهر', lower_back: 'أسفل الظهر', abs: 'البطن', obliques: 'الخواصر',
  hip_flexors: 'مثنيات الورك', glutes: 'الأرداف', abductors: 'جانب الورك', adductors: 'باطن الفخذ',
  quads: 'الفخذ الأمامية', hamstrings: 'الفخذ الخلفية', calves: 'السمانة', shins: 'الساق الأمامية',
}

const ALL: Record<Lang, Names> = { en, de, fr, ar }

export function muscleName(id: MuscleId, lang: Lang): string {
  return ALL[lang][id] ?? en[id]
}

/** "Quads, glutes" — a short list joined the way the language joins lists. */
export function muscleList(ids: readonly MuscleId[], lang: Lang): string {
  const names = ids.map((id, i) => {
    const n = muscleName(id, lang)
    // after the first word, Latin languages lower-case the name: "Quads, glutes"
    return i === 0 || lang === 'ar' || lang === 'de' ? n : n.charAt(0).toLowerCase() + n.slice(1)
  })
  return names.join(lang === 'ar' ? '، ' : ', ')
}
