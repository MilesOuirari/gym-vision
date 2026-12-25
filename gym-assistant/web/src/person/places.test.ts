import { expect, it, vi } from 'vitest'
vi.hoisted(() => { vi.stubGlobal('localStorage', { getItem: () => null, setItem: () => {}, removeItem: () => {} }) })
import { check } from '../know/check'
import { guess } from '../know/guess'
import { bodyWords, BODY_WORDS } from '../body/words'

const to = (t: string): unknown => { const q = check(guess(t), t); return 'do' in q ? q.do.join() : q.ask }
it.each([
  ['open meal_photo', ['take a photo of my meal', 'photo my meal', 'open the food camera', 'open the nutrition camera', 'where is the nutrition camera', 'Where is the nutrition camera?', 'scan my food', 'scan my plate', 'food camera', 'Mahlzeit fotografieren', 'Foto von meinem Essen', 'öffne die Essenskamera', 'wo ist die Kalorienkamera', 'fotografiere mein Essen', 'photographier mon repas', 'prends une photo de mon assiette', 'صور وجبتي', 'صورة الطعام', 'اين كاميرا الطعام']],
  ['open body', ['weight tracker', 'where is the weight tracker', 'take photos of me', 'progress photos', 'show my before and after photos', 'track my weight', 'Gewichtskurve', 'Fotos von mir', 'zeig mir vorher nachher', 'Körperfotos machen', 'suivi du poids', 'photos de moi', 'avant après', 'متابعة الوزن', 'صور جسمي', 'قبل وبعد']],
  ['open camera', ['where is the machine recognition button', 'machine recognition', 'scan this machine', 'what machine is this', 'Geräteerkennung', 'Gerät erkennen', 'welches Gerät ist das', 'reconnaître une machine', 'التعرف على الاجهزة', 'ما هذا الجهاز']],
  ['open profile', ['I need a button to change my profile', 'change my profile', 'edit profile', 'Profil ändern', 'modifier mon profil', 'عدل ملفي']],
  ['open downloads', ['where do I download the model', 'downloads', 'download gemma', 'Wo sind die Downloads?', 'lade Gemma', 'das Modell herunterladen', 'télécharger le modèle', 'التنزيلات', 'حمل النموذج']],
])('%s', (page, said) => { for (const t of said) expect([t, to(t)]).toEqual([t, page]) })
it('leaves other sentences alone', () => {
  for (const t of ['open the camera', 'I ate a plate of rice', 'how many calories are on my plate', 'I lost weight', 'I weigh 82 kilos', 'what should I eat before and after training', 'Was esse ich vor und nach dem Training?', 'how much weight should I lift', 'how much protein do I need', 'je veux perdre du poids', 'اريد تنزيل الوزن', 'load more weight', 'find a machine for my chest', 'which machine is good for the back', 'Welches Gerät ist gut für den Rücken?', 'my body hurts', 'show me my food', 'Was habe ich heute gegessen?', 'que manger avant et après la séance', 'ماذا اكل قبل وبعد التمرين'])
    expect([t, String(to(t)).match(/meal_photo|open body|downloads/)]).toEqual([t, null])
})
it('has every word in four languages, with the same blanks', () => {
  const blanks = (s: string): string[] => (s.match(/\{\w+\}/g) ?? []).sort()
  for (const lang of ['de', 'fr', 'ar'] as const) for (const [k, v] of Object.entries(BODY_WORDS.en)) expect([k, blanks(BODY_WORDS[lang][k as 'title'])]).toEqual([k, blanks(v)])
  expect(bodyWords('de')('kg_less', { a: 2, b: 7, u: 'kg' })).toBe('Etwa 2 bis 7 kg weniger')
})
