/** The coach's own fixed sentences, for everything that must be right to the letter. */
import type { Lang } from '../contracts/catalogue'

const en = {
  t_done: 'You have already trained today: {n} minutes. Rest well.', t_rest: 'Today is a rest day.', t_is: 'Today: {focus}, about {n} minutes, {place}.', t_first: 'We start with {x}, {how}.', t_then: 'Then {list}.',
  sets: '{n} sets of {r}', set1: '1 set of {r}', secs: '{n} sets of {r} seconds', sec1: '1 set of {r} seconds',
  l_none: 'You have not written down any training yet.', l_did: '{when}: {n} minutes. {list}', w_done: 'Trained this week: {n} of {all}.', w_next: 'Next: {day}, {focus}.',
  g_skill: '{name}: {n} of {all} steps done. The next one is {next}.', g_there: '{name}: you have passed every step.', g_aim: 'Your aim: {list}.', g_kg: 'Weight: {now} kg now, {goal} kg is your goal.',
  f_none: 'I don’t know your food needs yet. Answer the few questions under Fuel first.', f_day: 'Today: {kcal} kcal, {p} g protein, {c} g carbs, {f} g fat.', f_left: 'You have logged {n} kcal, {left} kcal are left.', f_over: 'You have logged {n} kcal, that is {over} kcal more.', f_window: 'You eat between {a} and {b}.', f_meals: 'Meals at {list}.',
  v_eaten: 'From what you logged, you get enough of {n} out of {all} vitamins and minerals.', v_plan: 'With today’s meal plan you get enough of {n} out of {all} vitamins and minerals.', v_low: 'Too little: {list}.',
  fits: 'These fit: {list}.', fits_none: 'I know no exercise that fits all of this.', instead: 'Instead of {name}: {list}.', instead_none: 'I know nothing that replaces {name} here.',
  trains: '{name} trains mainly {list}.', helps: 'It also uses {list}.', loads: '{name} loads: {list}.', loads_none: '{name} puts hardly any load on the joints.', loads_unknown: 'I don’t know which joints {name} loads. Ask a trainer, and stop if it hurts.',
  bad: '{name} loads this joint: {part}. Better not while it hurts.', fine: '{name} is fine: it puts no notable load on this joint: {part}.', better: 'Better for now: {list}.', needs: '{name} needs: {list}.', needs_none: '{name} needs no equipment.', needs_machine: '{name} is a piece of gym equipment itself.',
  way: 'On the way to {name}: {n} steps are left. The next one is {next}.', most: '{name} is already among the easiest. Do fewer or shorter sets.', hardest: 'I know nothing harder than {name}. Do it more slowly, or do more.', less: 'On {name}: take less weight and keep the movement clean.', more: 'On {name}: take a little more weight, the smallest step there is, and keep the movement clean.', other_ones: 'For the same muscle: {list}.',
  neither: 'Neither is better in general: it depends on your aim. Doing both is fine.',
  unknown: 'I don’t know “{name}”.', other: 'Hmm, I lost the thread there. Say it once more, maybe in other words?', other_small: 'I’m not sure about that one. Load Gemma below and we can talk about anything; until then I know exercises, your plan, food and vitamins best.', done: 'Done: {list}',
}
type Key = keyof typeof en
const de: Record<Key, string> = {
  t_done: 'Du hast heute schon trainiert: {n} Minuten. Ruh dich gut aus.', t_rest: 'Heute ist ein Ruhetag.', t_is: 'Heute: {focus}, etwa {n} Minuten, {place}.', t_first: 'Wir fangen an mit {x}, {how}.', t_then: 'Danach {list}.',
  sets: '{n} Sätze mit {r}', set1: '1 Satz mit {r}', secs: '{n} Sätze mit {r} Sekunden', sec1: '1 Satz mit {r} Sekunden',
  l_none: 'Du hast noch kein Training eingetragen.', l_did: '{when}: {n} Minuten. {list}', w_done: 'Diese Woche trainiert: {n} von {all}.', w_next: 'Als Nächstes: {day}, {focus}.',
  g_skill: '{name}: {n} von {all} Stufen geschafft. Die nächste ist {next}.', g_there: '{name}: Du hast alle Stufen geschafft.', g_aim: 'Dein Ziel: {list}.', g_kg: 'Gewicht: jetzt {now} kg, dein Ziel sind {goal} kg.',
  f_none: 'Ich weiß noch nicht, was du an Essen brauchst. Beantworte zuerst die paar Fragen unter Ernährung.', f_day: 'Heute: {kcal} kcal, {p} g Eiweiß, {c} g Kohlenhydrate, {f} g Fett.', f_left: 'Eingetragen sind {n} kcal, {left} kcal bleiben dir.', f_over: 'Eingetragen sind {n} kcal, das sind {over} kcal mehr.', f_window: 'Du isst zwischen {a} und {b}.', f_meals: 'Mahlzeiten um {list}.',
  v_eaten: 'Nach dem, was du eingetragen hast, bekommst du von {n} der {all} Vitamine und Mineralstoffe genug.', v_plan: 'Mit dem Essensplan von heute bekommst du von {n} der {all} Vitamine und Mineralstoffe genug.', v_low: 'Zu wenig: {list}.',
  fits: 'Das passt: {list}.', fits_none: 'Ich kenne keine Übung, die zu all dem passt.', instead: 'Statt {name}: {list}.', instead_none: 'Ich kenne nichts, das {name} hier ersetzt.',
  trains: '{name} trainiert vor allem: {list}.', helps: 'Dazu arbeiten mit: {list}.', loads: '{name} belastet: {list}.', loads_none: '{name} belastet die Gelenke kaum.', loads_unknown: 'Ich weiß nicht, welche Gelenke {name} belastet. Frag einen Trainer, und hör auf, wenn es wehtut.',
  bad: '{name} belastet dieses Gelenk: {part}. Lieber nicht, solange es wehtut.', fine: '{name} geht: Dieses Gelenk wird kaum belastet: {part}.', better: 'Besser für jetzt: {list}.', needs: 'Für {name} brauchst du: {list}.', needs_none: 'Für {name} brauchst du nichts.', needs_machine: '{name} ist selbst ein Gerät im Studio.',
  way: 'Auf dem Weg zu {name} bleiben {n} Stufen. Die nächste ist {next}.', most: '{name} gehört schon zum Leichtesten. Mach weniger oder kürzere Sätze.', hardest: 'Ich kenne nichts Schwereres als {name}. Mach es langsamer oder mach mehr.', less: 'Bei {name}: Nimm weniger Gewicht und bleib sauber in der Bewegung.', more: 'Bei {name}: Nimm etwas mehr Gewicht, den kleinsten Schritt, und bleib sauber in der Bewegung.', other_ones: 'Für denselben Muskel: {list}.',
  neither: 'Im Allgemeinen ist keins besser: Es kommt auf dein Ziel an. Beides zu machen ist auch gut.',
  unknown: '„{name}“ kenne ich nicht.', other: 'Hm, da hab ich den Faden verloren. Sag es noch mal, vielleicht mit anderen Worten?', other_small: 'Da bin ich mir nicht sicher. Lade unten Gemma, dann können wir über alles reden; bis dahin kenne ich mich am besten mit Übungen, deinem Plan, Essen und Vitaminen aus.', done: 'Erledigt: {list}',
}
const fr: Record<Key, string> = {
  t_done: 'Vous vous êtes déjà entraîné aujourd’hui : {n} minutes. Reposez-vous bien.', t_rest: 'Aujourd’hui, c’est repos.', t_is: 'Aujourd’hui : {focus}, environ {n} minutes, {place}.', t_first: 'On commence par {x}, {how}.', t_then: 'Ensuite {list}.',
  sets: '{n} séries de {r}', set1: '1 série de {r}', secs: '{n} séries de {r} secondes', sec1: '1 série de {r} secondes',
  l_none: 'Vous n’avez encore noté aucun entraînement.', l_did: '{when} : {n} minutes. {list}', w_done: 'Séances faites cette semaine : {n} sur {all}.', w_next: 'La prochaine : {day}, {focus}.',
  g_skill: '{name} : {n} étapes sur {all} réussies. La prochaine est {next}.', g_there: '{name} : vous avez réussi toutes les étapes.', g_aim: 'Votre but : {list}.', g_kg: 'Poids : {now} kg maintenant, votre objectif est {goal} kg.',
  f_none: 'Je ne connais pas encore vos besoins. Répondez d’abord aux quelques questions sous Nutrition.', f_day: 'Aujourd’hui : {kcal} kcal, {p} g de protéines, {c} g de glucides, {f} g de lipides.', f_left: 'Vous avez noté {n} kcal, il vous reste {left} kcal.', f_over: 'Vous avez noté {n} kcal, soit {over} kcal de plus.', f_window: 'Vous mangez entre {a} et {b}.', f_meals: 'Repas à {list}.',
  v_eaten: 'D’après ce que vous avez noté, vous avez assez de {n} vitamines et minéraux sur {all}.', v_plan: 'Avec les repas prévus aujourd’hui, vous avez assez de {n} vitamines et minéraux sur {all}.', v_low: 'Trop peu : {list}.',
  fits: 'Voici ce qui convient : {list}.', fits_none: 'Je ne connais aucun exercice qui convienne à tout cela.', instead: 'À la place de {name} : {list}.', instead_none: 'Je ne connais rien qui remplace {name} ici.',
  trains: '{name} travaille surtout : {list}.', helps: 'Participent aussi : {list}.', loads: '{name} sollicite : {list}.', loads_none: '{name} sollicite très peu les articulations.', loads_unknown: 'Je ne sais pas quelles articulations {name} sollicite. Demandez à un coach, et arrêtez si ça fait mal.',
  bad: '{name} sollicite cette articulation : {part}. Mieux vaut éviter tant que ça fait mal.', fine: '{name}, c’est possible : cette articulation est peu sollicitée : {part}.', better: 'Mieux pour l’instant : {list}.', needs: 'Pour {name}, il faut : {list}.', needs_none: '{name} se fait sans matériel.', needs_machine: '{name} est déjà un appareil de la salle.',
  way: 'Vers {name}, il reste {n} étapes. La prochaine est {next}.', most: '{name} est déjà parmi les plus faciles. Faites moins de séries, ou plus courtes.', hardest: 'Je ne connais rien de plus dur que {name}. Allez plus lentement, ou faites-en plus.', less: 'Pour {name} : prenez moins lourd et gardez un mouvement propre.', more: 'Pour {name} : prenez un peu plus lourd, le plus petit pas possible, et gardez un mouvement propre.', other_ones: 'Pour le même muscle : {list}.',
  neither: 'Aucun n’est meilleur en général : tout dépend de votre but. Faire les deux est très bien.',
  unknown: 'Je ne connais pas « {name} ».', other: 'Hmm, j’ai perdu le fil. Vous me le redites, peut-être autrement ?', other_small: 'Là, je ne suis pas sûr. Chargez Gemma ci-dessous et nous pourrons parler de tout ; d’ici là, je connais surtout les exercices, votre programme, les repas et les vitamines.', done: 'C’est fait : {list}',
}
const ar: Record<Key, string> = {
  t_done: 'لقد تدربت اليوم بالفعل: {n} دقيقة. استرح جيدًا.', t_rest: 'اليوم يوم راحة.', t_is: 'اليوم: {focus}، نحو {n} دقيقة، {place}.', t_first: 'نبدأ بـ{x}، {how}.', t_then: 'ثم {list}.',
  sets: 'المجموعات: {n}، التكرارات: {r}', set1: 'مجموعة واحدة، التكرارات: {r}', secs: 'المجموعات: {n}، الثواني: {r}', sec1: 'مجموعة واحدة، الثواني: {r}',
  l_none: 'لم تسجّل أي تمرين بعد.', l_did: '{when}: {n} دقيقة. {list}', w_done: 'تمارين هذا الأسبوع: {n} من {all}.', w_next: 'التالي: {day}، {focus}.',
  g_skill: '{name}: أنجزت {n} من {all} مراحل. التالية هي {next}.', g_there: '{name}: اجتزت كل المراحل.', g_aim: 'هدفك: {list}.', g_kg: 'الوزن: {now} كغ الآن، وهدفك {goal} كغ.',
  f_none: 'لا أعرف احتياجك من الطعام بعد. أجب أولًا عن الأسئلة القليلة في قسم التغذية.', f_day: 'اليوم: {kcal} سعرة، بروتين {p} غ، كربوهيدرات {c} غ، دهون {f} غ.', f_left: 'سجّلت {n} سعرة، وبقي لك {left} سعرة.', f_over: 'سجّلت {n} سعرة، أي أكثر بمقدار {over} سعرة.', f_window: 'تأكل بين {a} و{b}.', f_meals: 'الوجبات عند {list}.',
  v_eaten: 'حسب ما سجّلته، تحصل على ما يكفي من {n} من أصل {all} من الفيتامينات والمعادن.', v_plan: 'مع وجبات اليوم المخطط لها تحصل على ما يكفي من {n} من أصل {all} من الفيتامينات والمعادن.', v_low: 'أقل من اللازم: {list}.',
  fits: 'هذا يناسبك: {list}.', fits_none: 'لا أعرف تمرينًا يناسب كل هذا.', instead: 'بدلًا من {name}: {list}.', instead_none: 'لا أعرف ما يحل محل {name} هنا.',
  trains: '{name}: يدرّب أساسًا {list}.', helps: 'ويشارك أيضًا: {list}.', loads: '{name}: يحمّل {list}.', loads_none: '{name}: لا يكاد يحمّل المفاصل.', loads_unknown: 'لا أعرف أي المفاصل يحمّلها {name}. اسأل مدربًا، وتوقف إذا شعرت بألم.',
  bad: '{name}: يحمّل هذا المفصل: {part}. الأفضل تجنبه ما دام يؤلمك.', fine: '{name}: مناسب، فهو لا يحمّل هذا المفصل كثيرًا: {part}.', better: 'الأفضل الآن: {list}.', needs: '{name}: تحتاج إلى {list}.', needs_none: '{name}: لا يحتاج إلى أدوات.', needs_machine: '{name}: هو نفسه جهاز في النادي.',
  way: 'في الطريق إلى {name} بقي {n} من المراحل. التالية هي {next}.', most: '{name}: من أسهل التمارين أصلًا. قلّل المجموعات أو قصّرها.', hardest: 'لا أعرف ما هو أصعب من {name}. أدِّه أبطأ أو زد العدد.', less: '{name}: خفّف الوزن وحافظ على حركة سليمة.', more: '{name}: زد الوزن قليلًا بأصغر خطوة ممكنة وحافظ على حركة سليمة.', other_ones: 'للعضلة نفسها: {list}.',
  neither: 'لا أحد منهما أفضل عمومًا، فالأمر يتوقف على هدفك. ويمكنك أداء الاثنين.',
  unknown: 'لا أعرف «{name}».', other: 'يبدو أنني فقدت الخيط. هل تعيدها بكلمات أخرى؟', other_small: 'لست متأكدًا من هذا. نزّل Gemma من الأسفل ونتكلم عن أي شيء، وحتى ذلك الحين أعرف أكثر عن التمارين وخطتك والطعام والفيتامينات.', done: 'تم: {list}',
}
export const SPEECH: Record<Lang, Record<Key, string>> = { en, de, fr, ar }
export type Speak = (key: Key, vars?: Record<string, string | number>) => string
export const speech = (lang: Lang): Speak => (key, vars = {}) => SPEECH[lang][key].replace(/\{(\w+)\}/g, (_, v: string) => String(vars[v] ?? ''))
/** "A, B and C", in the language. */
export const listed = (xs: readonly string[], lang: Lang): string => new Intl.ListFormat(lang, { type: 'conjunction' }).format(xs)
