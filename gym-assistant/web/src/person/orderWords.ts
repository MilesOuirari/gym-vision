/** The orders as the coach says them back, and what it says when something cannot be done as asked. */
import type { Lang } from '../contracts/catalogue'
import { clock } from '../diet/fasting'
import { type DKey, dietWords } from '../diet/words'
import { FOODS } from '../nutrition'
import { foodName } from '../screens/fuel/logic'
import { makeT } from '../screens/fuel/strings'
import { machineName } from '../train/words'
import type { Note, Order, Page } from './orders'
import { addDays, dayStart, weekday } from './log'
import { personWords } from './words'

const en = {
  days_only: 'Your training days: {x}', days_add: 'Also training on {x}', days_drop: 'No longer training on {x}', off: 'No training on {x}', off_tomorrow: 'No training tomorrow', away: 'No training for {n} days', away_1: 'No training today', here: 'Welcome back, the plan goes on',
  always: 'You train here from now on: {x}', also: 'You also train here now: {x}', never: 'Never again in your sessions: {x}', allow: 'Allowed again: {x}', swap: 'Out of today’s session: {x}',
  eat: 'Your food: {x}', avoid: 'Left out of your meals: {x}', eats: 'Back in your meals: {x}', meals: '{n} meals a day', style: 'Way of eating: {x}', fasting: 'Fasting: {x}', first_meal: 'First meal at {x}', train_at: 'You usually train at {x}',
  goal_weight: 'Goal weight: {x}', pace_slow: 'We lose weight more slowly', pace_normal: 'Normal pace', pace_fast: 'We lose weight faster', stop_diet: 'The weight-loss programme has ended',
  lang: 'I speak English now', kg: 'Weights in kilos', lb: 'Weights in pounds', calm: 'Fewer animations', lively: 'All animations', voice_on: 'I talk to you again', voice_off: 'I’ll be quiet',
  name: 'I’ll call you {x}', age: 'Your age: {n}', height: 'Your height: {n} cm', pulse: 'Your resting pulse: {n}', since_new: 'You’re new to this', since_some: 'You’ve trained for a while', since_years: 'You’ve trained for years',
  best_push: '{n} push-ups in one go', best_pull: '{n} pull-ups in one go', best_squat: '{n} squats in one go', best_plank: '{n} seconds of plank', pregnant: 'Congratulations! From now on only gentle sessions',
  did_cardio: '{n} minutes of cardio written down', did_strength: '{n} minutes of strength training written down', ate: 'Written down: {x}',
  n_least: 'I don’t go below {x}: for your height that would be close to underweight.', n_need_programme: 'For that you need the weight-loss programme. It asks a few health questions first.', n_not_for_you: 'That doesn’t go with your health details or your food, so I left it as it was.', n_last_day: 'At least one training day has to stay. To pause, tell me for how long.', n_last_place: 'One place has to stay.',
  n_pregnant: 'Please have your doctor or midwife agree to the training. Weight-loss programme and fasting are off.', n_not_in_session: 'That isn’t in today’s session anyway.',
  undone: 'Taken back.', nothing_undo: 'There’s nothing to take back.', starting: 'Let’s go!', rest_now: 'There’s no session planned today. Shall we do a short one? Just say what you’d like to train.', opening: 'Here you are.', d_everything: 'everything',
}
type Key = keyof typeof en
const de: Record<Key, string> = {
  days_only: 'Deine Trainingstage: {x}', days_add: 'Auch Training am {x}', days_drop: 'Kein Training mehr am {x}', off: 'Kein Training am {x}', off_tomorrow: 'Morgen kein Training', away: '{n} Tage kein Training', away_1: 'Heute kein Training', here: 'Willkommen zurück, der Plan geht weiter',
  always: 'Du trainierst ab jetzt hier: {x}', also: 'Du trainierst jetzt auch hier: {x}', never: 'Kommt nicht mehr in deine Einheiten: {x}', allow: 'Wieder erlaubt: {x}', swap: 'Heute nicht dabei: {x}',
  eat: 'Dein Essen: {x}', avoid: 'Kommt nicht mehr auf den Teller: {x}', eats: 'Wieder in deinen Mahlzeiten: {x}', meals: '{n} Mahlzeiten am Tag', style: 'Ernährungsweise: {x}', fasting: 'Fasten: {x}', first_meal: 'Erste Mahlzeit um {x}', train_at: 'Du trainierst meist um {x}',
  goal_weight: 'Zielgewicht: {x}', pace_slow: 'Wir nehmen langsamer ab', pace_normal: 'Normales Tempo', pace_fast: 'Wir nehmen schneller ab', stop_diet: 'Das Abnehmprogramm ist beendet',
  lang: 'Ich spreche jetzt Deutsch', kg: 'Gewichte in Kilo', lb: 'Gewichte in Pfund (lb)', calm: 'Weniger Animationen', lively: 'Alle Animationen', voice_on: 'Ich spreche wieder mit dir', voice_off: 'Ich bin leise',
  name: 'Ich nenne dich {x}', age: 'Dein Alter: {n}', height: 'Deine Größe: {n} cm', pulse: 'Dein Ruhepuls: {n}', since_new: 'Du fängst gerade an', since_some: 'Du trainierst schon eine Weile', since_years: 'Du trainierst seit Jahren',
  best_push: '{n} Liegestütze am Stück', best_pull: '{n} Klimmzüge am Stück', best_squat: '{n} Kniebeugen am Stück', best_plank: '{n} Sekunden Unterarmstütz', pregnant: 'Glückwunsch! Ab jetzt nur noch sanfte Einheiten',
  did_cardio: '{n} Minuten Cardio eingetragen', did_strength: '{n} Minuten Krafttraining eingetragen', ate: 'Eingetragen: {x}',
  n_least: 'Unter {x} gehe ich nicht: Bei deiner Größe wäre das nah am Untergewicht.', n_need_programme: 'Dafür brauchst du das Abnehmprogramm. Es fragt zuerst kurz nach deiner Gesundheit.', n_not_for_you: 'Das passt nicht zu deinen Angaben zu Gesundheit oder Essen. Ich habe es gelassen, wie es war.', n_last_day: 'Ein Trainingstag muss bleiben. Für eine Pause sag mir, wie lange.', n_last_place: 'Ein Ort muss bleiben.',
  n_pregnant: 'Sprich das Training bitte mit Arzt oder Hebamme ab. Abnehmprogramm und Fasten sind aus.', n_not_in_session: 'Das ist heute ohnehin nicht dabei.',
  undone: 'Zurückgenommen.', nothing_undo: 'Es gibt nichts zurückzunehmen.', starting: 'Los geht’s!', rest_now: 'Heute ist kein Training geplant. Wollen wir kurz etwas machen? Sag einfach, was du trainieren willst.', opening: 'Bitte sehr.', d_everything: 'alles',
}
const fr: Record<Key, string> = {
  days_only: 'Vos jours d’entraînement : {x}', days_add: 'Entraînement aussi le {x}', days_drop: 'Plus d’entraînement le {x}', off: 'Pas d’entraînement {x}', off_tomorrow: 'Pas d’entraînement demain', away: 'Pas d’entraînement pendant {n} jours', away_1: 'Pas d’entraînement aujourd’hui', here: 'Bon retour, le programme reprend',
  always: 'Vous vous entraînez désormais ici : {x}', also: 'Vous vous entraînez aussi ici : {x}', never: 'Plus jamais dans vos séances : {x}', allow: 'De nouveau permis : {x}', swap: 'Retiré de la séance du jour : {x}',
  eat: 'Votre alimentation : {x}', avoid: 'Retiré de vos repas : {x}', eats: 'De retour dans vos repas : {x}', meals: '{n} repas par jour', style: 'Façon de manger : {x}', fasting: 'Jeûne : {x}', first_meal: 'Premier repas à {x}', train_at: 'Vous vous entraînez en général à {x}',
  goal_weight: 'Poids visé : {x}', pace_slow: 'La perte de poids sera plus lente', pace_normal: 'Rythme normal', pace_fast: 'La perte de poids sera plus rapide', stop_diet: 'Le programme minceur est terminé',
  lang: 'Je parle français maintenant', kg: 'Poids en kilos', lb: 'Poids en livres', calm: 'Moins d’animations', lively: 'Toutes les animations', voice_on: 'Je vous parle de nouveau', voice_off: 'Je me tais',
  name: 'Je vous appelle {x}', age: 'Votre âge : {n}', height: 'Votre taille : {n} cm', pulse: 'Votre pouls au repos : {n}', since_new: 'Vous débutez', since_some: 'Vous vous entraînez depuis un moment', since_years: 'Vous vous entraînez depuis des années',
  best_push: '{n} pompes d’affilée', best_pull: '{n} tractions d’affilée', best_squat: '{n} squats d’affilée', best_plank: '{n} secondes de gainage', pregnant: 'Félicitations ! Désormais, seulement des séances douces',
  did_cardio: '{n} minutes de cardio notées', did_strength: '{n} minutes de musculation notées', ate: 'Noté : {x}',
  n_least: 'Je ne descends pas sous {x} : pour votre taille, ce serait proche de la maigreur.', n_need_programme: 'Pour cela, il faut le programme minceur. Il pose d’abord quelques questions de santé.', n_not_for_you: 'Cela ne va pas avec votre santé ou votre alimentation. Je n’ai rien changé.', n_last_day: 'Il faut garder au moins un jour. Pour une pause, dites-moi combien de temps.', n_last_place: 'Il faut garder un lieu.',
  n_pregnant: 'Demandez l’accord de votre médecin ou sage-femme. Le programme minceur et le jeûne sont arrêtés.', n_not_in_session: 'Ce n’est pas dans la séance du jour de toute façon.',
  undone: 'C’est annulé.', nothing_undo: 'Il n’y a rien à annuler.', starting: 'C’est parti !', rest_now: 'Aucune séance n’est prévue aujourd’hui. On en fait une courte ? Dites-moi ce que vous voulez travailler.', opening: 'Voilà.', d_everything: 'de tout',
}
const ar: Record<Key, string> = {
  days_only: 'أيام تدريبك: {x}', days_add: 'تدريب أيضًا يوم {x}', days_drop: 'لا تدريب بعد الآن يوم {x}', off: 'لا تدريب يوم {x}', off_tomorrow: 'لا تدريب غدًا', away: 'لا تدريب لمدة {n} يومًا', away_1: 'لا تدريب اليوم', here: 'أهلًا بعودتك، الخطة مستمرة',
  always: 'تتدرب من الآن هنا: {x}', also: 'تتدرب الآن هنا أيضًا: {x}', never: 'لن يعود إلى حصصك: {x}', allow: 'مسموح من جديد: {x}', swap: 'خارج حصة اليوم: {x}',
  eat: 'طعامك: {x}', avoid: 'خارج وجباتك: {x}', eats: 'عاد إلى وجباتك: {x}', meals: 'عدد الوجبات في اليوم: {n}', style: 'أسلوب الأكل: {x}', fasting: 'الصيام: {x}', first_meal: 'أول وجبة الساعة {x}', train_at: 'تتدرب عادة الساعة {x}',
  goal_weight: 'الوزن المستهدف: {x}', pace_slow: 'سننقص الوزن ببطء أكثر', pace_normal: 'سرعة عادية', pace_fast: 'سننقص الوزن أسرع', stop_diet: 'انتهى برنامج إنقاص الوزن',
  lang: 'أتكلم العربية الآن', kg: 'الأوزان بالكيلو', lb: 'الأوزان بالرطل', calm: 'حركات أقل في التطبيق', lively: 'كل الحركات في التطبيق', voice_on: 'سأتكلم معك من جديد', voice_off: 'سأصمت',
  name: 'سأناديك {x}', age: 'عمرك: {n}', height: 'طولك: {n} سم', pulse: 'نبضك وقت الراحة: {n}', since_new: 'أنت في البداية', since_some: 'تتدرب منذ فترة', since_years: 'تتدرب منذ سنوات',
  best_push: 'تمارين ضغط متتالية: {n}', best_pull: 'تمارين عقلة متتالية: {n}', best_squat: 'تمارين قرفصاء متتالية: {n}', best_plank: 'ثبات البلانك بالثواني: {n}', pregnant: 'مبارك! من الآن حصص لطيفة فقط',
  did_cardio: 'سُجّل كارديو بالدقائق: {n}', did_strength: 'سُجّل تدريب قوة بالدقائق: {n}', ate: 'سُجّل: {x}',
  n_least: 'لا أنزل تحت {x}: بالنسبة إلى طولك يقترب ذلك من النحافة الزائدة.', n_need_programme: 'لهذا تحتاج إلى برنامج إنقاص الوزن. يسأل أولًا بضعة أسئلة عن صحتك.', n_not_for_you: 'هذا لا يناسب بيانات صحتك أو طعامك، فتركته كما كان.', n_last_day: 'يجب أن يبقى يوم تدريب واحد على الأقل. للتوقف مؤقتًا قل لي كم المدة.', n_last_place: 'يجب أن يبقى مكان واحد.',
  n_pregnant: 'اطلبي موافقة الطبيب أو القابلة على التدريب. أوقفتُ برنامج إنقاص الوزن والصيام.', n_not_in_session: 'هذا ليس في حصة اليوم أصلًا.',
  undone: 'أُلغي التغيير.', nothing_undo: 'لا يوجد ما يُلغى.', starting: 'هيا بنا!', rest_now: 'لا حصة مخططة اليوم. هل نقوم بحصة قصيرة؟ قل لي ماذا تريد أن تدرّب.', opening: 'تفضّل.', d_everything: 'كل شيء',
}
const TABLE = { en, de, fr, ar }
export type OrderKey = Key
export const orderWords = (lang: Lang) => (key: Key, vars: Record<string, string | number> = {}): string => TABLE[lang][key].replace(/\{(\w+)\}/g, (m, k: string) => (k in vars ? String(vars[k]) : m))

