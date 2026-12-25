/** The words of "Ask your coach". What it shares with the live voice's offer comes from there. */
import { useMemo } from 'react'
import type { Lang } from '../contracts/catalogue'
import { useI18n } from '../i18n'
import { LIVE_WORDS } from '../live/words'

const en = {
  ...LIVE_WORDS.en,
  load_it: 'Load Gemma, 2.8 GB', title: 'Ask your coach', row: 'Talk about anything: training, food, your day', row_get: 'Load it once, then it works offline',
  text: 'Talk to it like to a friend, about training or anything else. It looks things up in the app first, shows you the movement, and changes your plan when you say so.',
  f_english: 'It speaks your language', f_english_sub: 'English, German, French and Arabic.',
  loading: 'Loading the model', notice: 'Loading Gemma for your coach', made: 'Gemma 4 E2B by Google', b_start: 'Ask something',
  remove: 'Delete the model', impossible: 'This phone does not have enough memory for it, or its processor can’t run it.',
  s_loading: 'Opening the model', s_learning: 'Reading up on the app, only this once: {n} %', s_ready: 'Hey{name}, what’s on your mind?', s_failed: 'The model did not start. Close other apps and try again.', again: 'Try again',
  placeholder: 'Ask your coach', about: 'About the model', aloud: 'Read answers aloud', quiet: 'Don’t read aloud', go_there: 'Open', open_it: 'All steps', wrong: 'Gemma can be wrong. With pain, ask a doctor.',
  c_how: 'How do I do it?', c_easier: 'Easier', c_harder: 'Harder', c_instead: 'Something else', c_muscles: 'Which muscles?', c_why: 'Why?', c_food: 'My food today', c_vitamins: 'My vitamins', c_week: 'My week',
  no_mic: 'This phone has no offline speech recognition for this language. You can type.',
  more: 'With Gemma we can talk about anything, 2.8 GB', more_get: 'Load', more_coming: 'Loading Gemma: {n} %', wrong_plain: 'With pain, ask a doctor.',
  q1: 'What should I eat today?', q2: 'I have zero motivation today', q3: 'I only have 20 minutes today', q4: 'Does eating late make me fat?', q5: 'My knee hurts', q6: 'What do you think of my plan today?',
}
export type AskKey = keyof typeof en
const de: Record<AskKey, string> = {
  ...LIVE_WORDS.de,
  load_it: 'Gemma laden, 2,8 GB', title: 'Frag deinen Coach', row: 'Über alles reden: Training, Essen, dein Tag', row_get: 'Einmal laden, dann geht es ohne Internet',
  text: 'Red mit ihm wie mit einem Freund, über Training oder alles andere. Er schaut zuerst in der App nach, zeigt dir die Bewegung und ändert deinen Plan, wenn du es sagst.',
  f_english: 'Er spricht deine Sprache', f_english_sub: 'Deutsch, Englisch, Französisch und Arabisch.',
  loading: 'Das Modell wird geladen', notice: 'Gemma für deinen Coach wird geladen', made: 'Gemma 4 E2B von Google', b_start: 'Etwas fragen',
  remove: 'Modell löschen', impossible: 'Dieses Telefon hat dafür zu wenig Speicher, oder sein Prozessor schafft es nicht.',
  s_loading: 'Das Modell wird geöffnet', s_learning: 'Liest sich in die App ein, nur dieses eine Mal: {n} %', s_ready: 'Hey{name}, was gibts?', s_failed: 'Das Modell ist nicht gestartet. Schließ andere Apps und versuch es noch einmal.', again: 'Noch einmal',
  placeholder: 'Frag deinen Coach', about: 'Über das Modell', aloud: 'Antworten vorlesen', quiet: 'Nicht vorlesen', go_there: 'Öffnen', open_it: 'Alle Schritte', wrong: 'Gemma kann sich irren. Mit Schmerzen zum Arzt.',
  c_how: 'Wie geht das?', c_easier: 'Leichter', c_harder: 'Schwerer', c_instead: 'Etwas anderes', c_muscles: 'Welche Muskeln?', c_why: 'Warum?', c_food: 'Mein Essen heute', c_vitamins: 'Meine Vitamine', c_week: 'Meine Woche',
  no_mic: 'Dieses Telefon versteht diese Sprache nicht ohne Internet. Du kannst tippen.',
  more: 'Mit Gemma reden wir über alles, 2,8 GB', more_get: 'Laden', more_coming: 'Gemma wird geladen: {n} %', wrong_plain: 'Mit Schmerzen zum Arzt.',
  q1: 'Was soll ich heute essen?', q2: 'Ich hab heute null Motivation', q3: 'Ich habe heute nur 20 Minuten', q4: 'Macht spätes Essen dick?', q5: 'Mein Knie tut weh', q6: 'Wie findest du meinen Plan heute?',
}
const fr: Record<AskKey, string> = {
  ...LIVE_WORDS.fr,
  load_it: 'Charger Gemma, 2,8 Go', title: 'Demandez à votre coach', row: 'Parler de tout : sport, repas, votre journée', row_get: 'À télécharger une fois, puis sans internet',
  text: 'Parlez-lui comme à un ami, d’entraînement ou d’autre chose. Il cherche d’abord dans l’app, vous montre le mouvement et change votre programme quand vous le dites.',
  f_english: 'Il parle votre langue', f_english_sub: 'Français, anglais, allemand et arabe.',
  loading: 'Téléchargement du modèle', notice: 'Téléchargement de Gemma pour votre coach', made: 'Gemma 4 E2B de Google', b_start: 'Poser une question',
  remove: 'Supprimer le modèle', impossible: 'Ce téléphone n’a pas assez de mémoire, ou son processeur ne le permet pas.',
  s_loading: 'Ouverture du modèle', s_learning: 'Il découvre l’app, une seule fois : {n} %', s_ready: 'Bonjour{name}, ça va ?', s_failed: 'Le modèle n’a pas démarré. Fermez d’autres apps et réessayez.', again: 'Réessayer',
  placeholder: 'Votre question', about: 'À propos du modèle', aloud: 'Lire les réponses', quiet: 'Ne pas lire', go_there: 'Ouvrir', open_it: 'Toutes les étapes', wrong: 'Gemma peut se tromper. Douleur ? Voyez un médecin.',
  c_how: 'Comment faire ?', c_easier: 'Plus facile', c_harder: 'Plus dur', c_instead: 'Autre chose', c_muscles: 'Quels muscles ?', c_why: 'Pourquoi ?', c_food: 'Mes repas du jour', c_vitamins: 'Mes vitamines', c_week: 'Ma semaine',
  no_mic: 'Ce téléphone ne reconnaît pas cette langue sans internet. Vous pouvez écrire.',
  more: 'Avec Gemma, on parle de tout, 2,8 Go', more_get: 'Charger', more_coming: 'Gemma arrive : {n} %', wrong_plain: 'En cas de douleur, voyez un médecin.',
  q1: 'Je mange quoi aujourd’hui ?', q2: 'Je n’ai aucune motivation', q3: 'Je n’ai que 20 minutes aujourd’hui', q4: 'Manger tard fait grossir ?', q5: 'J’ai mal au genou', q6: 'Que pensez-vous de mon programme ?',
}
const ar: Record<AskKey, string> = {
  ...LIVE_WORDS.ar,
  load_it: 'نزّل Gemma، ‏2.8 GB', title: 'اسأل مدرّبك', row: 'نتكلم عن كل شيء: التمرين والأكل ويومك', row_get: 'نزّله مرة واحدة ثم يعمل دون إنترنت',
  text: 'تكلّم معه كصديق، عن التمرين أو أي شيء آخر. يبحث أولًا في التطبيق، ويريك الحركة، ويغيّر خطتك حين تطلب ذلك.',
  f_english: 'يتكلم لغتك', f_english_sub: 'العربية والإنجليزية والألمانية والفرنسية.',
  loading: 'يجري تنزيل النموذج', notice: 'تنزيل Gemma لمدرّبك', made: 'Gemma 4 E2B من Google', b_start: 'اسأل شيئًا',
  remove: 'حذف النموذج', impossible: 'ذاكرة هذا الهاتف لا تكفي، أو أن معالجه لا يستطيع تشغيله.',
  s_loading: 'يجري فتح النموذج', s_learning: 'يتعرّف على التطبيق، هذه المرة فقط: {n}٪', s_ready: 'أهلًا{name}، شو في بالك؟', s_failed: 'لم يبدأ النموذج. أغلق تطبيقات أخرى وحاول مجددًا.', again: 'حاول مجددًا',
  placeholder: 'اسأل مدرّبك', about: 'عن النموذج', aloud: 'اقرأ الأجوبة بصوت', quiet: 'دون قراءة', go_there: 'افتح', open_it: 'كل الخطوات', wrong: 'قد يخطئ Gemma. مع الألم اسأل طبيبًا.',
  c_how: 'كيف أؤديه؟', c_easier: 'أسهل', c_harder: 'أصعب', c_instead: 'شيء آخر', c_muscles: 'أي عضلات؟', c_why: 'لماذا؟', c_food: 'طعامي اليوم', c_vitamins: 'فيتاميناتي', c_week: 'أسبوعي',
  no_mic: 'لا يتعرّف هذا الهاتف على هذه اللغة دون إنترنت. يمكنك الكتابة.',
  more: 'مع Gemma نتكلم عن أي شيء، ‏2.8 GB', more_get: 'تنزيل', more_coming: 'يجري تنزيل Gemma: {n}٪', wrong_plain: 'عند الألم اسأل طبيبًا.',
  q1: 'شو آكل اليوم؟', q2: 'ما عندي أي حماس اليوم', q3: 'عندي 20 دقيقة فقط اليوم', q4: 'هل الأكل المتأخر يسمّن؟', q5: 'ركبتي تؤلمني', q6: 'ما رأيك في خطتي اليوم؟',
}
export const ASK_WORDS: Record<Lang, Record<AskKey, string>> = { en, de, fr, ar }
export type AskL = (key: AskKey, vars?: Record<string, string | number>) => string
export const askWords = (lang: Lang): AskL => (key, vars = {}) => ASK_WORDS[lang][key].replace(/\{(\w+)\}/g, (m, name: string) => (name in vars ? String(vars[name]) : m))
export function useAskWords(): AskL { const { lang } = useI18n(); return useMemo(() => askWords(lang), [lang]) }
