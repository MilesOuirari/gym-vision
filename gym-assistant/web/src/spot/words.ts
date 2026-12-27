/** The spotter's words outside the camera. NEEDS NATIVE REVIEW: German, French, Arabic. */
import type { Lang } from '../contracts/catalogue'

const en = {
  // What is chosen on the camera screen: short, beside the weight.
  back_squat: 'Barbell', smith_squat: 'Smith machine', body: 'Body weight',
  deadlift: 'Barbell', romanian_deadlift: 'Romanian, barbell', trap_bar_deadlift: 'Trap bar',
  barbell_shoulder_press: 'Barbell', seated_dumbbell_press: 'Dumbbell, each',
  title: 'Spotter',
  left_none: 'Nothing left', left_one: 'About 1 left', left_n: 'About {n} left', left_plenty: 'Plenty left', left_unknown: 'Too few reps to tell', failed: 'The last one didn’t go up',
  slower: 'Your last lift was {p}\u00a0% slower than your fastest.', steady: 'Your last lift was as fast as your fastest.',
  limit: 'Your limit', limit_general: 'Usual limit',
  chart: 'Speed of each rep on the way up: {list}. The limit is {limit}.', rep: 'Rep {n}: {v}', unread: 'not readable',
  more_q: 'How many more could you have done?', more_why: 'Your answer teaches the spotter your own limit.', thanks: 'Got it. The spotter counts on that next time.',
  next: 'Next set', times: '{load} × {reps}',
  why_up: 'You had more left than you need. {keep} in reserve is right.', why_same: 'That was the right weight. Keep it.', why_down: 'That was a little too close to your limit.',
  why_form: 'You have the strength for more. Get the reps clean first.', why_warm: 'That was a warm-up. This is your working weight.', why_heavy: 'Too heavy today. Take a step down.',
  safety: 'The spotter can’t hold the bar. Set the safety pins every time.',
  height: 'Add your height, and the speeds are in metres per second.',
}
export type SpotWord = keyof typeof en