const list = (xs: string[], lang: Lang): string => (lang === 'ar' ? xs.join('، ') : new Intl.ListFormat(lang, { type: 'conjunction' }).format(xs))
const dayName = (d: number, lang: Lang): string => new Intl.DateTimeFormat(lang === 'ar' ? 'ar-TN-u-nu-latn' : lang, { weekday: 'long' }).format(new Date(2024, 0, d))

/** One order, as the app says it back. `kilos` writes a weight in the person's unit. */
export function sayOrder(o: Order, lang: Lang, kilos: (kg: number) => string): string {
  // after "talk German to me" the answer is German already
  const s = orderWords(o.k === 'lang' ? o.lang : lang)
  const p = personWords(lang), t = makeT(lang), d = dietWords(lang)
  const days = (xs: readonly number[]): string => list(xs.map((x) => dayName(x, lang)), lang)
  switch (o.k) {
    case 'on': return s(`days_${o.how}`, { x: days(o.days) })
    case 'off': return o.day && o.day !== weekday(addDays(dayStart(Date.now()), 1)) ? s('off', { x: dayName(o.day, lang) }) : s('off_tomorrow')
    case 'away': return o.days === 1 ? s('away_1') : s('away', { n: o.days })
    case 'train': return s(o.also ? 'also' : 'always', { x: p(`place_${o.place}`) })
    case 'never': case 'allow': case 'swap': return s(o.k, { x: machineName(o.id, lang) })
    case 'eat': return s('eat', { x: o.diet === 'none' ? s('d_everything') : t(`diet_${o.diet}`) })
    case 'avoid': case 'eats': return s(o.k, { x: t(`av_${o.what}`) })
    case 'style': return s('style', { x: d(`st_${o.style}` as DKey) })
    case 'fasting': return s('fasting', { x: d(`p_${o.pattern}` as DKey) })
    case 'first_meal': case 'train_at': return s(o.k, { x: clock(o.at) })
    case 'goal_weight': return s('goal_weight', { x: kilos(o.goal) })
    case 'pace': return s(`pace_${o.pace}`)
    case 'units': return s(o.units)
    case 'calm': return s(o.on ? 'calm' : 'lively')
    case 'voice': return s(o.on ? 'voice_on' : 'voice_off')
    case 'name': return s('name', { x: o.name })
    case 'since': return s(`since_${o.since}`)
    case 'best': return s(`best_${o.what}`, { n: o.n })
    case 'did': return s(`did_${o.what}`, { n: o.n })
    case 'ate': return s('ate', { x: list(o.foods.map((x) => `${foodName(FOODS.find((f) => f.id === x.id)!, lang)} (${x.grams} g)`), lang) })
    case 'meals': case 'age': case 'height': case 'pulse': return s(o.k, { n: o.n })
    case 'here': case 'stop_diet': case 'lang': case 'pregnant': return s(o.k)
    case 'start': return s('starting')
    case 'open': return s('opening')
    case 'undo': return s('undone')
  }
}
export const sayNote = (n: Note, lang: Lang, kilos: (kg: number) => string): string => orderWords(lang)(`n_${n.k}`, 'kg' in n ? { x: kilos(n.kg) } : {})
export type { Page }
