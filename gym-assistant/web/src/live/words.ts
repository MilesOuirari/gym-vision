/** The live voice's own words, in the app's four languages. What it says itself is English. */
import { useMemo } from 'react'
import type { Lang } from '../contracts/catalogue'
import { useI18n } from '../i18n'

const en = {
  title: 'Talk with your coach', open: 'Talk live', row: 'Out loud, live, in English',
  text: 'Ask out loud, get an answer out loud. It knows your plan and changes it when you say so.',
  f_once: 'Load it once', f_once_sub: '{size}. After that it works without the internet.',
  f_english: 'It speaks English', f_english_sub: 'It understands and speaks English only. The rest of the app stays in your language.',
  f_here: 'It stays on your phone', f_here_sub: 'What you say is not uploaded and not kept.',
  get: 'Download {size}', go_on: 'Go on loading', pause: 'Pause', loading: 'Loading the voice', checking: 'Checking the files', paused: 'Paused', of: '{have} of {size}',
  background: 'You can leave the app meanwhile.', metered: 'You’re on mobile data. Wi-Fi is better for {size}.',
  t_network: 'The connection was lost. What has been loaded is kept.', t_space: 'Not enough room. Free up {missing} first.', t_wrong: 'A file arrived damaged and was thrown away. Load it again.',
  made: 'LFM3-Audio-2B by Liquid AI', licence: 'Licence', notice: 'Loading the live voice',
  s_loading: 'The coach is waking up', s_listening: 'I’m listening', s_hearing: 'Go on', s_thinking: 'One moment', s_speaking: 'Coach', s_closed: 'Paused',
  b_done: 'Done', b_stop: 'Interrupt', b_again: 'Talk again', b_start: 'Start talking', b_end: 'End',
  try: 'Try:', you: 'You', coach: 'Coach', changed: 'Changed', undo: 'Undo', undone: 'Taken back.',
  wrong: 'It can be wrong. With pain, ask a doctor.',
  e_denied: 'Without the microphone I can’t hear you. Allow it in the phone’s settings under Apps.', e_model: 'The voice stopped. Close other apps and try again.', e_microphone: 'Another app is using the microphone.', e_files: 'The voice is not on this phone yet.',
  pace: 'First word after {s} s · {x}× real time',
  remove: 'Delete the live voice', remove_sub: 'Frees {size}. You can load it again.', ready_sub: 'On this phone, {size}',
  impossible: 'This phone’s processor can’t run it.',
}
type Key = keyof typeof en
const de: Record<Key, string> = {
  title: 'Sprich mit deinem Coach', open: 'Live sprechen', row: 'Laut, live, auf Englisch',
  text: 'Frag laut und bekomm eine gesprochene Antwort. Er kennt deinen Plan und ändert ihn, wenn du es sagst.',
  f_once: 'Einmal laden', f_once_sub: '{size}. Danach geht es ohne Internet.',
  f_english: 'Er spricht Englisch', f_english_sub: 'Er versteht und spricht nur Englisch. Der Rest der App bleibt in deiner Sprache.',
  f_here: 'Alles bleibt auf dem Telefon', f_here_sub: 'Was du sagst, wird nicht hochgeladen und nicht gespeichert.',
  get: '{size} laden', go_on: 'Weiterladen', pause: 'Pause', loading: 'Die Stimme wird geladen', checking: 'Die Dateien werden geprüft', paused: 'Pausiert', of: '{have} von {size}',
  background: 'Du kannst die App solange verlassen.', metered: 'Du nutzt mobile Daten. Für {size} ist WLAN besser.',
  t_network: 'Die Verbindung ist abgebrochen. Was schon geladen ist, bleibt.', t_space: 'Zu wenig Platz. Gib zuerst {missing} frei.', t_wrong: 'Eine Datei kam beschädigt an und wurde verworfen. Lade sie noch einmal.',
  made: 'LFM3-Audio-2B von Liquid AI', licence: 'Lizenz', notice: 'Live-Stimme wird geladen',
  s_loading: 'Der Coach wacht auf', s_listening: 'Ich höre zu', s_hearing: 'Sprich weiter', s_thinking: 'Einen Moment', s_speaking: 'Coach', s_closed: 'Pausiert',
  b_done: 'Fertig', b_stop: 'Unterbrechen', b_again: 'Weiter sprechen', b_start: 'Gespräch beginnen', b_end: 'Beenden',
  try: 'Zum Beispiel:', you: 'Du', coach: 'Coach', changed: 'Geändert', undo: 'Rückgängig', undone: 'Zurückgenommen.',
  wrong: 'Er kann sich irren. Frag bei Schmerzen einen Arzt.',
  e_denied: 'Ohne Mikrofon höre ich dich nicht. Erlaube es in den Einstellungen des Telefons unter Apps.', e_model: 'Die Stimme ist stehen geblieben. Schließ andere Apps und versuch es noch einmal.', e_microphone: 'Eine andere App benutzt gerade das Mikrofon.', e_files: 'Die Stimme ist noch nicht auf diesem Telefon.',
  pace: 'Erstes Wort nach {s} s · {x}× Echtzeit',
  remove: 'Live-Stimme löschen', remove_sub: 'Gibt {size} frei. Du kannst sie wieder laden.', ready_sub: 'Auf diesem Telefon, {size}',
  impossible: 'Der Prozessor dieses Telefons schafft das nicht.',
}
const fr: Record<Key, string> = {
  title: 'Parlez avec votre coach', open: 'Parler en direct', row: 'À voix haute, en direct, en anglais',
  text: 'Posez vos questions à voix haute, il répond à voix haute. Il connaît votre programme et le change quand vous le dites.',
  f_once: 'À télécharger une fois', f_once_sub: '{size}. Ensuite, plus besoin d’internet.',
  f_english: 'Il parle anglais', f_english_sub: 'Il ne comprend et ne parle que l’anglais. Le reste de l’app garde votre langue.',
  f_here: 'Tout reste sur le téléphone', f_here_sub: 'Ce que vous dites n’est ni envoyé ni conservé.',
  get: 'Télécharger {size}', go_on: 'Reprendre', pause: 'Pause', loading: 'Téléchargement de la voix', checking: 'Vérification des fichiers', paused: 'En pause', of: '{have} sur {size}',
  background: 'Vous pouvez quitter l’app en attendant.', metered: 'Vous utilisez les données mobiles. Pour {size}, le Wi-Fi est préférable.',
  t_network: 'La connexion a été coupée. Ce qui est déjà téléchargé est gardé.', t_space: 'Pas assez de place. Libérez d’abord {missing}.', t_wrong: 'Un fichier est arrivé abîmé et a été supprimé. Téléchargez-le à nouveau.',
  made: 'LFM3-Audio-2B de Liquid AI', licence: 'Licence', notice: 'Téléchargement de la voix',
  s_loading: 'Le coach se réveille', s_listening: 'Je vous écoute', s_hearing: 'Continuez', s_thinking: 'Un instant', s_speaking: 'Coach', s_closed: 'En pause',
  b_done: 'Terminé', b_stop: 'Interrompre', b_again: 'Reprendre', b_start: 'Commencer à parler', b_end: 'Terminer',
  try: 'Par exemple :', you: 'Vous', coach: 'Coach', changed: 'Modifié', undo: 'Annuler', undone: 'Annulé.',
  wrong: 'Il peut se tromper. Douleur ? Voyez un médecin.',
  e_denied: 'Sans micro, je ne vous entends pas. Autorisez-le dans les réglages du téléphone, sous Applications.', e_model: 'La voix s’est arrêtée. Fermez d’autres apps et réessayez.', e_microphone: 'Une autre app utilise le micro.', e_files: 'La voix n’est pas encore sur ce téléphone.',
  pace: 'Premier mot après {s} s · {x}× temps réel',
  remove: 'Supprimer la voix', remove_sub: 'Libère {size}. Vous pourrez la télécharger à nouveau.', ready_sub: 'Sur ce téléphone, {size}',
  impossible: 'Le processeur de ce téléphone ne le permet pas.',
}
const ar: Record<Key, string> = {
  title: 'تحدّث مع مدرّبك', open: 'محادثة مباشرة', row: 'بصوتك، مباشرة، بالإنجليزية',
  text: 'اسأل بصوتك واسمع الجواب. يعرف خطتك ويغيّرها حين تطلب ذلك.',
  f_once: 'تنزيل لمرة واحدة', f_once_sub: '{size}. بعدها يعمل دون إنترنت.',
  f_english: 'يتكلم الإنجليزية', f_english_sub: 'يفهم الإنجليزية ويتكلمها فقط. وتبقى بقية التطبيق بلغتك.',
  f_here: 'كل شيء يبقى في هاتفك', f_here_sub: 'ما تقوله لا يُرفع ولا يُحفظ.',
  get: 'تنزيل {size}', go_on: 'متابعة التنزيل', pause: 'إيقاف مؤقت', loading: 'يجري تنزيل الصوت', checking: 'يجري فحص الملفات', paused: 'متوقف مؤقتًا', of: '{have} من {size}',
  background: 'يمكنك مغادرة التطبيق في هذه الأثناء.', metered: 'أنت على بيانات الهاتف. الأفضل استخدام Wi-Fi لتنزيل {size}.',
  t_network: 'انقطع الاتصال. ما نُزّل محفوظ.', t_space: 'المساحة لا تكفي. أفرغ {missing} أولًا.', t_wrong: 'وصل ملف تالف فحُذف. نزّله مرة أخرى.',
  made: 'LFM3-Audio-2B من Liquid AI', licence: 'الترخيص', notice: 'تنزيل الصوت المباشر',
  s_loading: 'المدرّب يستيقظ', s_listening: 'أنا أسمعك', s_hearing: 'تابع', s_thinking: 'لحظة', s_speaking: 'المدرّب', s_closed: 'متوقف',
  b_done: 'انتهيت', b_stop: 'قاطِعه', b_again: 'تابع الحديث', b_start: 'ابدأ الحديث', b_end: 'إنهاء',
  try: 'مثلًا:', you: 'أنت', coach: 'المدرّب', changed: 'تم التغيير', undo: 'تراجع', undone: 'تم التراجع.',
  wrong: 'قد يخطئ. عند الألم اسأل طبيبًا.',
  e_denied: 'لا أسمعك دون الميكروفون. اسمح به في إعدادات الهاتف ضمن التطبيقات.', e_model: 'توقف الصوت. أغلق تطبيقات أخرى وحاول مجددًا.', e_microphone: 'تطبيق آخر يستخدم الميكروفون.', e_files: 'الصوت ليس في هذا الهاتف بعد.',
  pace: 'أول كلمة بعد {s} ث · {x}× من الزمن الفعلي',
  remove: 'حذف الصوت المباشر', remove_sub: 'يحرّر {size}. يمكنك تنزيله مجددًا.', ready_sub: 'في هذا الهاتف، {size}',
  impossible: 'معالج هذا الهاتف لا يستطيع تشغيله.',
}
export const LIVE_WORDS = { en, de, fr, ar }
export type L = (key: Key, vars?: Record<string, string | number>) => string

export const liveWords = (lang: Lang): L => (key, vars = {}) => LIVE_WORDS[lang][key].replace(/\{(\w+)\}/g, (m, name: string) => (name in vars ? String(vars[name]) : m))
export function useLiveWords(): L { const { lang } = useI18n(); return useMemo(() => liveWords(lang), [lang]) }

const LOCALE: Record<Lang, string> = { en: 'en', de: 'de', fr: 'fr', ar: 'ar-TN-u-nu-latn' }
/** "1.23 GB", "640 MB", as phones count. The unit stays Latin, kept together and left to right. */
export function bytes(n: number, lang: Lang): string {
  const big = n >= 1e9
  const num = new Intl.NumberFormat(LOCALE[lang], { maximumFractionDigits: big ? 2 : 0, minimumFractionDigits: big ? 2 : 0 }).format(n / (big ? 1e9 : 1e6))
  return `\u2066${num}\u00a0${lang === 'fr' ? (big ? 'Go' : 'Mo') : big ? 'GB' : 'MB'}\u2069`
}
export const decimal = (n: number, lang: Lang): string => new Intl.NumberFormat(LOCALE[lang], { maximumFractionDigits: 1, minimumFractionDigits: 1 }).format(n)
