/**
 * What a sentence asks for, by its words alone: the coach without the language model. It is held
 * against what was said by `check`, like the model's own line, and ends in the same answers.
 */
import { type Order, inSessions } from '../person/orders'
import { listen, partsIn, plain, hurts, SKILL_WORDS } from '../person/tell'
import type { Mine, Query, Topic, Where } from './query'
import { meant, TOPICS } from './query'
import { namedIn } from './names'
import { substancesIn } from './substances'
import { gearIn, NOTHING, saysOnly } from './words'

const at = (words: string): RegExp => new RegExp(`(?:^|[^\\p{L}])(?:${words})`, 'u')
const re = (words: string): RegExp => new RegExp(words, 'u')

/** The more exact name first. */
const MUSCLE: ReadonlyArray<[Where, RegExp]> = [
  ['front_delts', at('front (?:delts?|shoulders?)|vordere[nr]? schulter|epaules? avant|(?:ال)?كتف (?:ال)?امامي')], ['side_delts', at('(?:side|lateral|middle) (?:delts?|shoulders?)|seitliche[nr]? schulter|epaules? (?:cote|laterale)|(?:ال)?كتف (?:ال)?جانبي')], ['rear_delts', at('rear (?:delts?|shoulders?)|hintere[nr]? schulter|epaules? arriere|(?:ال)?كتف (?:ال)?خلفي')],
  ['lower_back', at('lower back|untere[nr]? rucken|bas du dos|lombaire|اسفل (?:ال)?ظهر')], ['mid_back', at('(?:upper|mid(?:dle)?) back|obere[nr]? rucken|haut du dos|اعلي (?:ال)?ظهر')], ['lats', at('lats?(?![a-z])|latissimus|grand dorsal|dorsaux|(?:ال)?مجنص|لاتس')],
  ['upper_traps', at('traps?(?![a-z])|trapez|trapeze|(?:ال)?ترابيس|شبه المنحرف')], ['chest', at('chest|pecs?(?! deck)(?![a-z])|brust|pecs?|pectora|poitrine|(?:ال|ل|لل)?صدر')], ['biceps', at('bi[cz]eps?|(?:ال|لل)?با?يسبس|(?:ال)?باي(?![\\p{L}])')], ['triceps', at('tri[cz]eps?|(?:ال|لل)?ترا?يسبس|(?:ال|لل)?تراي(?![\\p{L}])')],
  ['forearms', at('fore ?arms?|unterarm(?!stutz)|avant ?bras|(?:ال)?ساعد')], ['obliques', at('obliques?|love handles|seitliche bauch|schrage[nr]? bauch|(?:ال)?خواصر|خصر')], ['abs', at('abs(?![a-z])|abdom|six ?pack|bauch(?!speck|fett)|ventre|(?:ال|لل|ل)?بطن|(?:ال)?معده')],
  ['glutes', at('glutes?|butt(?!erfly)|bum(?![a-z])|booty|gesass|po(?: |$)|hintern|fessier|(?:ال|لل)?(?:م[وؤ]خره|ارداف|جلوت)')], ['hamstrings', at('hamstrings?|hammies|bein(?:ruckseite|bizeps|beuger)|(?:hintere[nr]? )oberschenkel|oberschenkel hinten|ischio|(?:ال)?فخذ(?:ين)? (?:ال)?خلفي|خلفيه (?:ال)?فخذ|هامسترينغ')],
  ['quads', at('quads?(?![a-z])|quadri[cz]eps|thighs?|vordere[nr]? oberschenkel|oberschenkel(?! hinten)|cuisses?|(?:ال)?فخذ(?:ين)? (?:ال)?امامي|(?:ال)?كوادز?')], ['calves', at('cal(?:f|ves)|waden?|mollets?|(?:ال|لل)?(?:سمان|بطات|ربله)')], ['adductors', at('adductors?|inner thighs?|adduktor|innenschenkel|adducteurs?|باطن (?:ال)?فخذ')],
  ['abductors', at('abductors?|abduktor|abducteurs?|outer hips?')], ['hip_flexors', at('hip flexors?|huftbeuger|flechisseurs?')], ['shins', at('shins?|schienbein|tibia')], ['neck', at('neck|nacken|(?:ال)?رقب')],
  ['legs', at('legs?(?! (?:press|curl|raise|extension))(?![a-z])|beine?(?![a-z])|beinubung|beintraining|jambes?|(?:ال|لل)?(?:ارجل|رجلين|ساقين|رجول)')], ['shoulders', at('shoulders?|delts?|schultern?|epaules?|(?:ال|لل|ل)?(?:كتف|اكتاف|كتاف)')],
  ['back', at('back(?! to| lever| again)|rucken|dos(?![a-z])|(?:ال|لل|ل)?ظهر')], ['arms', at('arms?(?![a-z])|arme?n?(?![a-z])|bras|(?:ال|لل)?(?:ذراع|دراع)')], ['core', at('core|rumpf|korpermitte|tronc|sangle|(?:ال)?(?:كور|جذع)')],
]

