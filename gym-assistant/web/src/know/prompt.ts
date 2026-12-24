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
]

/** What the engine learns before the first question: the rules, then question and line by turns. */
export const LEARN_QUERY: readonly string[] = [TO_QUERY, ...EXAMPLES.flatMap(([q, a]) => [asked(q), a])]