const de: Record<SpotWord, string> = {
  back_squat: 'Langhantel', smith_squat: 'Multipresse', body: 'Ohne Gewicht',
  deadlift: 'Langhantel', romanian_deadlift: 'Rumänisch', trap_bar_deadlift: 'Trap-Bar',
  barbell_shoulder_press: 'Langhantel', seated_dumbbell_press: 'Kurzhantel, je Hand',
  title: 'Spotter',
  left_none: 'Keine mehr übrig', left_one: 'Noch etwa 1 übrig', left_n: 'Noch etwa {n} übrig', left_plenty: 'Noch viele übrig', left_unknown: 'Zu wenige Wiederholungen für eine Aussage', failed: 'Die letzte ging nicht mehr hoch',
  slower: 'Die letzte Wiederholung ging {p}\u00a0% langsamer hoch als deine schnellste.', steady: 'Die letzte Wiederholung war so schnell wie deine schnellste.',
  limit: 'Deine Grenze', limit_general: 'Übliche Grenze',
  chart: 'Tempo jeder Wiederholung auf dem Weg nach oben: {list}. Die Grenze liegt bei {limit}.', rep: 'Wdh. {n}: {v}', unread: 'nicht lesbar',
  more_q: 'Wie viele hättest du noch geschafft?', more_why: 'Mit deiner Antwort lernt der Spotter deine eigene Grenze.', thanks: 'Verstanden. Damit rechnet der Spotter beim nächsten Mal.',
  next: 'Nächster Satz', times: '{load} × {reps}',
  why_up: 'Du hattest mehr übrig als nötig. {keep} in Reserve sind richtig.', why_same: 'Das war das richtige Gewicht. Bleib dabei.', why_down: 'Das war etwas zu nah an deiner Grenze.',
  why_form: 'Kraft für mehr hast du. Mach erst die Wiederholungen sauber.', why_warm: 'Das war zum Aufwärmen. Das hier ist dein Arbeitsgewicht.', why_heavy: 'Heute zu schwer. Geh einen Schritt herunter.',
  safety: 'Der Spotter kann die Stange nicht halten. Stell jedes Mal die Sicherungen ein.',
  height: 'Trag deine Größe ein, dann stehen die Tempi in Metern pro Sekunde da.',
}
const fr: Record<SpotWord, string> = {
  back_squat: 'Barre', smith_squat: 'Barre guidée', body: 'Sans charge',
  deadlift: 'Barre', romanian_deadlift: 'Roumain, barre', trap_bar_deadlift: 'Trap bar',
  barbell_shoulder_press: 'Barre', seated_dumbbell_press: 'Haltère, par main',
  title: 'Pareur',
  left_none: 'Plus rien en réserve', left_one: 'Encore 1 environ', left_n: 'Encore {n} environ', left_plenty: 'Encore beaucoup en réserve', left_unknown: 'Trop peu de répétitions pour le dire', failed: 'La dernière n’est pas montée',
  slower: 'La dernière montée était {p}\u00a0% plus lente que la plus rapide.', steady: 'La dernière montée était aussi rapide que la meilleure.',
  limit: 'Votre limite', limit_general: 'Limite habituelle',
  chart: 'Vitesse de montée de chaque répétition\u00a0: {list}. La limite est à {limit}.', rep: 'Rép. {n}\u00a0: {v}', unread: 'illisible',
  more_q: 'Combien auriez-vous encore pu en faire\u00a0?', more_why: 'Votre réponse apprend au pareur votre propre limite.', thanks: 'Compris. Le pareur en tiendra compte la prochaine fois.',
  next: 'Prochaine série', times: '{load} × {reps}',
  why_up: 'Il vous en restait plus que nécessaire. {keep} en réserve, c’est bien.', why_same: 'C’était la bonne charge. Gardez-la.', why_down: 'C’était un peu trop près de votre limite.',
  why_form: 'Vous avez la force pour plus. Soignez d’abord les répétitions.', why_warm: 'C’était un échauffement. Voici votre charge de travail.', why_heavy: 'Trop lourd aujourd’hui. Descendez d’un cran.',
  safety: 'Le pareur ne peut pas retenir la barre. Réglez les sécurités à chaque fois.',
  height: 'Indiquez votre taille pour voir les vitesses en mètres par seconde.',
}
const ar: Record<SpotWord, string> = {
  back_squat: 'بار', smith_squat: 'جهاز سميث', body: 'دون وزن',
  deadlift: 'بار', romanian_deadlift: 'روماني بالبار', trap_bar_deadlift: 'بار سداسي',
  barbell_shoulder_press: 'بار', seated_dumbbell_press: 'دمبل لكل يد',
  title: 'المراقب',
  left_none: 'لم يبق لديك شيء', left_one: 'بقي نحو تكرار واحد', left_n: 'بقي نحو {n}', left_plenty: 'بقي لديك الكثير', left_unknown: 'التكرارات أقل من أن تكفي للحكم', failed: 'التكرار الأخير لم يرتفع',
  slower: 'كانت الرفعة الأخيرة أبطأ من أسرع رفعة بنسبة {p}%.', steady: 'كانت الرفعة الأخيرة بسرعة أسرع رفعة لديك.',
  limit: 'حدّك', limit_general: 'الحد المعتاد',
  chart: 'سرعة الصعود في كل تكرار: {list}. الحد هو {limit}.', rep: 'التكرار {n}: {v}', unread: 'غير مقروء',
  more_q: 'كم تكرارًا إضافيًا كنت تستطيع؟', more_why: 'إجابتك تعلّم المراقب حدّك أنت.', thanks: 'فهمت. سيأخذ المراقب ذلك في الحسبان في المرة القادمة.',
  next: 'المجموعة التالية', times: '{load} × {reps}',
  why_up: 'بقي لديك أكثر مما يلزم. يكفي أن تُبقي {keep}.', why_same: 'كان هذا هو الوزن المناسب. ابقَ عليه.', why_down: 'كان ذلك قريبًا من حدّك أكثر من اللازم.',
  why_form: 'لديك القوة للمزيد. أتقن التكرارات أولًا.', why_warm: 'كان ذلك إحماءً. وهذا هو وزن تمرينك.', why_heavy: 'ثقيل جدًا اليوم. انزل درجة واحدة.',
  safety: 'المراقب لا يستطيع إمساك البار. اضبط قضبان الأمان في كل مرة.',
  height: 'أضف طولك لتظهر السرعات بالمتر في الثانية.',
}
export const SPOT_WORDS: Record<Lang, Record<SpotWord, string>> = { en, de, fr, ar }

export type SpotW = (key: SpotWord, v?: Record<string, string | number>) => string
export const spotWords = (lang: Lang): SpotW => (key, v = {}) => SPOT_WORDS[lang][key].replace(/\{(\w+)\}/g, (_, k: string) => String(v[k] ?? ''))