const TOPIC: Readonly<Record<Topic, RegExp>> = {
  ill: re('i(?:m| am|ve got| have)? ?(?:a )?(?:ill|sick|cold|flu|fever)|(?:a |the )(?:cold|flu|fever)|krank|erkalt|fieber|grippe|schnupfen|malade|rhume|fievre|enrhume|زكم|زكام|حراره|حمي|انفلونزا|رشح|مريض'),
  soreness: re('(?:so|still|really|are|is|be) sore|soreness|doms|muskelkater|courbature|وجع العضل|الم (?:ال)?عضل|(?:تكسير|تعضل)|عضلاتي'),
  warm_up: re('warm(?:ing)? ?(?:up)?(?![a-z])|aufwarm|echauff|احماء|تسخين|اسخن|(?:ا|ن)حمي'), stretching: re('stretch|dehn|etire|تمدد|اطال'),
  breathing: re('breath|atme|atmen|respir|اتنفس|تنفس|نفس(?:ي)? (?:وقت|اثناء)'), sleep: re('sleep|schlaf|dorm(?:ir|s)|sommeil|انام|نوم|انم'), water: re('(?:drink|water)|trinken|wasser|boire|eau(?![a-z])|hydrat|اشرب|شرب|ماء|(?:^| )(?:ماي|ميه|مي|مويه)(?: |$)'),
  heart_zones: re('(?:heart|hr|pulse) ?(?:rate )?zones?|(?:which|what|right) (?:pulse|heart)|puls(?:bereich|zone)|zones? (?:de )?(?:frequence|cardiaque)|fat burning zone|frequence cardiaque|(?:مناطق|نبض)'),
  before_training: re('(?:\\beat|food|snack|meal).*before|before.*(?:\\beat|food)|(?:\\bess|iss).*vor (?:dem|m)|vor(?:her| dem training).*(?:\\bess|iss)|mange.*avant|avant.*mange|اكل.*قبل|قبل.*اكل'), after_training: re('(?:\\beat|food|snack|meal|have).*after|after.*(?:\\beat|food)|(?:\\bess|iss).*nach(?:her)?|nach.*(?:\\bess|iss)|mange.*apres|apres.*mange|اكل.*بعد|بعد.*اكل'),
  protein: re('protein|eiweiss|proteine|بروتين'), calories: re('calorie|kalorie|kcal|سعرات|كالوري|سعر حراري'),
  rest_between_sets: re('(?:rest|wait|pause|break).*(?:between|sets?)|pause.*satz|satzpause|zwischen den satz|(?:entre|repos).*series?|(?:ارتاح|راحه|استراح).*(?:بين|مجموع|جول)'),
  how_many_reps: re('how many (?:reps|sets|repetitions)|wie ?viele? (?:wiederholung|satze|reps)|combien de (?:rep|series)|كم (?:تكرار|عده|مجموع|مره (?:ا)?كرر)|(?:تكرار|عدات)'), cardio_amount: re('how much cardio|wie ?viel cardio|combien de cardio|كم .*كارديو|قد ?ايش .*كارديو|combien.*cardio|(?:how (?:much|often)).*(?:cardio|run)|كارديو.*(?:كم|قد)'),
  how_often: re('how (?:often|many (?:times|days))|wie (?:oft|viele tage)|combien de (?:fois|jours)|a quelle frequence|كم (?:مره|يوم)'),
  losing_fat: re('(?:lose|burn|losing|shed|get rid).*(?:fat|weight|belly|gut)|(?:belly|body) fat|abnehm|bauchspeck|bauchfett|fett (?:weg|verl|verbr)|(?:speck|fett).*(?:los|weg)|(?:perdre|bruler|maigrir).*(?:gras|ventre|poids)|maigrir|خسار|اخسر|انحف|(?:حرق|احرق).*دهون|كرش|دهون'),
  building_muscle: re('(?:build|gain|grow|get|put on).*(?:muscle|bigger)|muskel(?:n)? (?:auf|zu)|muskelaufbau|(?:prendre|gagner|construire).*muscle|prise de masse|(?:ابني|بناء|اكبر|ازيد|تكبير).*عضل'),
}

