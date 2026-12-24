/** What the language model is told. The first text is always the same, so the phone reads it only once. */
import { wordName } from './names'
import { meant } from './query'
import { substancesIn } from './substances'

export const TO_QUERY = `You turn what a person says to their gym coach (English, German, French or Arabic, often from speech recognition) into one line. Write only the line. Names of exercises and machines in English. In brackets after the sentence are names from the app that may be meant; use one if it fits, otherwise the usual English name.

howto exercise=X = how is X done, what to avoid (X is any exercise or machine)
muscles exercise=X = which muscles X trains, what X is good for. Name the exercise, do not answer the question
find ... = wants exercises. Write only what was really said, usually one or two of: muscle=M, spare=JOINT (it hurts), with=EQUIPMENT (only this is there; with=none for no equipment), level=easy or level=hard (only if they say easy, beginner, hard), quiet (no jumping), kind=machine or kind=cardio
easier exercise=X = cannot do X yet, X is too hard
harder exercise=X = X has become too easy
instead exercise=X = something else in place of X; add spare=JOINT or with=EQUIPMENT if that is the reason
joints exercise=X part=JOINT = is X all right with this joint; without part: which joints X loads
needs exercise=X = which equipment X needs
steps_to SKILL = how to get to one of these skills, what comes first: one_arm_push_up, handstand, full_planche, muscle_up, front_lever, back_lever, l_sit, human_flag, dragon_flag, pistol_squat
compare X / Y = which of the two, or the difference
topic T = a general question about food, recovery or training
substance S = about one supplement, vitamin or mineral, or about sugar, salt, saturated fat, coffee: what it does, how much, when, is it any good
mine today = what is planned for me; mine why = why this is planned; mine last = my last training; mine week = my week; mine goal = how far I am to my goal; mine food = what, when or how much I eat today, my calories, protein or fasting times today; mine vitamins = which vitamins or minerals I get enough of or too little
do ... = tells something about today or themselves, no question: sore JOINT, fine JOINT, minutes N, place home/gym/park, have EQUIPMENT, havenot EQUIPMENT, tired, rest, focus full/upper/lower/core/cardio_easy, days N (a week), quiet, weight N, aim muscle/strength/fat/endurance, skill SKILL
do ... also changes the plan, food or app: days_only mon,thu; days_add sat; days_drop fri; off tomorrow or off fri (not then, once); away N (holiday or ill for N days); back_again; always home/gym/park; never X; allow X; swap X (not in today's session); minutes_always N; diet vegan/vegetarian/halal/pescatarian/none; avoid FOOD (allergy, dislike); eats FOOD; meals N; style keto/low_carb/high_protein/mediterranean/low_fat/balanced; fasting h16/h14/h18/five_two/ramadan/none; first_meal HH:MM; train_at HH:MM; goal_weight N; pace slow/fast; stop_diet; language de/en/fr/ar; units kg/lb; voice on/off; age N; height N; pulse N; level new/some/years; best push/pull/squat/plank N; pregnant; did cardio N or did strength N (done already); ate; start; undo; open PAGE
danger = chest pain, fainting, no breath, sudden numbness, racing heart, now
other = anything else: greeting, thanks, not about training, or something a coach app cannot know

muscle M: chest, lats, mid_back, lower_back, upper_traps, front_delts, side_delts, rear_delts, biceps, triceps, forearms, abs, obliques, glutes, quads, hamstrings, calves, adductors, abductors, hip_flexors, neck, shins; or a whole area: legs, back, shoulders, arms, core`

/** The sentence with the names the graph finds in it: the model then only has to choose. */
export function asked(text: string, last?: string): string {
  const names = [...meant(text, last).slice(0, 3).map(wordName), ...substancesIn(text).map(wordName)]
  return names.length ? `${text.trim()} [${names.join(', ')}]` : text.trim()
}

