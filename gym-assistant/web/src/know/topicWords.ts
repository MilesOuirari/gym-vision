/** The general answers (topics.json) in the other three languages. Said as they are: the model's wording of them was slower and no better. */
import type { Lang } from '../contracts/catalogue'
import type { Topic } from './query'
import topics from './topics.json'

const WORDS: Record<Topic, Record<Exclude<Lang, 'en'>, string>> = {
  protein: {
    de: 'Ungefähr 1,2 bis 2 Gramm Eiweiß pro Kilo Körpergewicht am Tag, eher oben, wenn du hart trainierst. Gut sind Portionen von 20 bis 40 Gramm über den Tag. Mit einer Nierenkrankheit frag deinen Arzt, bevor du mehr Eiweiß isst.',
    fr: 'Environ 1,2 à 2 grammes de protéines par kilo de poids et par jour, plutôt vers le haut si vous vous entraînez dur. Répartissez-les en portions de 20 à 40 grammes. En cas de maladie des reins, demandez à votre médecin avant d’en manger plus.',
    ar: 'نحو 1.2 إلى 2 غرام من البروتين لكل كيلوغرام من وزنك يوميًا، والأعلى إذا كنت تتدرب بقوة. وزّعها على وجبات من 20 إلى 40 غرامًا. إذا كنت مصابًا بمرض في الكلى فاسأل طبيبك قبل أن تزيد البروتين.',
  },
  calories: {
    de: 'Als grobe Richtung braucht eine Frau im Schnitt etwa 2.000 Kalorien am Tag, ein Mann etwa 2.500. Dein Wert hängt von Alter, Größe und Bewegung ab. Zum Abnehmen sind etwa 500 bis 600 weniger am Tag ein üblicher, ruhiger Anfang.',
    fr: 'En gros, une femme a besoin en moyenne d’environ 2 000 calories par jour et un homme d’environ 2 500. Votre chiffre dépend de l’âge, de la taille et de l’activité. Pour maigrir, environ 500 à 600 de moins par jour est un début courant et tranquille.',
    ar: 'كتقدير عام تحتاج المرأة في المتوسط إلى نحو 2000 سعرة يوميًا والرجل إلى نحو 2500. ويتوقف رقمك على العمر والحجم والنشاط. لإنقاص الوزن تُعدّ 500 إلى 600 سعرة أقل يوميًا بداية شائعة وهادئة.',
  },
  water: {
    de: 'Europäische Empfehlungen nennen etwa 2 Liter Wasser am Tag für Frauen und 2,5 für Männer, das Wasser im Essen mitgezählt. Der britische Gesundheitsdienst sagt 6 bis 8 Gläser. Trink mehr, wenn es heiß ist oder du schwitzt. Der Urin sollte hellgelb sein.',
    fr: 'Les repères européens sont d’environ 2 litres d’eau par jour pour les femmes et 2,5 pour les hommes, eau des aliments comprise. Le service de santé britannique conseille 6 à 8 verres. Buvez plus s’il fait chaud ou si vous transpirez. L’urine doit être jaune pâle.',
    ar: 'التوصيات الأوروبية نحو لترين (2) من الماء يوميًا للنساء و2.5 للرجال، ومنها الماء الموجود في الطعام. وتنصح هيئة الصحة البريطانية بـ6 إلى 8 أكواب. اشرب أكثر في الحر أو عند التعرّق، وليكن لون البول أصفر فاتحًا.',
  },
  before_training: {
    de: 'Vor mehr als einer Stunde Training helfen Kohlenhydrate: etwa 1 bis 4 Gramm pro Kilo Körpergewicht, 1 bis 4 Stunden vorher. Je näher am Training, desto weniger. Für kürzere Einheiten reicht meist eine normale Mahlzeit oder ein kleiner Snack.',
    fr: 'Avant plus d’une heure d’entraînement, les glucides aident : environ 1 à 4 grammes par kilo, 1 à 4 heures avant. Plus c’est proche, moins il en faut. Pour une séance plus courte, un repas normal ou une petite collation suffit en général.',
    ar: 'قبل تمرين أطول من ساعة تفيد الكربوهيدرات: نحو 1 إلى 4 غرامات لكل كيلوغرام من وزنك، قبل التمرين بـ1 إلى 4 ساعات. كلما اقترب التمرين قلّت الكمية. وللتمارين الأقصر تكفي عادةً وجبة عادية أو خفيفة.',
  },
  after_training: {
    de: 'Iss innerhalb von ein paar Stunden etwas mit etwa 20 bis 40 Gramm Eiweiß. Eile ist nicht nötig, vor allem wenn du vorher gegessen hast. Nimm viele Kohlenhydrate dazu, wenn du am selben Tag noch einmal hart trainierst.',
    fr: 'Prenez un repas avec environ 20 à 40 grammes de protéines dans les deux ou trois heures. Rien ne presse, surtout si vous avez mangé avant. Ajoutez beaucoup de glucides si vous vous entraînez dur une deuxième fois le même jour.',
    ar: 'تناول وجبة فيها نحو 20 إلى 40 غرامًا من البروتين خلال ساعتين أو ثلاث. لا داعي للعجلة، خصوصًا إذا أكلت قبل التمرين. أضف كثيرًا من الكربوهيدرات إذا كنت ستتدرب بقوة مرة أخرى في اليوم نفسه.',
  },
  sleep: {
    de: 'Erwachsene von 18 bis 60 sollten mindestens 7 Stunden pro Nacht schlafen. Manche brauchen mehr, zum Beispiel nach kurzen Nächten oder wenn sie krank sind. Bleiben die Schlafprobleme, sprich mit einem Arzt.',
    fr: 'Entre 18 et 60 ans, visez au moins 7 heures de sommeil par nuit. Certains ont besoin de plus, par exemple pour récupérer ou en cas de maladie. Si vous dormez mal longtemps, parlez-en à un médecin.',
    ar: 'ينبغي للبالغين من 18 إلى 60 عامًا أن يناموا 7 ساعات على الأقل كل ليلة. ويحتاج بعضهم إلى أكثر، مثلًا لتعويض النوم أو عند المرض. إذا استمرت مشكلات النوم فتحدّث إلى طبيب.',
  },
  warm_up: {
    de: 'Wärm dich mindestens 6 Minuten auf, mit leichter Bewegung: Marschieren, Knieheben, Schulterkreisen, flache Kniebeugen. Das kann die Leistung verbessern. Vielleicht schützt es auch vor Verletzungen, das ist aber weniger sicher.',
    fr: 'Échauffez-vous au moins 6 minutes avec des mouvements faciles : marche sur place, montées de genoux, rotations d’épaules, petites flexions. Cela peut améliorer la performance, et peut-être réduire les blessures, mais c’est moins sûr.',
    ar: 'أحمِ جسمك 6 دقائق على الأقل بحركات سهلة: المشي في المكان ورفع الركبتين وتدوير الكتفين وثني خفيف للركبتين. قد يحسّن ذلك الأداء، وربما يقلل الإصابات، لكن هذا أقل تأكيدًا.',
  },
  soreness: {
    de: 'Muskelkater beginnt meist 1 bis 3 Tage nach hartem oder neuem Training und dauert selten länger als 5. Leichte Bewegung ist in Ordnung. Geh zum Arzt, wenn er länger als eine Woche bleibt oder sehr stark ist, und sofort bei starker Schwellung oder dunklem Urin.',
    fr: 'Les courbatures arrivent en général 1 à 3 jours après un effort dur ou nouveau et durent rarement plus de 5 jours. Bouger doucement est permis. Voyez un médecin si elles durent plus d’une semaine ou sont très fortes, et tout de suite en cas de gonflement net ou d’urine foncée.',
    ar: 'يبدأ ألم العضلات عادةً بعد 1 إلى 3 أيام من تمرين قوي أو جديد، ونادرًا ما يدوم أكثر من 5 أيام. الحركة الخفيفة لا بأس بها. راجع الطبيب إذا استمر أكثر من أسبوع أو كان شديدًا، وفورًا عند تورّم واضح أو بول داكن.',
  },
  rest_between_sets: {
    de: 'Für Muskelaufbau mach zwischen den Sätzen mindestens 60 bis 90 Sekunden Pause; längere Pausen bringen wohl wenig mehr. Für schwere Kraftsätze sind 2 bis 5 Minuten üblich, vor allem bei großen Übungen wie Kniebeugen und Kreuzheben.',
    fr: 'Pour prendre du muscle, reposez-vous au moins 60 à 90 secondes entre les séries ; plus long semble apporter peu. Pour la force avec des charges lourdes, 2 à 5 minutes sont courantes, surtout au squat et au soulevé de terre.',
    ar: 'لبناء العضلات استرح بين المجموعات 60 إلى 90 ثانية على الأقل، والراحة الأطول لا تضيف كثيرًا على ما يبدو. ولتمارين القوة الثقيلة يُنصح عادةً بـ2 إلى 5 دقائق، خصوصًا في القرفصاء والرفعة الميتة.',
  },
  how_often: {
    de: 'Trainiere alle großen Muskelgruppen an mindestens 2 Tagen in der Woche: Beine, Hüfte, Rücken, Bauch, Brust, Schultern und Arme. Regelmäßig ist wichtiger als perfekt, also wähl einen Plan, den du durchhältst.',
    fr: 'Travaillez tous les grands groupes musculaires au moins 2 jours par semaine : jambes, hanches, dos, ventre, poitrine, épaules et bras. La régularité compte plus que le plan parfait : choisissez un rythme que vous pouvez tenir.',
    ar: 'درّب كل المجموعات العضلية الكبرى يومين (2) على الأقل في الأسبوع: الساقين والوركين والظهر والبطن والصدر والكتفين والذراعين. الانتظام أهم من الخطة المثالية، فاختر جدولًا تستطيع الاستمرار عليه.',
  },
  how_many_reps: {
    de: 'Ein guter Anfang sind 2 bis 3 Sätze mit 8 bis 12 Wiederholungen. Hör auf, wenn die nächste schwer würde. Muskeln wachsen mit sehr verschiedenen Gewichten, wenn die Sätze anstrengend sind. Für reine Kraft sind schwerere Gewichte mit weniger Wiederholungen besser.',
    fr: 'Un bon début : 2 à 3 séries de 8 à 12 répétitions, en vous arrêtant quand la suivante serait difficile. Le muscle grandit avec des charges très variées si les séries sont dures. Pour la force maximale, mieux vaut plus lourd et moins de répétitions.',
    ar: 'بداية جيدة: 2 إلى 3 مجموعات من 8 إلى 12 تكرارًا، وتوقف عندما يصبح التكرار التالي صعبًا. تنمو العضلات بأوزان متنوعة إذا كانت المجموعات متعبة. وللقوة القصوى الأوزان الأثقل بتكرارات أقل أفضل.',
  },
  heart_zones: {
    de: 'Dein Maximalpuls ist ungefähr 220 minus dein Alter. Mittlere Belastung liegt bei etwa 50 bis 70 % davon (manche sagen 64 bis 76 %), hohe bei 70 bis 85 % (oder 77 bis 93 %). Kannst du reden, aber nicht singen, ist es mittel. Herzkrankheiten und Medikamente ändern das, frag dann deinen Arzt.',
    fr: 'Votre fréquence maximale est d’environ 220 moins votre âge. L’effort modéré se situe vers 50 à 70 % (certains disent 64 à 76 %), l’effort intense vers 70 à 85 % (ou 77 à 93 %). Si vous pouvez parler mais pas chanter, c’est modéré. Une maladie du cœur ou un médicament change cela : demandez à votre médecin.',
    ar: 'أقصى نبض لديك نحو 220 ناقص عمرك. الجهد المتوسط نحو 50 إلى 70٪ منه (وبعضهم يقول 64 إلى 76٪)، والجهد العالي 70 إلى 85٪ (أو 77 إلى 93٪). إذا كنت تستطيع الكلام دون الغناء فالجهد متوسط. أمراض القلب والأدوية تغيّر ذلك، فاسأل طبيبك.',
  },
  losing_fat: {
    de: 'Nimm höchstens etwa 0,5 bis 1 Kilo pro Woche ab, mit etwas weniger Essen und mehr Bewegung. Trainiere weiter mit Kraft und iss genug Eiweiß, damit die Muskeln bleiben. Keine Crash-Diäten. Mit einer Krankheit oder einer früheren Essstörung geh zuerst zum Arzt.',
    fr: 'Ne perdez pas plus d’environ 0,5 à 1 kilo par semaine, en mangeant un peu moins et en bougeant plus. Gardez la musculation et assez de protéines pour conserver le muscle. Pas de régime extrême. En cas de maladie ou d’ancien trouble alimentaire, voyez d’abord un médecin.',
    ar: 'لا تُنقص أكثر من نحو 0.5 إلى 1 كيلوغرام في الأسبوع، بأكل أقل قليلًا وحركة أكثر. واصل تمارين القوة وكُل ما يكفي من البروتين لتحافظ على العضلات. تجنّب الحميات القاسية. إذا كان لديك مرض أو اضطراب سابق في الأكل فراجع الطبيب أولًا.',
  },
  building_muscle: {
    de: 'Arbeite dich auf etwa 10 harte Sätze pro Muskel und Woche hoch und iss etwa 1,6 Gramm Eiweiß pro Kilo am Tag oder etwas mehr. Ein kleiner Kalorienüberschuss hilft; am Anfang sind etwa 0,25 bis 0,5 % des Körpergewichts pro Woche drin.',
    fr: 'Montez jusqu’à environ 10 séries dures par muscle et par semaine, et mangez environ 1,6 gramme de protéines par kilo et par jour, ou un peu plus. Un petit surplus de calories aide ; un débutant peut prendre environ 0,25 à 0,5 % de son poids par semaine.',
    ar: 'تدرّج إلى نحو 10 مجموعات قوية لكل عضلة في الأسبوع، وكُل نحو 1.6 غرام من البروتين لكل كيلوغرام يوميًا أو أكثر قليلًا. يفيد فائض صغير من السعرات، وقد يكسب المبتدئ نحو 0.25 إلى 0.5٪ من وزنه أسبوعيًا.',
  },
  cardio_amount: {
    de: 'In der Woche sind 150 bis 300 Minuten mittlere Bewegung gut, zum Beispiel zügiges Gehen, oder 75 bis 150 Minuten anstrengende, oder eine Mischung. Dazu Krafttraining an mindestens 2 Tagen. Etwas Bewegung ist besser als keine.',
    fr: 'Chaque semaine, visez 150 à 300 minutes d’activité modérée, comme la marche rapide, ou 75 à 150 minutes d’activité intense, ou un mélange. Ajoutez du renforcement au moins 2 jours. Un peu vaut mieux que rien.',
    ar: 'استهدف كل أسبوع 150 إلى 300 دقيقة من نشاط متوسط مثل المشي السريع، أو 75 إلى 150 دقيقة من نشاط قوي، أو مزيجًا منهما. وأضف تمارين القوة في يومين (2) على الأقل. القليل من الحركة خير من لا شيء.',
  },
  breathing: {
    de: 'Atme aus, wenn du drückst oder hebst, und ein, wenn du das Gewicht ablässt. Halte die Luft nicht lange an, das kann den Blutdruck erhöhen. Mit Herzproblemen oder hohem Blutdruck frag deinen Arzt, bevor du schwer hebst.',
    fr: 'Soufflez en poussant ou en soulevant, inspirez en descendant la charge. Évitez de bloquer longtemps la respiration : cela peut faire monter la tension. En cas de problème cardiaque ou d’hypertension, demandez à votre médecin avant de soulever lourd.',
    ar: 'أخرج الزفير عند الدفع أو الرفع، وخذ الشهيق عند إنزال الوزن. لا تحبس نفسك طويلًا فقد يرفع ذلك ضغط الدم. إذا كنت تعاني من القلب أو ارتفاع الضغط فاسأل طبيبك قبل رفع أوزان ثقيلة.',
  },
  stretching: {
    de: 'Um beweglicher zu werden, halte jede Dehnung 10 bis 30 Sekunden, an mindestens 2 oder 3 Tagen in der Woche. Dehn bis zu einem leichten Zug, nicht bis zum Schmerz. Gegen Muskelkater hilft es kaum, und ob es Verletzungen verhindert, ist unklar.',
    fr: 'Pour gagner en souplesse, tenez chaque étirement 10 à 30 secondes, au moins 2 ou 3 jours par semaine. Allez jusqu’à une légère tension, pas jusqu’à la douleur. Cela n’évite guère les courbatures, et on ne sait pas si cela évite les blessures.',
    ar: 'لزيادة المرونة ثبّت كل تمدد 10 إلى 30 ثانية، في 2 أو 3 أيام على الأقل في الأسبوع. تمدد حتى تشعر بشدّ خفيف لا بألم. لا يمنع ذلك ألم العضلات كثيرًا، وليس واضحًا إن كان يمنع الإصابات.',
  },
  ill: {
    de: 'Mit Fieber oder Beschwerden unterhalb des Halses, etwa in der Brust, im Magen oder mit Gliederschmerzen, trainiere nicht. Mit leichtem Schnupfen geht leichte Bewegung meist. Geh zum Arzt bei Brustschmerz, Atemnot, wenn es schlimmer wird oder das Fieber länger als 3 Tage dauert.',
    fr: 'Avec de la fièvre ou des symptômes sous le cou (poitrine prise, ventre, courbatures de grippe), ne vous entraînez pas. Un léger rhume permet en général un effort facile. Voyez un médecin en cas de douleur à la poitrine, d’essoufflement, d’aggravation ou de fièvre de plus de 3 jours.',
    ar: 'مع الحمّى أو أعراض تحت الرقبة، مثل احتقان الصدر أو اضطراب المعدة أو آلام الجسم، لا تتدرب. أما الرشح الخفيف فيسمح عادةً بحركة سهلة. راجع الطبيب عند ألم الصدر أو ضيق التنفس أو تفاقم الأعراض أو حمّى تدوم أكثر من 3 أيام.',
  },
}
export const topicText = (t: Topic, lang: Lang): string => (lang === 'en' ? topics[t].text : WORDS[t][lang])