const MINES: ReadonlyArray<[Mine, RegExp]> = [
  ['vitamins', re('vitamin|mineral|nahrstoff|mineraux|فيتامين|معادن|(?:enough|genug|assez de) (?:iron|calcium|zinc|magnesium|eisen|kalzium|zink|fer|fibre)')],
  ['why', re('(?:^| )(?:why|warum|wieso|weshalb|pourquoi|ليش|ليه|لماذا)(?: |$)|(?:mis|donne) ca')],
  ['goal', re('(?:to|from|reach(?:ed)?|my|mein(?:em|en)?|mon|vom) (?:goal|target|ziel|objectif)|ziel (?:weg|entfernt)|(?:هدفي|الهدف)|how (?:far|close) (?:am|away)')],
  ['last', re('last (?:time|session|workout|training)|(?:letzte[sn]?|letztes) (?:mal|training|einheit)|derniere? (?:fois|seance|entrainement)|(?:اخر|المره) (?:مره|تمرين|الماضيه|تدريب|حصه)|yesterday|gestern|hier(?: |$)|امبارح|البارح')],
  ['week', re('(?:this|my) week|diese(?:r)? woche|meine woche|(?:cette|ma) semaine|(?:هذا|هاد|هال|ده) ?(?:ال)?اسبوع|(?:ال)?اسبوع (?:ده|هذا|هاد)|اسبوعي')],
  ['food', re('(?:how (?:much|many)|what).*(?:calories|kcal|protein|carbs|fat).*(?:left|today|remain|still|so far)|(?:what s|whats) (?:for|on the menu)|(?:for|my) (?:breakfast|lunch|dinner)|next meal|meal plan|(?:when|time) .*(?:\\beat|fast)|(?:fasting|eating) window|(?:can|may|should|am) i .*\\beat|(?:wie ?viele?|was).*(?:kalorien|kcal|eiweiss|protein|kohlenhydrate|fett).*(?:noch|heute|ubrig|schon|bisher)|(?:darf|kann|soll) ich .*(?:\\bess|snack)|(?:was gibt|gibt) (?:s|es) .*\\bess|(?:zum|mein) (?:fruhstuck|mittagessen|abendessen)|nachste mahlzeit|essensplan|essensfenster|fastenfenster|(?:combien|quoi|qu est).*(?:calories|proteines|glucides).*(?:reste|encore|aujourd|deja)|(?:au|pour le) (?:petit dejeuner|dejeuner|diner)|prochain repas|(?:peux|dois|puis) je .*mang|on mange quoi|(?:كم|قديش|كام).*(?:سعر|كالوري|بروتين|كارب).*(?:باقي|بقي|اليوم|ضل|لسا)|(?:باقي|بقي|ضل).*(?:سعر|كالوري|بروتين)|(?:اقدر|فيني|ممكن) اكل|(?:الفطور|الغداء|الغدا|العشاء|العشا)(?: |$)|الوجبه (?:القادمه|الجايه|التاليه)|وجباتي|(?:what|how much|when).*(?:\\beat|calories? left|protein left)|(?:can|may) i (?:still )?\\beat|(?:was|wie ?viel|wann).*(?:\\bess|kalorien)|(?:quoi|combien|quand).*mang|(?:mange|manger) quoi|(?:شو|ماذا|كم|متي|ايش|ايه).*(?:اكل|سعر)')],
  ['today', re('(?:today|my (?:plan|session|workout|training)|planned|next (?:session|workout|step))|heute|(?:mein|das) (?:plan|training|programm)|was (?:kommt|mach(?:e|en)?)(?: ich| wir)? (?:jetzt|als nachstes)|aujourd|programme|prochaine seance|اليوم|تمريني|خطتي|برنامجي|النهارده|what (?:now|s next)|et maintenant|شو هلا|ماذا الان')],
]

