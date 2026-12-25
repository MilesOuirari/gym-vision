/** The words of "Your body" and of the downloads page, in the app's four languages. */
import { useMemo } from 'react'
import type { Lang } from '../contracts/catalogue'
import { useI18n } from '../i18n'

const en = {
  title: 'Your body', row_sub: 'Weight, photos, before and after',
  weight: 'Weight', weigh: 'Weigh in', save: 'Save', since: '{n} {u} since {d}', first_weigh: 'Weigh in twice and the line begins.', smooth: 'The line smooths out water and meals.',
  photos: 'Photos', take: 'Take photos', pick: 'Use a photo or video', none: 'See what the scales don’t show.', none_sub: 'A photo and one slow turn, about every two weeks.',
  compare: 'Before and after', before: 'Before', after: 'After', front: 'Front', side: 'Side', back: 'Back', angle: 'Other', slide: 'Move the line',
  kg_less: 'About {a} to {b} {u} less', kg_more: 'About {a} to {b} {u} more', kg_none: 'No clear weight change yet', kg_none_sub: 'The pictures show it only from about {n} {u}.',
  cm_less: 'Waist about {n} cm slimmer', cm_more: 'Waist about {n} cm wider', cm_off: 'give or take {n} cm',
  by_photo: 'Estimated from the pictures', by_scale: 'The scales say {n} {u}', no_scale: 'The scales are more exact. Weigh in on photo days.',
  why_restless: 'The outline was too unclear to measure. A plain wall and tight clothes help.', why_mixed: 'One was a turn, the other single photos. Only the same kind can be measured against each other.', why_pictures: 'To measure a change both days need a turn, or a front and a side photo.',
  one_more: 'The next photos will show the difference.', private: 'The photos stay on this phone. They are not in your gallery and are never uploaded.', delete: 'Delete these photos', delete_all: 'Delete all photos', delete_sure: 'They cannot be brought back.', keep: 'Keep',
  not_you: 'If you have or had an eating disorder, leave the photos out. Comparing pictures can do harm.',
  how1: 'Lean the phone upright at hip height', how1s: 'Screen towards you, two to three metres away.', how2: 'Stand in front of a plain wall', how2s: 'Shorts and a tight top, no shoes, good light.', how3: 'The voice tells you when', how3s: 'First a photo, then turn slowly once around with your arms out.',
  height: 'Your height, {n} cm, sets the scale.', change: 'Change', start: 'Start', cam_front: 'Screen side', cam_back: 'Back camera', which: 'Camera',
  h_nobody: 'Step into the picture', h_closer: 'Come a little closer', h_back: 'Step back until head and feet show', h_centre: 'Move to the middle', h_face: 'Face the phone', h_still: 'Stand still', h_ok: 'Hold still', h_arms: 'Arms out to the sides, like wings', h_turn: 'Turn slowly once around', h_loading: 'One moment', h_reading: 'Looking at it', s_done: 'Done. Well done.', s_photo: 'Photo taken.',
  e_failed: 'The camera or the model stopped. Try again.', e_denied: 'Without the camera there are no photos. Allow it in the phone’s settings under Apps.', e_unreadable: 'This file can’t be read.', e_nobody: 'I can’t see a whole person in it.', again: 'Try again', back_out: 'Back',
  done: 'Saved', done_sub: 'Next photos in about two weeks, in the same place.', add_side: 'Add a side photo', see: 'Look at it',
  d_title: 'Downloads', d_sub: 'Bigger models for the phone', d_text: 'The app works without them. Each is loaded once and then runs on the phone, without the internet.',
  d_think: 'A coach that understands more', d_think_sub: 'Gemma 4 E2B. Understands free sentences in all four languages.', d_live: 'Talking live', d_live_sub: 'LFM3-Audio. Speaks and listens, in English only.',
  d_get: 'Download', d_on: 'On this phone', d_no: 'This phone can’t run it', d_about: 'More about it',
}
export type BodyKey = keyof typeof en
const de: Record<BodyKey, string> = {
  title: 'Dein Körper', row_sub: 'Gewicht, Fotos, vorher und nachher',
  weight: 'Gewicht', weigh: 'Wiegen', save: 'Speichern', since: '{n} {u} seit {d}', first_weigh: 'Wieg dich zweimal, dann beginnt die Linie.', smooth: 'Die Linie gleicht Wasser und Mahlzeiten aus.',
  photos: 'Fotos', take: 'Fotos machen', pick: 'Foto oder Video nehmen', none: 'Sieh, was die Waage nicht zeigt.', none_sub: 'Ein Foto und eine langsame Drehung, etwa alle zwei Wochen.',
  compare: 'Vorher und nachher', before: 'Vorher', after: 'Nachher', front: 'Vorne', side: 'Seite', back: 'Hinten', angle: 'Andere', slide: 'Linie verschieben',
  kg_less: 'Etwa {a} bis {b} {u} weniger', kg_more: 'Etwa {a} bis {b} {u} mehr', kg_none: 'Noch keine klare Gewichtsänderung', kg_none_sub: 'Auf den Bildern sieht man sie erst ab etwa {n} {u}.',
  cm_less: 'Taille etwa {n} cm schmaler', cm_more: 'Taille etwa {n} cm breiter', cm_off: 'plus oder minus {n} cm',
  by_photo: 'Aus den Bildern geschätzt', by_scale: 'Die Waage sagt {n} {u}', no_scale: 'Die Waage ist genauer. Wieg dich an Fototagen.',
  why_restless: 'Der Umriss war zu unklar zum Messen. Eine leere Wand und enge Kleidung helfen.', why_mixed: 'Einmal war es eine Drehung, einmal einzelne Fotos. Messen kann ich nur Gleiches gegen Gleiches.', why_pictures: 'Zum Messen braucht es an beiden Tagen eine Drehung, oder ein Foto von vorne und eins von der Seite.',
  one_more: 'Die nächsten Fotos zeigen den Unterschied.', private: 'Die Fotos bleiben auf diesem Telefon. Sie sind nicht in deiner Galerie und werden nie hochgeladen.', delete: 'Diese Fotos löschen', delete_all: 'Alle Fotos löschen', delete_sure: 'Sie lassen sich nicht zurückholen.', keep: 'Behalten',
  not_you: 'Wenn du eine Essstörung hast oder hattest, lass die Fotos weg. Bilder zu vergleichen kann schaden.',
  how1: 'Lehn das Telefon aufrecht auf Hüfthöhe an', how1s: 'Bildschirm zu dir, zwei bis drei Meter entfernt.', how2: 'Stell dich vor eine leere Wand', how2s: 'Kurze Hose und enges Oberteil, keine Schuhe, gutes Licht.', how3: 'Die Stimme sagt dir, wann', how3s: 'Erst ein Foto, dann mit ausgestreckten Armen langsam einmal im Kreis drehen.',
  height: 'Deine Größe, {n} cm, gibt den Maßstab.', change: 'Ändern', start: 'Los', cam_front: 'Bildschirmseite', cam_back: 'Hintere Kamera', which: 'Kamera',
  h_nobody: 'Geh ins Bild', h_closer: 'Komm etwas näher', h_back: 'Geh zurück, bis Kopf und Füße zu sehen sind', h_centre: 'Geh in die Mitte', h_face: 'Schau zum Telefon', h_still: 'Bleib ruhig stehen', h_ok: 'So bleiben', h_arms: 'Arme zur Seite, wie Flügel', h_turn: 'Dreh dich langsam einmal im Kreis', h_loading: 'Einen Moment', h_reading: 'Ich sehe es mir an', s_done: 'Fertig. Gut gemacht.', s_photo: 'Foto gemacht.',
  e_failed: 'Die Kamera oder das Modell ist stehen geblieben. Versuch es noch einmal.', e_denied: 'Ohne Kamera gibt es keine Fotos. Erlaube sie in den Einstellungen des Telefons unter Apps.', e_unreadable: 'Diese Datei lässt sich nicht lesen.', e_nobody: 'Ich sehe darin keinen ganzen Menschen.', again: 'Noch einmal', back_out: 'Zurück',
  done: 'Gespeichert', done_sub: 'Die nächsten Fotos in etwa zwei Wochen, am selben Platz.', add_side: 'Foto von der Seite dazu', see: 'Ansehen',
  d_title: 'Downloads', d_sub: 'Größere Modelle für das Telefon', d_text: 'Die App geht auch ohne. Jedes wird einmal geladen und läuft dann auf dem Telefon, ohne Internet.',
  d_think: 'Ein Coach, der mehr versteht', d_think_sub: 'Gemma 4 E2B. Versteht freie Sätze in allen vier Sprachen.', d_live: 'Live sprechen', d_live_sub: 'LFM3-Audio. Spricht und hört zu, nur auf Englisch.',
  d_get: 'Herunterladen', d_on: 'Auf diesem Telefon', d_no: 'Dieses Telefon schafft es nicht', d_about: 'Mehr dazu',
}
const fr: Record<BodyKey, string> = {
  title: 'Votre corps', row_sub: 'Poids, photos, avant et après',
  weight: 'Poids', weigh: 'Se peser', save: 'Enregistrer', since: '{n} {u} depuis le {d}', first_weigh: 'Pesez-vous deux fois et la courbe commence.', smooth: 'La courbe lisse l’eau et les repas.',
  photos: 'Photos', take: 'Prendre des photos', pick: 'Choisir une photo ou une vidéo', none: 'Voyez ce que la balance ne montre pas.', none_sub: 'Une photo et un tour lent, toutes les deux semaines environ.',
  compare: 'Avant et après', before: 'Avant', after: 'Après', front: 'Face', side: 'Profil', back: 'Dos', angle: 'Autre', slide: 'Déplacer la ligne',
  kg_less: 'Environ {a} à {b} {u} de moins', kg_more: 'Environ {a} à {b} {u} de plus', kg_none: 'Pas encore de changement net du poids', kg_none_sub: 'Les images ne le montrent qu’à partir de {n} {u} environ.',
  cm_less: 'Taille plus fine d’environ {n} cm', cm_more: 'Taille plus large d’environ {n} cm', cm_off: 'à {n} cm près',
  by_photo: 'Estimé d’après les images', by_scale: 'La balance dit {n} {u}', no_scale: 'La balance est plus précise. Pesez-vous les jours de photo.',
  why_restless: 'Le contour était trop flou pour mesurer. Un mur uni et des vêtements ajustés aident.', why_mixed: 'D’un côté un tour, de l’autre de simples photos. Seul le même type se compare.', why_pictures: 'Pour mesurer, il faut un tour chaque jour, ou une photo de face et une de profil.',
  one_more: 'Les prochaines photos montreront la différence.', private: 'Les photos restent sur ce téléphone. Elles ne sont pas dans votre galerie et ne sont jamais envoyées.', delete: 'Supprimer ces photos', delete_all: 'Supprimer toutes les photos', delete_sure: 'Elles ne pourront pas être récupérées.', keep: 'Garder',
  not_you: 'Si vous avez ou avez eu un trouble alimentaire, évitez les photos. Comparer des images peut faire du mal.',
  how1: 'Posez le téléphone debout, à hauteur de hanche', how1s: 'Écran vers vous, à deux ou trois mètres.', how2: 'Placez-vous devant un mur uni', how2s: 'Short et haut ajusté, sans chaussures, bonne lumière.', how3: 'La voix vous guide', how3s: 'D’abord une photo, puis un tour lent sur vous-même, bras écartés.',
  height: 'Votre taille, {n} cm, donne l’échelle.', change: 'Modifier', start: 'Commencer', cam_front: 'Côté écran', cam_back: 'Caméra arrière', which: 'Caméra',
  h_nobody: 'Entrez dans l’image', h_closer: 'Approchez-vous un peu', h_back: 'Reculez jusqu’à voir la tête et les pieds', h_centre: 'Placez-vous au milieu', h_face: 'Regardez le téléphone', h_still: 'Ne bougez plus', h_ok: 'Restez ainsi', h_arms: 'Bras écartés, comme des ailes', h_turn: 'Tournez lentement sur vous-même', h_loading: 'Un instant', h_reading: 'Je regarde', s_done: 'Terminé. Bravo.', s_photo: 'Photo prise.',
  e_failed: 'La caméra ou le modèle s’est arrêté. Réessayez.', e_denied: 'Sans caméra, pas de photos. Autorisez-la dans les réglages du téléphone, sous Applications.', e_unreadable: 'Ce fichier est illisible.', e_nobody: 'Je n’y vois pas une personne entière.', again: 'Réessayer', back_out: 'Retour',
  done: 'Enregistré', done_sub: 'Prochaines photos dans deux semaines environ, au même endroit.', add_side: 'Ajouter une photo de profil', see: 'Voir',
  d_title: 'Téléchargements', d_sub: 'De plus grands modèles pour le téléphone', d_text: 'L’application marche sans eux. Chacun se charge une fois, puis tourne sur le téléphone, sans internet.',
  d_think: 'Un coach qui comprend mieux', d_think_sub: 'Gemma 4 E2B. Comprend des phrases libres dans les quatre langues.', d_live: 'Parler en direct', d_live_sub: 'LFM3-Audio. Parle et écoute, en anglais seulement.',
  d_get: 'Télécharger', d_on: 'Sur ce téléphone', d_no: 'Ce téléphone ne peut pas le faire tourner', d_about: 'En savoir plus',
}
const ar: Record<BodyKey, string> = {
  title: 'جسمك', row_sub: 'الوزن والصور، قبل وبعد',
  weight: 'الوزن', weigh: 'سجّل وزنك', save: 'حفظ', since: '{n} {u} منذ {d}', first_weigh: 'زِن نفسك مرتين ليبدأ الخط.', smooth: 'الخط يخفف أثر الماء والوجبات.',
  photos: 'الصور', take: 'التقط صورًا', pick: 'اختر صورة أو فيديو', none: 'شاهد ما لا يظهره الميزان.', none_sub: 'صورة ودورة بطيئة، كل أسبوعين تقريبًا.',
  compare: 'قبل وبعد', before: 'قبل', after: 'بعد', front: 'أمام', side: 'جانب', back: 'خلف', angle: 'أخرى', slide: 'حرّك الخط',
  kg_less: 'أقل بنحو {a} إلى {b} {u}', kg_more: 'أكثر بنحو {a} إلى {b} {u}', kg_none: 'لا تغيّر واضح في الوزن بعد', kg_none_sub: 'لا تُظهره الصور إلا من نحو {n} {u}.',
  cm_less: 'الخصر أنحف بنحو {n} سم', cm_more: 'الخصر أعرض بنحو {n} سم', cm_off: 'بفارق {n} سم زيادة أو نقصانًا',
  by_photo: 'تقدير من الصور', by_scale: 'الميزان يقول {n} {u}', no_scale: 'الميزان أدق. زِن نفسك في أيام التصوير.',
  why_restless: 'كانت حدود الجسم غير واضحة للقياس. جدار خالٍ وملابس ضيقة يساعدان.', why_mixed: 'مرة دورة كاملة ومرة صور منفردة. لا يُقاس إلا النوع نفسه.', why_pictures: 'للقياس تلزم في اليومين دورة كاملة، أو صورة من الأمام وأخرى من الجانب.',
  one_more: 'الصور القادمة ستُظهر الفرق.', private: 'تبقى الصور على هذا الهاتف. ليست في معرض صورك ولا تُرفع أبدًا.', delete: 'احذف هذه الصور', delete_all: 'احذف كل الصور', delete_sure: 'لا يمكن استعادتها.', keep: 'احتفظ بها',
  not_you: 'إن كان لديك اضطراب أكل الآن أو سابقًا فاترك الصور. مقارنة الصور قد تضر.',
  how1: 'أسند الهاتف قائمًا على ارتفاع الورك', how1s: 'الشاشة نحوك، على بعد مترين إلى ثلاثة.', how2: 'قف أمام جدار خالٍ', how2s: 'سروال قصير وقميص ضيق، بلا حذاء، وضوء جيد.', how3: 'الصوت يخبرك متى', how3s: 'أولًا صورة، ثم دُر ببطء دورة واحدة وذراعاك ممدودتان.',
  height: 'طولك، {n} سم، هو المقياس.', change: 'تغيير', start: 'ابدأ', cam_front: 'جهة الشاشة', cam_back: 'الكاميرا الخلفية', which: 'الكاميرا',
  h_nobody: 'ادخل إلى الصورة', h_closer: 'اقترب قليلًا', h_back: 'ارجع حتى يظهر الرأس والقدمان', h_centre: 'تحرّك إلى الوسط', h_face: 'واجه الهاتف', h_still: 'قف ثابتًا', h_ok: 'ابقَ هكذا', h_arms: 'مُدّ ذراعيك جانبًا كالجناحين', h_turn: 'دُر ببطء دورة واحدة', h_loading: 'لحظة', h_reading: 'أنظر إليها', s_done: 'انتهينا. أحسنت.', s_photo: 'تم التقاط الصورة.',
  e_failed: 'توقفت الكاميرا أو النموذج. حاول مرة أخرى.', e_denied: 'لا صور بلا كاميرا. اسمح بها في إعدادات الهاتف ضمن التطبيقات.', e_unreadable: 'لا يمكن قراءة هذا الملف.', e_nobody: 'لا أرى فيها شخصًا كاملًا.', again: 'حاول مجددًا', back_out: 'رجوع',
  done: 'تم الحفظ', done_sub: 'الصور القادمة بعد نحو أسبوعين، في المكان نفسه.', add_side: 'أضف صورة جانبية', see: 'شاهدها',
  d_title: 'التنزيلات', d_sub: 'نماذج أكبر للهاتف', d_text: 'يعمل التطبيق من دونها. يُنزَّل كل منها مرة واحدة ثم يعمل على الهاتف بلا إنترنت.',
  d_think: 'مدرب يفهم أكثر', d_think_sub: 'Gemma 4 E2B. يفهم الجمل الحرة باللغات الأربع.', d_live: 'تحدث مباشرة', d_live_sub: 'LFM3-Audio. يتكلم ويستمع، بالإنجليزية فقط.',
  d_get: 'تنزيل', d_on: 'على هذا الهاتف', d_no: 'هذا الهاتف لا يستطيع تشغيله', d_about: 'المزيد عنه',
}
export const BODY_WORDS = { en, de, fr, ar }
export type B = (key: BodyKey, vars?: Record<string, string | number>) => string
export const bodyWords = (lang: Lang): B => (key, vars = {}) => BODY_WORDS[lang][key].replace(/(\{n\}) (?=cm|سم|\{u\})/g, '$1\u00a0').replace(/\{(\w+)\}/g, (m, name: string) => (name in vars ? String(vars[name]) : m))
export function useBodyWords(): B { const { lang } = useI18n(); return useMemo(() => bodyWords(lang), [lang]) }