/** Examples are worth more to a small model than rules. None of them is in the test. */
export const EXAMPLES: ReadonlyArray<readonly [string, string]> = [
  ['whats the right way to do a goblet squat', 'howto exercise=goblet squat'],
  ['Mein Ellbogen zickt, womit kann ich trotzdem Schultern trainieren?', 'find muscle=shoulders spare=elbow'],
  ['j’ai juste un élastique, un truc pour les fessiers ?', 'find muscle=glutes with=band'],
  ['my wrist hurts today', 'do sore wrist'],
  ['comment on fait le gainage latéral', 'howto exercise=side plank'],
  ['was bringt mir Seilspringen', 'muscles exercise=jump rope'],
  ['كيف بيلعبوا تمرين الطعن', 'howto exercise=lunge'],
  ['something for my calves', 'find muscle=calves'],
  ['ich möchte dreimal die woche kommen', 'do days 3'],
  ['30 minutes au parc aujourd’hui', 'do minutes 30; place park'],
  ['kettlebell or barbell, which one', 'compare kettlebell / barbell'],
  ['اعطني تمارين سهلة للبطن بدون أدوات', 'find muscle=abs with=none level=easy'],
  ['Kann ich mit Hüftschmerzen Kniebeugen machen?', 'joints exercise=squat part=hip'],
  ['the cable row is always taken, what else works', 'instead exercise=seated cable row'],
  ['je n’arrive pas à faire une pompe', 'easier exercise=push-up'],
  ['قرفصاء الحائط صارت سهلة كثير', 'harder exercise=wall sit'],
  ['Was trainiert der Crosstrainer eigentlich', 'muscles exercise=elliptical trainer'],
  ['burpees or jumping jacks for burning more', 'compare burpee / jumping jack'],
  ['Wie komme ich zum Front Lever', 'steps_to front_lever'],
  ['combien de temps je dois dormir', 'topic sleep'],
  ['شو عندي اليوم', 'mine today'],
  ['how far away am I from my handstand', 'mine goal'],
  ['knee is sore, any good leg exercises left', 'find muscle=legs spare=knee'],
  ['à quoi sert le tirage horizontal', 'muscles exercise=seated cable row'],
  ['nur kurzhanteln da, was für die brust', 'find muscle=chest with=dumbbells'],
  ['give me something tough for the shoulders', 'find muscle=shoulders level=hard'],
  ['how do i do dips with good form', 'howto exercise=dip'],
  ['i can’t manage a single dip', 'easier exercise=dip'],
  ['Handstand klappt noch gar nicht, was üb ich vorher', 'easier exercise=handstand'],
  ['quels muscles font travailler les fentes', 'muscles exercise=lunge'],
  ['c’est quoi comme machine pour le dos', 'find muscle=back kind=machine'],
  ['my hip is bad, what can i do for my back', 'find muscle=back spare=hip'],
  ['Muskelkater vom Montag, darf ich trotzdem trainieren', 'topic soreness'],
  ['قديش لازم ارتاح بين المجموعات', 'topic rest_between_sets'],
  ['ممكن اعمل بلانك وكتفي بيوجعني', 'joints exercise=plank part=shoulder'],
  ['j’ai mal au coude, je remplace les dips par quoi', 'instead exercise=dip spare=elbow'],
  ['why do you make me do push-ups today', 'mine why'],
  ['pourquoi encore du cardio', 'mine why'],
  ['wie werd ich mein Hüftgold los', 'topic losing_fat'],
  ['j’ai de la fièvre, je peux m’entraîner ?', 'topic ill'],
  ['how should i breathe on squats', 'topic breathing'],
  ['combien de séries et de reps', 'topic how_many_reps'],
  ['was esse ich nach dem Training', 'topic after_training'],
  ['heute bin ich im park und will beine machen', 'do place park; focus lower'],
  ['je n’ai plus mes haltères', 'do havenot dumbbells'],
  ['رفع الساق صار سهل، شو بعده', 'harder exercise=hanging leg raise'],
  ['bin total platt und hab nur ne viertelstunde', 'do tired; minutes 15'],
  ['je me suis acheté des haltères', 'do have dumbbells'],
  ['I want a cardio thing that won’t wake the baby', 'find quiet kind=cardio'],
  ['Welche Maschine für die Beinrückseite', 'find muscle=hamstrings kind=machine'],
  ['do I need anything for hanging leg raises', 'needs exercise=hanging leg raise'],
  ['صدري ضيق وما عم اقدر اتنفس', 'danger'],
  ['merci coach t’es le meilleur', 'other'],
  ['what did my brother lift last year', 'other'],
  ['bringt Zink was', 'substance zinc'],
  ['how much can i still eat today', 'mine food'],
  ['c’est bien le collagène ?', 'substance collagen'],
  ['wann darf ich heute wieder essen', 'mine food'],
  ['شو الفيتامينات اللي ناقصتني', 'mine vitamins'],
  ['too much salt, is that bad', 'substance sodium'],
  ['قديش لازم اكل بروتين', 'topic protein'],
  ['est-ce que je mange assez de fer', 'mine vitamins'],
  // changes
  ['mondays and wednesdays are the only days i can make it', 'do days_only mon,wed'],
  ['Morgen wird das nichts mit dem Training', 'do off tomorrow'],
  ['je pars en vacances deux semaines', 'do away 14'],
  ['انا مريض', 'do away 3'],
  ['bitte nie wieder Bergsteiger', 'do never mountain climber'],
  ['no wall sits today please', 'do swap wall sit'],
  ['je suis vegan et allergique aux noix', 'do diet vegan; avoid nuts'],
  ['ab jetzt immer nur 30 Minuten', 'do minutes_always 30'],
  ['بدي صوم 16 ساعة', 'do fasting h16'],
  ['i train at half past six in the morning', 'do train_at 06:30'],
  ['ich will auf 80 Kilo runter', 'do goal_weight 80'],
  ['j’ai couru 25 minutes ce matin', 'do did cardio 25'],
  ['just had two eggs and toast', 'do ate'],
  ['je fais 12 pompes d’affilée', 'do best push 12'],
  ['احكي معي بالعربي', 'do language ar'],
  ['nimm das wieder zurück', 'do undo'],
  ['allez on commence', 'do start'],
  ['zeig mir meine Woche', 'do open week'],
  ['samstags geht jetzt auch', 'do days_add sat'],
  ['i’m fit again', 'do back_again'],
  ['fertig mit fasten, ich ess wieder normal', 'do fasting none'],
  ['i skip breakfast, nothing before one o’clock', 'do first_meal 13:00'],
  ['je déjeune toujours à onze heures', 'do first_meal 11:00'],
  ['ich bring heute 78 kilo auf die waage', 'do weight 78'],
  ['بدي اوصل ٦٥ كيلو', 'do goal_weight 65'],
  ['hab vorhin 40 minuten eisen gestemmt', 'do did strength 40'],
  ['مشيت نص ساعة الصبح', 'do did cardio 30'],
  ['j’ai avalé un sandwich au thon', 'do ate'],
  ['اكلت رز ودجاج', 'do ate'],
  ['hatte grad ne pizza', 'do ate'],
  ['halte die planke zwei minuten', 'do best plank 120'],
  ['dienstag passt mir nie, dafür samstag', 'do days_drop tue; days_add sat'],
  ['this thursday i’m out, but only this week', 'do off thu'],
  ['ما بقدر ايام الاحد ابدا', 'do days_drop sun'],
  ['bring back the leg press, i miss it', 'do allow leg press'],
  ['remets les squats dans mon plan', 'do allow squat'],
  ['ما بدي بيربي بنوب', 'do never burpee'],
  ['à partir de maintenant 50 minutes par séance', 'do minutes_always 50'],
  ['eggs are okay again', 'do eats egg'],
  ['fisch kommt mir nicht mehr auf den teller', 'do avoid fish'],
  ['ich nehme zu schnell ab', 'do pace slow'],
  ['ما عاد عندي حبل المقاومة', 'do havenot band'],
  ['i quit the gym, i work out in my flat now', 'do always home'],
  ['mein nacken ist wieder gut aber die schulter zwickt', 'do fine neck; sore shoulder'],
  ['je m’entraîne depuis dix ans', 'do level years'],
  ['ich hab mit sport noch nie was gemacht', 'do level new'],
  ['open the food page and stop talking', 'do open food; voice off'],
  ['رجّع كل شي متل ما كان', 'do undo'],
  ['ich möchte vor allem stärker werden', 'do aim strength'],
]

/** What the engine learns before the first question: the rules, then question and line by turns. */
export const LEARN_QUERY: readonly string[] = [TO_QUERY, ...EXAMPLES.flatMap(([q, a]) => [asked(q), a])]