const HARDER = re('(?:too|so|really|super|gotten|got|become|became|became too|feel) easy|easy (?:now|for me)|(?:make|want) it harder|harder (?:version|variation|than)|next level|(?:what|whats) ?s? next(?! for)|joke|nothing now|boring|(?:zu|langweilig|so|mir) (?:leicht|einfach)|leicht geworden|(?:schwerere?|harter)(?! als)|was kommt (?:danach|als nachstes)|gehen locker|trop facile|plus (?:dur|difficile|exigeant|intense)|(?:صار|اصبح|صارت|اصبحت|بقي|بقت).*(?:سهل)|(?:سهل(?:ه)?).*(?:التالي|بعد)|(?:نسخه|حاجه|شي) (?:ال)?(?:اصعب|اقوي)|اصعب من')
const EASIER = re('can ?(?:t|not).*(?:manage|do|single|one)|(?:too|way too) hard|way beyond|beyond me|(?:easier|gentler|simpler)|step down|cant do|(?:schaff|kann|klapp).*(?:kein|nicht)|(?:zu|unmoglich) (?:schwer|hart)|unmoglich|(?:leichter|einfacher|sanfter)|leichtere|einfachere|arrive (?:pas|plus)|(?:trop|tres) dur|plus (?:simple|facile|doux|accessible)|me tue|(?:ما|لا|مش|مو) ?(?:ب)?(?:قدر|اقدر|استطيع|اعرف)|(?:صعب|تقيل|ثقيل)|اسهل|اخف')
const INSTEAD = re('instead|alternativ|replace|swap|substitut|something else|rather than|(?:is|are|s) (?:always )?(?:taken|busy|occupied|broken|in use)|other than|(?:an)?statt|anstelle|ersatz|ersetz|besetzt|was anderes|andere ubung|a la place|remplac|autre chose|(?:est )?(?:occupee?|prise)|بديل|بدال|بدل|مشغول|غير (?:ال)?تمرين|عوض|شي ثاني|حاجه تانيه')
const NEEDS = re('(?:what|which) (?:kit|gear|equipment|stuff)|(?:what )?do (?:i|you) need|need (?:any|some)thing for|(?:was )?(?:brauch|benotig)|(?:faut|besoin|demande|necessite).*(?:quoi|equipement|materiel|matos|de)|(?:il )?faut quoi|quel (?:materiel|equipement)|matos|(?:احتاج|يحتاج|بحتاج|يلزم|بلزم|محتاج)')
const MUSCLES_ASK = re('(?:what|which).*(?:work|muscle|hit|train|target)|(?:good|point|use) (?:for|of)|good for|muscles?(?: (?:does|do|are))|(?:what|whats).*for(?: |$)|(?:welche|was).*(?:muskel|trainier)|wofur|wozu|(?:was )?bringt|gut fur|(?:quels?|quoi).*(?:muscle|travaill|sert|pour)|(?:a )?quoi (?:sert|ca sert)|(?:sert|bon) (?:a|pour) (?:quoi)?|travailler? quoi|sollicit|(?:عضلات|عضله).*|(?:بيشغل|يشغل|يستهدف|بيفيد|فايده|فائده|يفيد|ينفع ل)')
const JOINTS_ASK = re('joint|bad for|ok(?:ay)? (?:with|for)|mess up|hurt my|safe|(?:can|may) i (?:still )?(?:do )?|schlecht fur|gelenk|(?:kann|darf) ich|belast|mauvais pour|articulation|(?:je )?(?:peux|puis)|مفاصل|مفصل|مضر|(?:اقدر|ممكن|ينفع|استطيع)|يضر|بيضغط|بيحمل|خطر')
const COMPARE = re('(?:better|best|difference|different|compare|vs|versus|(?:^| )or(?: |$))|besser|unterschied|vergleich|lieber|oder(?: |$)|mieux|difference|(?:^| )ou(?: |$)|comparer|افضل|احسن|الفرق|ولا(?: |$)|(?:^| )ام(?: |$)')
const WAY = re('how (?:do|can|to|would|long).*(?:get|reach|learn|work|achieve|train|do)|where (?:do|should|to)|steps?|progress|learn|wanna|want|dream|path|(?:wie|was|wo).*(?:komm|arbeit|lern|schaff|fang)|weg (?:zum|zur)|schritt|vorstufe|traum|lernen|comment (?:arriver|reussir|faire|apprendre)|etape|progression|apprendre|reve|par (?:ou|quoi)|كيف|(?:خطوات|مراحل)|اوصل|نفسي|اتعلم|ابدا|تدرج')
const NEVER = re('(?:^| )never|hate|(?:don t|do not) (?:want|like).*(?:any ?more|ever|again)?|no more|(?:^| )no (?:\\S+ ){1,3}any ?more|not .* ever|stop giving me|remove .*(?:for good|forever|from (?:my|the) plan)|(?:nie|niemals) (?:wieder|mehr)|fur immer|for ?ever|for good|pour toujours|definitivement|نهائيا|ما عمرك|hass|mag (?:\\S+ ){0,2}(?:nicht|kein)|(?:keine?|will) .*mehr|(?:mochte|will) (?:\\S+ )?(?:nie|kein)|jamais|deteste|aime pas|plus (?:de|jamais)|veux plus|اكره|ابدا(?! من)|للابد|(?:شيل|احذف).*(?:البرنامج|الخطه)|(?:ما|لا) (?:احب|اريد|بدي|بحب)|مش عايز|مابي')
const AGAIN = re('(?:put|bring|add) .*back|(?:can|may|will|want to) (?:do )?.*again|back in|(?:fine|ok|okay|good) (?:\\S+ ){0,2}again|(?:kann|darf|will|mochte).*wieder|wieder (?:\\S+ )?(?:rein|einplan|aufnehmen|machen|dabei)|(?:peux|veux).*(?:de nouveau|a nouveau)|remet|reintegr|رجع|(?:اعاده|اعد|ارجاع).*(?:خط|برنامج)|(?:اقدر|بدي|اريد).*(?:من جديد|مره اخري)')
const NOT_NOW = re('(?:skip|without|no|not|leave out|drop|remove|take out|don t).*(?:today|now|this time|session|tonight)|^(?:skip|leave out|drop|remove|take out) |(?:heute|jetzt).*(?:kein|ohne|nicht|statt)|(?:kein|ohne|lass).*(?:heute|weg|raus|aus)|(?:pas|sans|enleve|retire|supprime).*(?:aujourd|seance|maintenant)|^(?:enleve|retire|supprime)|(?:بدون|لا|احذف|شيل|بلا).*(?:اليوم|الحصه|الان)|^(?:احذف|شيل)')
const WANT = re('(?:give|show|got|any|some|need|want|looking|suggest|recommend|what can|which (?:machine|exercise)|something|exercise|workout|move)|(?:gib|zeig|was kann|will was|ubung|welche maschin|welches gerat|brauch was|irgendwas|was fur|womit)|(?:donne|montre|quoi|exercice|quels?|truc|qu est|propose|cherche|machine|appareil)|(?:اعط|عط|ابي|ابغي|بدي|اريد|عايز|تمارين|تمرين|شي|شو|وريني|جهاز|ايش|حاجه)')
const QUESTION = /\?|؟/

