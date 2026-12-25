/**
 * What people often ask and often get wrong. Put next to the question as a note, because a small
 * model holds on to a sentence beside the question better than to a rule it learnt before.
 */
import type { Lang } from '../contracts/catalogue'
import { plain } from '../person/tell'

const COMMON: ReadonlyArray<readonly [RegExp, Record<Lang, string>]> = [
  [/belly|bauch|(?:six ?pack|sixpack)|\babs\b|visible|sichtbar|ventre|abdos|love handles|huftgold|بطن|كرش|عضلات البطن/u, {
    en: 'Nobody can choose where fat goes: ab exercises make the muscle stronger, but do not slim the belly. A flat belly or visible abs come mostly from eating a little less over months, plus strength training, protein and sleep.',
    de: 'Niemand kann sich aussuchen, wo Fett verschwindet: Bauchübungen machen den Muskel stärker, aber den Bauch nicht schlanker. Ein flacher Bauch oder ein Sixpack kommt vor allem davon, über Monate etwas weniger zu essen, dazu Krafttraining, Eiweiß und Schlaf.',
    fr: 'On ne choisit pas où la graisse part : les abdos renforcent le muscle mais n’affinent pas le ventre. Un ventre plat ou des abdos visibles viennent surtout du fait de manger un peu moins pendant des mois, avec de la musculation, des protéines et du sommeil.',
    ar: 'لا أحد يختار من أين يذهب الدهن: تمارين البطن تقوّي العضلة لكنها لا تنحّف البطن. البطن المسطح أو العضلات الظاهرة تأتي أساسًا من أكل أقل قليلًا على مدى أشهر، مع تمارين القوة والبروتين والنوم.',
  }],
  [/bread|\bcarbs?\b|pasta|\brice\b|\bbrot\b|nudeln|kohlenhydrat|\bpain\b|glucides|\bpates\b|خبز|نشويات|كربو/u, {
    en: 'Bread and carbs do not make fat by themselves; eating more in all than one uses does. Whole grain fills more. Carbs are good fuel for training.',
    de: 'Brot und Kohlenhydrate machen nicht von selbst dick; das tut nur, insgesamt mehr zu essen, als man verbraucht. Vollkorn macht länger satt, und Kohlenhydrate sind guter Treibstoff fürs Training.',
    fr: 'Le pain et les glucides ne font pas grossir à eux seuls ; c’est de manger plus au total que ce qu’on dépense. Le complet cale mieux, et les glucides sont un bon carburant pour l’entraînement.',
    ar: 'الخبز والنشويات لا تسمّن وحدها، بل أن يأكل المرء في المجموع أكثر مما يصرف. الحبوب الكاملة تشبع أكثر، والنشويات وقود جيد للتمرين.',
  }],
  [/(?:eat|essen|manger|dinner|snack).*(?:late|night|abends|spat|nachts|soir|nuit)|(?:late|night|abends|spat|soir|nuit).*(?:eat|ess|mang)|(?:اكل|عشا).*(?:ليل|متاخر)/u, {
    en: 'Eating late does not make fat; what counts is how much one eats in the whole day. A heavy meal right before bed can make sleep worse.',
    de: 'Spät essen macht nicht dick; es zählt, wie viel es über den ganzen Tag ist. Nur schweres Essen direkt vor dem Schlafen kann den Schlaf stören.',
    fr: 'Manger tard ne fait pas grossir ; ce qui compte, c’est le total de la journée. Un repas lourd juste avant de dormir peut seulement gêner le sommeil.',
    ar: 'الأكل المتأخر لا يسمّن، المهم مجموع اليوم كله. لكن وجبة ثقيلة قبل النوم مباشرة قد تزعج النوم.',
  }],
  [/fasted|empty stomach|nuchtern|a jeun|estomac vide|على (?:ال)?ريق|معده فاضي|بدون فطور/u, {
    en: 'Training on an empty stomach burns no more body fat in the end. Easy sessions work fine that way if it feels good; before hard ones, a small bite usually helps.',
    de: 'Nüchternes Training verbrennt am Ende nicht mehr Körperfett. Lockere Einheiten gehen so gut, wenn es sich gut anfühlt; vor harten hilft meist eine Kleinigkeit.',
    fr: 'S’entraîner à jeun ne brûle pas plus de graisse au final. Les séances faciles passent bien ainsi si vous vous sentez bien ; avant une séance dure, une petite collation aide souvent.',
    ar: 'التمرين على الريق لا يحرق دهونًا أكثر في النهاية. الحصص الخفيفة ممكنة هكذا إن كان الشعور جيدًا، وقبل الحصص الشاقة تفيد لقمة صغيرة.',
  }],
  [/(?:every ?day|daily|jeden tag|taglich|tous les jours|chaque jour|كل يوم|يوميا).*|7 days/u, {
    en: 'Moving every day is fine and healthy. Hard strength training of the same muscle needs about two days of rest between, so let hard and easy days or different muscles take turns.',
    de: 'Jeden Tag Bewegung ist gesund. Hartes Krafttraining für denselben Muskel braucht etwa zwei Tage Abstand, also wechsle harte und leichte Tage oder verschiedene Muskeln ab.',
    fr: 'Bouger tous les jours est sain. La musculation intense d’un même muscle demande environ deux jours d’écart : alternez jours durs et faciles, ou les muscles.',
    ar: 'الحركة كل يوم صحية. أما تمرين القوة الشاق لنفس العضلة فيحتاج إلى نحو يومين بين مرة وأخرى، فالأفضل التبديل بين أيام صعبة وسهلة أو بين العضلات.',
  }],
  [/muscle.*(?:turn|become|into).*fat|muskel.*(?:zu|in) fett|muscle.*(?:transforme|devien).*(?:graisse|gras)|عضل.*(?:شحم|دهون)/u, {
    en: 'Muscle cannot turn into fat, they are two different tissues. Who stops training slowly loses muscle and may gain fat if they eat as before.',
    de: 'Muskeln können nicht zu Fett werden, das sind zwei verschiedene Gewebe. Wer aufhört, verliert langsam Muskeln und nimmt vielleicht Fett zu, wenn er weiter so viel isst.',
    fr: 'Le muscle ne peut pas se transformer en graisse, ce sont deux tissus différents. Si on arrête, on perd lentement du muscle et on peut prendre de la graisse en mangeant autant qu’avant.',
    ar: 'العضل لا يتحول إلى دهن، فهما نسيجان مختلفان. من يتوقف يخسر العضل ببطء وقد يزيد دهنه إذا بقي يأكل كالسابق.',
  }],
  [/bulky|too muscular|too big|zu muskulos|zu breit|trop muscle|مفتول|ضخم/u, {
    en: 'Nobody gets big by accident: it takes years of hard training and a lot of food. Strength training makes most people firmer and stronger, women too.',
    de: 'Niemand wird aus Versehen breit: Das braucht Jahre harten Trainings und viel Essen. Krafttraining macht die meisten fester und stärker, auch Frauen.',
    fr: 'Personne ne devient énorme par accident : il faut des années d’entraînement dur et beaucoup manger. La musculation rend surtout plus ferme et plus fort, les femmes aussi.',
    ar: 'لا أحد يصبح ضخمًا بالصدفة: يحتاج ذلك إلى سنوات من التدريب الشاق وأكل كثير. تمارين القوة تجعل الجسم أقوى وأكثر شدًا، للنساء أيضًا.',
  }],
  [/beer|\bdrank\b|\bdrunk|drinking last|betrunken|gesoffen|getrunken|j ai (?:trop )?bu\b|سكران|شربت كتير|wine|alcohol|drunk|hangover|\bbier\b|\bwein\b|alkohol|kater\b|biere|\bvin\b|alcool|gueule de bois|بيره|كحول|نبيذ/u, {
    en: 'One beer now and then is no drama. Alcohol slows recovery and sleep and has many calories; after a lot of it, rest, water and no training until one feels well.',
    de: 'Ein Bier ab und zu ist kein Drama. Alkohol bremst Erholung und Schlaf und hat viele Kalorien; nach viel davon helfen Ruhe und Wasser, und Training erst, wenn es dir wieder gut geht.',
    fr: 'Une bière de temps en temps n’est pas un drame. L’alcool freine la récupération et le sommeil et apporte beaucoup de calories ; après un excès, repos, eau, et pas d’entraînement avant d’aller mieux.',
    ar: 'الكحول يبطئ التعافي والنوم وفيه سعرات كثيرة. بعد كمية كبيرة منه: راحة وماء، ولا تمرين قبل أن يتحسن الشعور.',
  }],
  [/\bsweat|schwitz|transpir|تعرق|عرق/u, {
    en: 'Sweat is water, not fat. How much one sweats says little about how good the training was.',
    de: 'Schweiß ist Wasser, kein Fett. Wie viel du schwitzt, sagt wenig darüber, wie gut das Training war.',
    fr: 'La sueur est de l’eau, pas de la graisse. La quantité dit peu de choses sur la qualité de la séance.',
    ar: 'العرق ماء وليس دهنًا. كميته لا تقول الكثير عن جودة التمرين.',
  }],
  [/detox|cleanse|entschlack|saftkur|cure de jus|ديتوكس/u, {
    en: 'The body needs no detox, liver and kidneys do that. A juice cure mostly loses water and muscle.',
    de: 'Der Körper braucht kein Detox, das machen Leber und Nieren. Bei einer Saftkur verliert man vor allem Wasser und Muskeln.',
    fr: 'Le corps n’a pas besoin de détox, le foie et les reins s’en chargent. Une cure de jus fait surtout perdre de l’eau et du muscle.',
    ar: 'الجسم لا يحتاج إلى ديتوكس، فالكبد والكليتان تقومان بذلك. حمية العصير تُفقد الماء والعضل أساسًا.',
  }],
  [/plateau|stuck|stagn|no progress|kein(?:e)? fortschritt|geht nicht weiter|progresse plus|ما في تقدم|ثابت/u, {
    en: 'When progress stops: sleep, eat enough protein, add a little weight or one repetition at a time, take an easier week, or change the exercise.',
    de: 'Wenn es nicht weitergeht: gut schlafen, genug Eiweiß, immer nur ein bisschen mehr Gewicht oder eine Wiederholung, eine leichtere Woche oder eine andere Übung.',
    fr: 'Quand ça n’avance plus : dormez, mangez assez de protéines, ajoutez un peu de poids ou une répétition à la fois, prenez une semaine plus légère ou changez d’exercice.',
    ar: 'عندما يتوقف التقدم: نوم كافٍ وبروتين كافٍ، وزيادة صغيرة في الوزن أو تكرار واحد في كل مرة، أو أسبوع أخف، أو تغيير التمرين.',
  }],
  [/yoga|pilates|يوغا/u, {
    en: 'Yoga is good for flexibility, balance, calm and some strength. For more muscle it goes well beside strength training, not instead of it.',
    de: 'Yoga ist gut für Beweglichkeit, Gleichgewicht, Ruhe und etwas Kraft. Für mehr Muskeln passt es gut neben Krafttraining, aber nicht statt.',
    fr: 'Le yoga est bon pour la souplesse, l’équilibre, le calme et un peu de force. Pour plus de muscle, il va bien à côté de la musculation, pas à sa place.',
    ar: 'اليوغا جيدة للمرونة والتوازن والهدوء وبعض القوة. ولزيادة العضل تناسب إلى جانب تمارين القوة لا بدلًا منها.',
  }],
  [/lazy|motivat|don t feel like|no energy|kein(?:e|en)? (?:lust|bock|motivation)|faul|pas envie|flemme|كسل|ما الي خلق|مو قادر|مالي مزاج/u, {
    en: 'Motivation comes and goes for everyone. Starting with only ten minutes helps, and stopping then is allowed. A rest day is no failure.',
    de: 'Motivation kommt und geht, bei allen. Fang mit nur zehn Minuten an, danach aufhören ist erlaubt. Ein Ruhetag ist kein Versagen.',
    fr: 'La motivation va et vient chez tout le monde. Commencez par dix minutes seulement, vous avez le droit d’arrêter après. Un jour de repos n’est pas un échec.',
    ar: 'الحماس يأتي ويذهب عند الجميع. البداية بعشر دقائق فقط تساعد، والتوقف بعدها مسموح. ويوم الراحة ليس فشلًا.',
  }],
  [/first time|beginner|nervous|embarrass|scared|zum ersten mal|anfanger|trau mich|peinlich|debut|premiere fois|\bpeur\b|honte|مبتدئ|اول مره|بستحي/u, {
    en: 'Everyone in the gym began once and most look only at themselves. Two or three times a week, a few big exercises, light weights and clean movement are a perfect start.',
    de: 'Jeder im Studio hat mal angefangen, und die meisten schauen nur auf sich. Zwei- oder dreimal die Woche, wenige große Übungen, leichte Gewichte und saubere Bewegung sind ein perfekter Start.',
    fr: 'Tout le monde à la salle a débuté un jour, et la plupart ne regardent qu’eux-mêmes. Deux ou trois fois par semaine, quelques grands exercices, des charges légères et un geste propre : un départ parfait.',
    ar: 'كل من في النادي بدأ يومًا ما، ومعظمهم لا ينظر إلا إلى نفسه. مرتان أو ثلاث في الأسبوع، وتمارين كبيرة قليلة، وأوزان خفيفة وحركة نظيفة: بداية ممتازة.',
  }],
  [/(?:only|just|nur|que|seulement|بس|فقط) (?:eat )?(?:[2-9]\d\d|1000|1100) ?(?:k?cal|calor|kalor|سعر)|starv|hungern|crash ?diet|crashdiat|jeune total|تجويع/u, {
    en: 'Eating that little is not safe without a doctor: the body loses muscle, strength and important nutrients, and the weight usually comes back. About 500 less than one needs a day is a calm pace that lasts.',
    de: 'So wenig zu essen ist ohne Arzt nicht sicher: Der Körper verliert Muskeln, Kraft und wichtige Nährstoffe, und das Gewicht kommt meist zurück. Etwa 500 weniger, als du am Tag brauchst, ist ein ruhiges Tempo, das hält.',
    fr: 'Manger si peu n’est pas sûr sans médecin : le corps perd du muscle, de la force et des nutriments importants, et le poids revient souvent. Environ 500 de moins que vos besoins par jour, c’est un rythme calme qui tient.',
    ar: 'الأكل بهذه القلة غير آمن دون طبيب: يخسر الجسم عضلًا وقوة ومغذيات مهمة، وغالبًا ما يعود الوزن. نحو 500 سعرة أقل من الحاجة يوميًا وتيرة هادئة تدوم.',
  }],
]
export const commonFor = (text: string, lang: Lang): string[] => { const s = plain(text); return COMMON.filter(([r]) => r.test(s)).map(([, x]) => x[lang]).slice(0, 2) }
