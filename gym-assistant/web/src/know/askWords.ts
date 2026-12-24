/** The words of "Ask your coach". What it shares with the live voice's offer comes from there. */
import { useMemo } from 'react'
import type { Lang } from '../contracts/catalogue'
import { useI18n } from '../i18n'
import { LIVE_WORDS } from '../live/words'

const en = {
  ...LIVE_WORDS.en,
  title: 'Ask your coach', row: 'Exercises, your plan, food, vitamins', row_get: 'Load it once, then it works offline',
  text: 'Ask the way you talk. It looks the answer up in the app, shows you the movement, and changes your plan when you say so.',
  f_english: 'It speaks your language', f_english_sub: 'English, German, French and Arabic.',
  loading: 'Loading the model', notice: 'Loading Gemma for your coach', made: 'Gemma 4 E2B by Google', b_start: 'Ask something',
  remove: 'Delete the model', impossible: 'This phone does not have enough memory for it, or its processor can’t run it.',
  s_loading: 'Opening the model', s_learning: 'Reading up on the app, only this once: {n} %', s_ready: 'Ask me something', s_failed: 'The model did not start. Close other apps and try again.', again: 'Try again',
  placeholder: 'Ask your coach', about: 'About the model', aloud: 'Read answers aloud', quiet: 'Don’t read aloud', go_there: 'Open', open_it: 'All steps', wrong: 'Gemma can misunderstand. With pain, ask a doctor.',
  c_how: 'How do I do it?', c_easier: 'Easier', c_harder: 'Harder', c_instead: 'Something else', c_muscles: 'Which muscles?', c_why: 'Why?', c_food: 'My food today', c_vitamins: 'My vitamins', c_week: 'My week',
  no_mic: 'This phone has no offline speech recognition for this language. You can type.',
  q1: 'My knee hurts. What can I do for my legs?', q2: 'What should I eat today?', q3: 'Do I need creatine?', q4: 'How much protein do I need?', q5: 'I can’t do a pull-up yet', q6: 'I only have 20 minutes today',
}
export type AskKey = keyof typeof en
const de: Record<AskKey, string> = {
  ...LIVE_WORDS.de,
  title: 'Frag deinen Coach', row: 'Übungen, dein Plan, Essen, Vitamine', row_get: 'Einmal laden, dann geht es ohne Internet',
  text: 'Frag, wie du sprichst. Er schlägt die Antwort in der App nach, zeigt dir die Bewegung und ändert deinen Plan, wenn du es sagst.',
  f_english: 'Er spricht deine Sprache', f_english_sub: 'Deutsch, Englisch, Französisch und Arabisch.',
  loading: 'Das Modell wird geladen', notice: 'Gemma für deinen Coach wird geladen', made: 'Gemma 4 E2B von Google', b_start: 'Etwas fragen',
  remove: 'Modell löschen', impossible: 'Dieses Telefon hat dafür zu wenig Speicher, oder sein Prozessor schafft es nicht.',
  s_loading: 'Das Modell wird geöffnet', s_learning: 'Liest sich in die App ein, nur dieses eine Mal: {n} %', s_ready: 'Frag mich etwas', s_failed: 'Das Modell ist nicht gestartet. Schließ andere Apps und versuch es noch einmal.', again: 'Noch einmal',
  placeholder: 'Frag deinen Coach', about: 'Über das Modell', aloud: 'Antworten vorlesen', quiet: 'Nicht vorlesen', go_there: 'Öffnen', open_it: 'Alle Schritte', wrong: 'Gemma kann sich irren. Mit Schmerzen zum Arzt.',
  c_how: 'Wie geht das?', c_easier: 'Leichter', c_harder: 'Schwerer', c_instead: 'Etwas anderes', c_muscles: 'Welche Muskeln?', c_why: 'Warum?', c_food: 'Mein Essen heute', c_vitamins: 'Meine Vitamine', c_week: 'Meine Woche',
  no_mic: 'Dieses Telefon versteht diese Sprache nicht ohne Internet. Du kannst tippen.',
  q1: 'Mein Knie tut weh. Was geht für die Beine?', q2: 'Was soll ich heute essen?', q3: 'Brauche ich Kreatin?', q4: 'Wie viel Eiweiß brauche ich?', q5: 'Ich schaffe noch keinen Klimmzug', q6: 'Ich habe heute nur 20 Minuten',
}
const fr: Record<AskKey, string> = {
  ...LIVE_WORDS.fr,
  title: 'Demandez à votre coach', row: 'Exercices, programme, repas, vitamines', row_get: 'À télécharger une fois, puis sans internet',
  text: 'Demandez comme vous parlez. Il cherche la réponse dans l’app, vous montre le mouvement et change votre programme quand vous le dites.',
  f_english: 'Il parle votre langue', f_english_sub: 'Français, anglais, allemand et arabe.',
  loading: 'Téléchargement du modèle', notice: 'Téléchargement de Gemma pour votre coach', made: 'Gemma 4 E2B de Google', b_start: 'Poser une question',
  remove: 'Supprimer le modèle', impossible: 'Ce téléphone n’a pas assez de mémoire, ou son processeur ne le permet pas.',
  s_loading: 'Ouverture du modèle', s_learning: 'Il découvre l’app, une seule fois : {n} %', s_ready: 'Posez-moi une question', s_failed: 'Le modèle n’a pas démarré. Fermez d’autres apps et réessayez.', again: 'Réessayer',
  placeholder: 'Votre question', about: 'À propos du modèle', aloud: 'Lire les réponses', quiet: 'Ne pas lire', go_there: 'Ouvrir', open_it: 'Toutes les étapes', wrong: 'Gemma peut mal comprendre. Douleur ? Voyez un médecin.',
  c_how: 'Comment faire ?', c_easier: 'Plus facile', c_harder: 'Plus dur', c_instead: 'Autre chose', c_muscles: 'Quels muscles ?', c_why: 'Pourquoi ?', c_food: 'Mes repas du jour', c_vitamins: 'Mes vitamines', c_week: 'Ma semaine',
  no_mic: 'Ce téléphone ne reconnaît pas cette langue sans internet. Vous pouvez écrire.',
  q1: 'J’ai mal au genou. Que faire pour les jambes ?', q2: 'Je mange quoi aujourd’hui ?', q3: 'Faut-il prendre de la créatine ?', q4: 'Combien de protéines me faut-il ?', q5: 'Je n’arrive pas encore à faire une traction', q6: 'Je n’ai que 20 minutes aujourd’hui',
}
const ar: Record<AskKey, string> = {
  ...LIVE_WORDS.ar,
  title: 'اسأل مدرّبك', row: 'التمارين وخطتك والطعام والفيتامينات', row_get: 'نزّله مرة واحدة ثم يعمل دون إنترنت',
  text: 'اسأل كما تتكلم. يبحث عن الجواب في التطبيق، ويريك الحركة، ويغيّر خطتك حين تطلب ذلك.',
  f_english: 'يتكلم لغتك', f_english_sub: 'العربية والإنجليزية والألمانية والفرنسية.',
  loading: 'يجري تنزيل النموذج', notice: 'تنزيل Gemma لمدرّبك', made: 'Gemma 4 E2B من Google', b_start: 'اسأل شيئًا',
  remove: 'حذف النموذج', impossible: 'ذاكرة هذا الهاتف لا تكفي، أو أن معالجه لا يستطيع تشغيله.',
  s_loading: 'يجري فتح النموذج', s_learning: 'يتعرّف على التطبيق، هذه المرة فقط: {n}٪', s_ready: 'اسألني شيئًا', s_failed: 'لم يبدأ النموذج. أغلق تطبيقات أخرى وحاول مجددًا.', again: 'حاول مجددًا',
  placeholder: 'اسأل مدرّبك', about: 'عن النموذج', aloud: 'اقرأ الأجوبة بصوت', quiet: 'دون قراءة', go_there: 'افتح', open_it: 'كل الخطوات', wrong: 'قد يسيء Gemma الفهم. عند الألم اسأل طبيبًا.',
  c_how: 'كيف أؤديه؟', c_easier: 'أسهل', c_harder: 'أصعب', c_instead: 'شيء آخر', c_muscles: 'أي عضلات؟', c_why: 'لماذا؟', c_food: 'طعامي اليوم', c_vitamins: 'فيتاميناتي', c_week: 'أسبوعي',
  no_mic: 'لا يتعرّف هذا الهاتف على هذه اللغة دون إنترنت. يمكنك الكتابة.',
  q1: 'ركبتي تؤلمني، ماذا أفعل للساقين؟', q2: 'ماذا آكل اليوم؟', q3: 'هل أحتاج إلى الكرياتين؟', q4: 'كم أحتاج من البروتين؟', q5: 'لا أستطيع أداء العقلة بعد', q6: 'لدي 20 دقيقة فقط اليوم',
}
export const ASK_WORDS: Record<Lang, Record<AskKey, string>> = { en, de, fr, ar }
export type AskL = (key: AskKey, vars?: Record<string, string | number>) => string
export const askWords = (lang: Lang): AskL => (key, vars = {}) => ASK_WORDS[lang][key].replace(/\{(\w+)\}/g, (m, name: string) => (name in vars ? String(vars[name]) : m))
export function useAskWords(): AskL { const { lang } = useI18n(); return useMemo(() => askWords(lang), [lang]) }