/** Things that may go in or out of the sessions, said about a movement or machine by name. */
const LEISURE = re('mate|brother|sister|kumpel|bruder|schwester|trainingspartner|(?:mein|meine) freund|mon (?:frere|pote|ami)|ma soeur|match|spiel gestern|(?:ال)?ما?تش|مباراه|اخبارك|weather|wetter|meteo|membership|joke$|blague|witz')
/** Wants to be shown exercises, not to change the plan. */
const EXERCISES = re('exercis|(?:something|anything|stuff|shoulder|work ?out|moves?|machines?) .*(?:for|that)|(?:hard|easy|tough|good).* moves?(?: |$)|what (?:can|could) i|good for my|give me|hit me|show me|(?:any|which) .*machine|cardio (?:that|machine)|ubung|gerate?(?: |$)|maschine|irgendwas|was (?:fur|kann|geht|leises|richtig|schweres|leichtes|gutes)|gib mir|zeig|exercices?|exos?(?: |$)|(?:un |une )?(?:truc|cardio (?:silenc|sans|doux))|cherche|qu est ce que je|donne|propose|machines? (?:de|pour|cardio)|des abdos|تمارين|تمرين|(?:بدي|ابي|ابغي|عايز|اعطني|اريد) (?:شي|حاجه|كارديو|اجهزه)|وبدي|شو (?:بقدر|اقدر)|اجهزه|ايه ال')
/** Asks, even without a question mark. */
const ASKING = re('^(?:how|what|which|why|do|should|wie|was|warum|muss|comment|combien|faut|quel|pourquoi|كيف|كم|كام|قديش|هل|ليش|ليه|لماذا|ازاي)(?: |$)|(?:^| )(?:combien|c est quoi|comment|kann ich|why are|كم|كام|can i|darf ich|je peux|ينفع|ممكن|اقدر)(?: |$)|c est conseille')

function about(s: string, text: string): Order[] {
  const ids = namedIn(text).map((x) => x.replace('machine:', '')).filter(inSessions)
  if (!ids.length || QUESTION.test(text) || INSTEAD.test(s) || hurts(text)) return []
  const k = NOT_NOW.test(s) ? 'swap' : AGAIN.test(s) && !/never|(?:^| )(?:nie|niemals|kein\S*)(?: |$)|jamais|ابدا/.test(s) ? 'allow' : NEVER.test(s) ? 'never' : null
  return k ? ids.slice(0, 2).map((id) => ({ k, id })) : []
}
/** Orders about a movement, for the check of what the model wrote as well. */
export const aboutMoves = (text: string): Order[] => about(plain(text), text)

const muscleIn = (s: string): Where | undefined => {
  // a part that hurts is spared, not trained: "my shoulder hurts, what can I do for my chest"
  const all = MUSCLE.filter(([, r]) => r.test(s)).map(([m]) => m)
  const parts = partsIn(s)
  if (!(hurts(s) || /dodgy|with my|bother|trotz|malgre|مع/.test(s)) || all.length < 2) return all[0]
  const PARTS: Record<string, readonly Where[]> = { shoulder: ['shoulders', 'front_delts', 'side_delts', 'rear_delts'], back: ['back', 'lower_back', 'mid_back'], neck: ['neck'], hip: ['hip_flexors'] }
  return all.find((m) => !parts.some((p) => PARTS[p]?.includes(m))) ?? all[0]
}

/** Every sentence gets a reading; the ones nothing fits get `other`. */
export function guess(text: string, last?: string): Query {
  const s = plain(text).replace(/[.!,;:]+(?= |$)/g, ' ').replace(/\s+/g, ' ').trim()
  const told = listen(text)
  const [of, and] = meant(text, last)
  const pills = substancesIn(text)
  const named = namedIn(text)
  // a machine for the abs is not what "some ab exercises" names
  const loose = named.filter((x) => !VAGUE.has(x))
  const topic = (): Topic | undefined => TOPICS.find((t) => TOPIC[t].test(s)) && ORDER.find((t) => TOPIC[t].test(s))
  const mine = (): Mine | undefined => MINES.find(([, r]) => r.test(s))?.[0]
  const skill = SKILL_WORDS.find(([, r]) => r.test(s))?.[0]
  const orders = about(s, text)
  if (LEISURE.test(s) && !told.length) return { ask: 'other' }
  if (orders.length) return { do: orders.map((o) => `${o.k} ${(o as { id: string }).id.replaceAll('_', ' ')}`) }

  if (of && and && COMPARE.test(s) && named.length >= 2 && !INSTEAD.test(s)) return { ask: 'compare', of, and }
  const muscle = muscleIn(s)
  const wants = EXERCISES.test(s) && !told.some((w) => ['minutes_today', 'place', 'tired', 'rest', 'days', 'weight', 'havenot'].includes(w.k) && !NOTHING.test(s) && !gearIn(text).length)
  if (wants && !INSTEAD.test(s) && (/cardio|kardio|ausdauer|كارديو/.test(s) || (muscle && !loose.length))) return find(s, text, muscle)
  // salt, coffee, omega 3: asked about, not left out of the meals
  if (pills.length && !INSTEAD.test(s) && !m_food.test(s) && told.every((w) => ['avoid', 'aim', 'focus', 'tired'].includes(w.k)) && !told.some((w) => w.k === 'avoid' && /allerg|unvertrag|intoler|حساسيه/.test(s)) && !(pills.length === 1 && pills[0] === 'protein_powder' && TOPIC.protein.test(s) && !/shake|powder|pulver|whey|poudre|مسحوق|باودر/.test(s)) && !(/enough|genug|assez|يكفي|كفايه|lack|fehl|manqu|ناقص/.test(s) && !/take|nehm|prend|(?:ا|ب)خذ/.test(s))) return { ask: 'substance', of: pills[0] }
  const joint = partsIn(text)[0]
  if (of && joint && loose.length && !INSTEAD.test(s) && JOINTS_ASK.test(s) && ASKING.test(s) && !MUSCLES_ASK.test(s)) return { ask: 'joints', of }
  if (skill && WAY.test(s) && !EASIER.test(s) && !HARDER.test(s) && !JOINTS_STRONG.test(s)) return { ask: 'way', of: skill }
  if (of) {
    const part = partsIn(text)[0]
    if (INSTEAD.test(s)) return { ask: 'instead', of, ...(part ? { spare: partsIn(text) } : {}), ...(saysOnly(text) && gearIn(text).length ? { with: gearIn(text) } : {}) }
    if (HARDER.test(s) && !/too hard|zu schwer|trop dur/.test(s)) return { ask: 'harder', of }
    if (TOPIC.breathing.test(s)) return { ask: 'how', of }
    if (part && JOINTS_ASK.test(s)) return { ask: 'joints', of }
    if (NEEDS_STRONG.test(s) && !/zu schwer|too hard/.test(s)) return { ask: 'needs', of }
    if (EASIER.test(s) && !NEEDS_STRONG.test(s)) return { ask: 'easier', of }
    if (JOINTS_STRONG.test(s)) return { ask: 'joints', of }
    if (NEEDS.test(s)) return { ask: 'needs', of }
    if (MINES[1][1].test(s)) return { ask: 'mine', what: 'why' }
    if (MUSCLES_ASK.test(s) && !/wrong|mistake|fehler|achten|erreur|(?:how|wie|comment|كيف)(?: |$)/.test(s)) return { ask: 'muscles', of }
    if (!told.length) return { ask: 'how', of }
  }
  const t = topic()
  if (told.length && !QUESTION.test(text) && !(muscle && WANT_STRONG.test(s)) && !(t && ASKING.test(s))) return { do: [] }
  if (t && !(t === 'water' && pills.length)) {
    const m = mine()
    // "how much protein is left today" is about the own numbers
    if (!(m === 'food' && /still|left|today|heute|noch|reste|encore|aujourd|اليوم|باقي|لسا/.test(s)) && !(m === 'last' || m === 'goal')) return { ask: 'topic', topic: t }
  }
  const m = mine()
  if (pills.length && !(m === 'vitamins' && /enough|genug|assez|يكفي|كفايه|lack|fehl|manqu|ناقص/.test(s))) return { ask: 'substance', of: pills[0] }
  if (m === 'why' || m === 'last' || m === 'goal' || m === 'vitamins') return { ask: 'mine', what: m }
  if (muscle && !(m === 'today' && !WANT.test(s))) return find(s, text, muscle)
  if (/cardio|kardio|ausdauer|كارديو/.test(s) && WANT.test(s) && !m) return { ask: 'find', kind: 'cardio', ...(QUIETLY.test(s) ? { quiet: true } : {}) }
  if (m) return { ask: 'mine', what: m }
  if (gearIn(text).length && WANT.test(s)) return { ask: 'find', with: gearIn(text) }
  if ((partsIn(text).length && WANT.test(s)) || (NOTHING.test(s) && WANT.test(s))) return { ask: 'find', ...(partsIn(text).length ? { spare: partsIn(text) } : { with: [] }) }
  if (EXERCISES.test(s) && /exercis|ubung|exercice|تمارين/.test(s)) return { ask: 'find' }
  return { ask: 'other' }
}
const VAGUE = new Set(['ab_crunch_machine', 'functional_training_rig', 'triceps_extension_machine', 'machine:functional_training_rig', 'biceps_curl_machine', 'dumbbell', 'machine:dumbbell', 'machine:resistance_band', 'machine:pull_up_bar', 'pull_up_bar', 'lateral_raise_machine', 'machine:gymnastic_rings'])
function find(s: string, text: string, muscle: Where | undefined): Query {
  const cardio = /cardio|kardio|ausdauer|كارديو/.test(s)
  return { ask: 'find', ...(muscle && !cardio ? { muscle } : {}), ...(cardio ? { kind: 'cardio' as const } : {}), ...(gearIn(text).length || NOTHING.test(s) ? { with: gearIn(text) } : {}), ...(QUIETLY.test(s) ? { quiet: true as const } : {}) }
}
const m_food = re('(?:left|today|heute|noch|reste|aujourd|باقي|اليوم).*(?:calor|kalor|سعر)')
const QUIETLY = re('jump|تنطيط|quiet|neighbo|noise|wake|spring(?!seil)|leise|nachbar|saut|bruit|voisin|reveil|قفز|نط|جيران|هدوء|ازعاج')
const JOINTS_STRONG = re('joints?(?: |$)|bad for|gelenk|schlecht fur|mauvais pour|articulation|مفاصل|مفصل|مضر')
const NEEDS_STRONG = re('do (?:i|you) need|brauch|benotig|besoin|احتاج|يحتاج')
const WANT_STRONG = re('what can|give me|any |which|was kann|gib mir|welche|zeig|quoi|donne|quel|شو|ايش|اعط|عط')
/** Narrow topics before wide ones. */
const ORDER: readonly Topic[] = ['ill', 'before_training', 'after_training', 'heart_zones', 'rest_between_sets', 'how_many_reps', 'cardio_amount', 'soreness', 'warm_up', 'stretching', 'breathing', 'sleep', 'water', 'protein', 'calories', 'how_often', 'losing_fat', 'building_muscle']
