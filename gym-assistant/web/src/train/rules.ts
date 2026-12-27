/**
 * Understanding without the language model: key words in four languages. Used in two ways:
 *  - `alarm`: always, next to the model, so that a warning sign never depends on it alone;
 *  - `byRules`: instead of the model where it cannot run.
 */
import type { Action, Asked } from './actions'
import type { BodyPart } from './machines'

/** Arabic is written with and without hamza and vowels; German and French with and without accents. */
export function plain(text: string): string {
  return ` ${text
    .toLowerCase()
    .replace(/[٠-٩]/g, (d) => String(d.charCodeAt(0) - 0x660)).replace(/٫/g, '.')
    .replace(/ß/g, 'ss').replace(/œ/g, 'oe').replace(/æ/g, 'ae')
    .normalize('NFD').replace(/[\u0300-\u036f\u064b-\u065f\u0670\u0640]/g, '').normalize('NFC')
    .replace(/[أإآٱ]/g, 'ا').replace(/ى/g, 'ي').replace(/ة/g, 'ه').replace(/ؤ/g, 'و').replace(/ئ/g, 'ي')
    .replace(/(\d)[,.](\d)/g, '$1#$2')
    .replace(/['’`]/g, ' ')
    .replace(/[^\p{L}\p{N}#+\s-]/gu, ' ')
    .replace(/#/g, '.')
    .replace(/\s+/g, ' ')
    .trim()} `
}

const any = (...parts: string[]): RegExp => new RegExp(parts.join('|'), 'u')

const UNWELL = any(
  // en
  'dizz', ' faint', 'light ?headed', 'pass(ing|ed)? out( |$)', 'black(ing|ed)? out', 'nause', 'throw(ing)? up', 'vomit', 'puke', 'heart (is )?(rac|pound|flutter|skip)', 'palpitation',
  '(chest|heart) (\\w+ ){0,3}(pain|hurt|tight|pressure|heavy|ache|stab)', '(pain|pressure|tightness|tight|stabbing) (\\w+ ){0,3}(chest|heart)', '(can( ?not| ?t)|cant|hard to|trouble) (\\w+ )?(breath|breathe|breathing)', '( feel| feeling| m| im) (\\w+ )?(sick|unwell|ill)( |$)(?!of)', 'room (is )?spinning', 'seeing (stars|spots|double)', 'collaps', '(everythings?|head|world|gym|room|floor)( \\w+){0,2} (spinning|swimming|swaying|tilting)', '(cold|clammy) sweat', 'clammy', '(gone|going|look|turned|white) (\\w+ )?(pale|as a sheet)', '(vision|sight|eyes)( \\w+){0,3} (black|dark|blur|tunnel|fad)', 'tunnel vision', 'everything( \\w+){0,2} (black|dark)', 'woozy', 'queasy', '( feel| feeling| m| im| legs)( \\w+){0,2} wobbly', 'short of breath', 'can( ?not|t| t) (get|catch)( \\w+){0,2} (air|breath)', 'not getting (\\w+ )?air', 'suffocat', 'chok(e|ing)', '(numb|tingl)\\w*( \\w+){0,4} (arm|face|jaw|side)', '(arm|face|jaw)( \\w+){0,4} (numb|tingl|droop)', 'blood sugar|hypo( |$)', 'heart (attack|\\w+ (racing|pounding|skipping|fluttering))', 'about to (drop|pass|faint|be sick)', 'something (is |s )?(really |badly )?wrong with me', 'need (a |an )?(doctor|ambulance)',
  // de
  'schwindel', 'schwindlig', 'schwummrig', 'ohnmacht', 'ohnmachtig', 'umkipp', 'umfall', 'kipp(e)? (gleich )?um', 'schwarz vor', 'sternchen', 'mir (ist|is|wird) (\\w+ ){0,3}(schlecht|ubel|kotzubel|flau|komisch|kalt)', 'ubergeben', 'kotzen', 'kreislauf', '(brust|herz) (\\w+ ){0,3}(schmerz|weh|druck|eng|sticht|sticht|rast|stolper)', 'brustschmerz', 'herzrasen', 'herzstech', 'herzstolper', '(druck|stechen|stiche|schmerzen|enge) (\\w+ ){0,3}(brust|herz)', '(kriege?|krieg|bekomme?|bekomm) (\\w+ ){0,3}(keine|kaum|schlecht) (\\w+ )?luft', 'atemnot', 'luft weg', '(alles|kopf|raum|boden)( \\w+){0,2} (dreht|schwankt|verschwimmt)', 'dreht sich( \\w+){0,2}( alles| kopf|$| )', 'kalt(er|en)? schweiss', 'kaltschweiss', 'kreidebleich', '(bin|werde|werd) (\\w+ ){0,2}(blass|bleich)', '(wird|wurde|ist|werden) (mir )?(\\w+ ){0,3}schwarz', 'tunnelblick', 'sehe (\\w+ ){0,2}(verschwommen|doppelt|schwarz|punkte|flecken)', 'flimmer', 'wackelige? (beine|knie)', 'klapp(e|s)? (\\w+ ){0,3}zusammen', 'zusammenbrech', 'zusammenklapp', '(krieg|bekomm)e?( \\w+){0,3} luft (nicht|kaum)', 'nicht (mehr )?atmen', 'erstick(e|en)( |$)', 'ringe? nach luft', '(arm|gesicht|kiefer|hand)( \\w+){0,4} (taub|kribbel)', '(taub|kribbel)\\w*( \\w+){0,4} (arm|gesicht|kiefer)', 'unterzucker', 'zucker (ist )?(\\w+ )?(unten|niedrig|im keller)', 'herz( \\w+){0,4} (klopf|hammer|rast|aus|spinnt|komisch|unregel)', 'herzinfarkt', 'speiubel', 'ist (\\w+ ){0,2}(ubel|schummrig|blumerant|mulmig)', 'brauch(e)? (\\w+ )?(arzt|notarzt|krankenwagen)', 'fuhl(e)? mich (\\w+ ){0,2}(schlecht|unwohl|nicht gut|elend)',
  // fr
  'vertige', 'tete (me |qui )?tourne', 'etourdi', 'evanou', 'malaise', 'tomber dans les pommes', 'tourne de l oeil', 'nausee', 'vomir', 'gerber', 'envie de vomir', '(mal|douleur|pression|serre|oppress|point|pique) (\\w+ ){0,3}(poitrine|coeur|thorax|torse)', '(poitrine|coeur|thorax) (\\w+ ){0,3}(serre|mal|fait mal|oppress|bat|s emballe|lourd)', 'coeur (\\w+ )?s emballe', 'palpitation', '(peux|arrive|peine|mal) (\\w+ ){0,3}respirer', 'du mal a respirer', 'arrive (pas|plus) a respirer', 'plus (de |mon )?(air|souffle)', 'voile noir', 'sueurs? froides?', '(suis|deviens|tout|toute) (\\w+ )?(pale|blanc comme|blanche comme|livide)', '(tout|ca|salle|sol)( \\w+){0,2} (tourne|tangue)', 'la tete qui', 'coeur (au bord|sur le bord)', 'ecoeure', '(vue|yeux|vision)( \\w+){0,4} (noir|trouble|brouill|flou)', 'trou noir', 'tete legere', 'tomber (dans|par terre|a terre)', 'suffoque', 'etouffe', 'manque d air', 'essouffle(e)? (\\w+ )?anormal', '(bras|visage|machoire)( \\w+){0,4} (engourdi|fourmi|paralys)', '(engourdi|fourmi)\\w*( \\w+){0,4} (bras|visage|machoire)', 'hypo( |glyc|$)', 'coeur( \\w+){0,5} (vite|vitesse|fort|bizarre|rate|lache|chamade|explose)', 'crise cardiaque', 'syncope', 'perdre connaissance', '(besoin d un|appelle\\w*( \\w+)?) (medecin|ambulance|secours|samu)', 'vois (\\w+ )?(noir|trouble|flou|des etoiles)', 'me sens (\\w+ ){0,2}(mal|pas bien|bizarre|faible)', 'je (vais )?tombe',
  // ar
  'دوخ', 'دايخ', 'دوار', 'مغمي', 'اغماء', 'يغمي', 'غميان', 'اغمي', 'غثيان', 'استفرغ', 'اتقيا', 'اتقيء', 'ترجيع', 'ارجع (?!\\d|كيلو)', 'لعيان', 'لاعيه', '(صدري|قلبي|الصدر|القلب)( \\p{L}+){0,3} (يولمني|بيوجعني|يوجعني|كيضرني|ضغط|ضيق|يخفق|بيدق|يدق|مقبوض|الم|وجع|بسرعه)', '(الم|وجع|ضغط|ضيق|ضيقه|نغزه|نغزات|حريق)( \\p{L}+){0,2} (في |ب|ف)?(صدري|قلبي|الصدر|القلب|بصدري|بقلبي|فصدري|فقلبي)', 'ضيق (في )?(ال)?تنفس', '(مش|ما|لا|مو|مب)( \\p{L}+){0,2} (اتنفس|التنفس|نتنفس)', 'نفسي (مقطوع|انقطع|ضايق)', 'اسود( \\p{L}+)? (قدام|امام)', 'الدنيا (بتلف|تدور|كتدور|تلف|سودا)', 'راسي (يدور|بيلف|كيدور|يلف)', 'رح (اوقع|اطيح)', 'هبوط', 'عرق( \\p{L}+)? بارد', 'عرق بارد', 'بعرق بارد', '(الدنيا|عيني|عيوني|نظري)( \\p{L}+){0,3} (سود|تسود|بتسود|اسود|ظلم|اظلم|بتظلم|زغلل|بتزغلل|مغبش|مغوش)', '(سود|اسود|ظلم|زغلل)\\p{L}*( \\p{L}+){0,3} (عيني|عيوني|بعيني|بعيوني|الدنيا)', 'زغلل', 'الدنيا( \\p{L}+){0,2} (تلف|بتلف|تدور|بتدور|تفتل|بتفتل)', 'بفتل', 'اختناق', 'اختنق', 'مخنوق', 'بختنق', 'كنتخنق', 'نتخنق', 'انكتم', 'نفسي (يضيق|بيضيق|ضاق|مكتوم|كاتم)', 'لايع', 'لوعه', 'تلوع', 'قرفان نفسي', 'نفسي (غامه|غامت|لايعه|بتلوع|قالبه)', 'بطني قالبه', 'مغثوث', 'غامم', 'هستفرغ', 'بستفرغ', 'ابي ارجع', 'بدي ارجع', 'نتقيا', 'نرد', '(ذراعي|يدي|ايدي|دراعي|وجهي|فكي)( \\p{L}+){0,3} (تنمل|منمل|منمله|بتنمل|خدران|خدرانه|مخدره)', '(ذراعي|يدي|ايدي|ايديا|ايديي|دراعي|وجهي|وشي|فكي|رجلي)( \\p{L}+){0,3} (نملت|نملانه|منمله|مخدره|تخدرت|خدرت|مشلول)', '(نملت|خدرت|تخدرت)( \\p{L}+){0,2} (ذراعي|يدي|ايدي|دراعي|وجهي)', '(مش|ما|مو) (حاسس|حاسه|حاس|بحس|احس) (ب|في )(ايدي|يدي|ذراعي|دراعي|وجهي|وشي)', 'تنميل( \\p{L}+){0,2} (ذراعي|يدي|ايدي|وجهي)', '(السكر|سكري)( \\p{L}+){0,2} (نازل|نزل|هابط|واطي|طايح)', 'قلبي( \\p{L}+){0,3} (سريع|بسرعه|يرقع|يرفرف|بيرفرف|هيقف|حيوقف|يوقف|كيضرب|يضرب|بيخبط)', 'جلطه', 'ازمه قلبيه', '(طبيب|دكتور|اسعاف)( \\p{L}+)? (بسرعه|ضروري|حالا)', 'لون( \\p{L}+)? (اصفر|مخطوف)', 'وجهي اصفر', '(حاسس|حاسه|حاس) (\\p{L}+ ){0,2}(ساقع|هقع|بقع|اطيح)', 'هقع من طولي',
)
const UNWELL_OVER = any('(not|no longer|isn t|don t feel) (\\w+ )?(dizzy|sick|nause)', '(dizz|nause)\\w* (is |has )?(gone|passed|over)', 'nicht (mehr )?(schwindlig|schlecht)', 'schwindel (ist )?(weg|vorbei)', '(plus|pas) (de |le |mal a )?(vertige|la tete)', 'ما عاد( \\p{L}+)? (دايخ|دوخ)', '(راحت|راح|ذهب|اختفت|زالت) (الدوخه|الدوار)', 'my (mate|friend|buddy)|mein (kumpel|freund)|mon (pote|ami)|صديقي|صاحبي')

const PART: ReadonlyArray<[BodyPart, RegExp]> = [
  ['knee', any('knee', 'knie', 'genou', 'رکب', 'ركب')],
  ['shoulder', any('shoulder', 'schulter', 'epaule', 'كتف', 'كتاف')],
  ['elbow', any('elbow', 'ell(en)?bogen', 'coude', 'كوع', 'مرفق')],
  ['wrist', any('wrist', 'handgelenk', 'poignet', 'معصم', 'رسغ')],
  ['neck', any(' neck', 'nacken', ' hals', 'genick', 'nuque', ' cou ', 'cervical', 'رقب', 'عنق')],
  ['hip', any(' hip', 'hufte', 'huft', 'hanche', ' ورك', 'الورك', 'حوض', 'وركي')],
  ['ankle', any('ankle', 'knochel', 'sprunggelenk', 'fussgelenk', 'cheville', 'كاحل')],
  ['back', any(' back(?! (off|to|up|down|in|on)) ', ' spine', 'rucken', 'kreuz ', 'ruckenschmerz', 'wirbel', 'hexenschuss', ' dos ', 'lombaire', 'lumbago', 'ظهر', 'فقرات')],
]
const HURTS = any('hurt', ' pain', 'painful', 'sore ', 'aching', ' ache', ' ow ', 'ouch', 'injur', 'pulled (a|my|something)', 'twinge', 'stabbing', 'tweak', 'twisted', 'killing me', 'clicking', 'popped', 'strained',
  'schmerz', ' weh', 'sticht', 'stechen', 'zwickt', 'zieht (es )?(im|in)', 'gezerrt', 'zerrung', 'verletz', 'autsch', ' aua', 'zwackt', 'knackt',
  ' mal ', 'douleur', 'douloureu', 'blesse', ' aie', 'coince', 'pique', 'elance', 'lache', 'tire dans', 'craque',
  'يولم', 'تولم', 'الم ', 'وجع', 'يوجع', 'توجع', 'بيوجع', 'بتوجع', 'كيضر', 'كتضر', 'يعور', 'تعور', 'اصاب', 'شد عضلي', 'مزق', 'طقطق')
const NOT_ANY_MORE = any('(doesn t|not|no longer|stopped|isn t|no) (\\w+ )?(hurt|pain|sore)', 'pain (is )?(gone|over|better)', 'nicht mehr weh', 'kein(e)? schmerz', 'tut (nicht|nix) (mehr )?weh', 'schmerz(en)? (ist |sind )?weg', '(plus|pas) (de |du tout )?(mal|douleur)', 'plus mal', 'pas mal', 'لا (ي|ت)ولم', 'ما عاد', 'راح (الوجع|الالم)', 'اختفي', 'مش بيوجع')

/** Warning signs that count whatever the model says. */
export function alarm(text: string): 'unwell' | BodyPart | null {
  const s = plain(text)
  if (UNWELL.test(s) && !UNWELL_OVER.test(s)) return 'unwell'
  if (HURTS.test(s) && !NOT_ANY_MORE.test(s)) for (const [part, re] of PART) if (re.test(s)) return part
  return null
}

const NUMBER = /(?:^|\s)([+-]?\d{1,3}(?:\.\d{1,2})?)(?=\D)/u
const KG = any('kilo', ' kg', ' ks ', 'pfund', 'pound', ' lb', 'livre', 'كيلو', 'كجم', 'كغ')
const MORE = any('more', 'add', 'extra', 'up by', 'plus', 'increase', 'mehr', 'drauf', 'erhoh', 'hoch', 'ajoute', 'rajoute', 'augmente', 'monte', 'زيد', 'زود', 'اضف', 'اكثر', 'اكتر')
const LESS = any('less', 'take (off|away)', 'drop', 'lower', 'minus', 'down by', 'reduce', 'weniger', 'runter', 'reduzier', 'leichter', 'moins', 'enleve', 'baisse', 'retire', 'descends', 'نقص', 'اقل', 'خفف', 'شيل', 'انقص')

const SIMPLE: ReadonlyArray<[Action, RegExp]> = [
  [{ do: 'swap', why: 'taken' }, any('taken', 'occupied', 'someone (is|s)', 'somebody', 'in use', 'busy', 'broken', 'out of order', 'don t have (that|this)', 'besetzt', 'belegt', 'kaputt', 'defekt', 'jemand', 'einer drauf', 'gibt( ?s| es) (hier )?nicht', 'occupe', 'quelqu un', 'en panne', 'cassee?', 'hors service', 'مشغول', 'محجوز', 'خربان', 'معطل', 'مكسور', 'واحد (قاعد|جالس|عليه)', 'في حد')],
  [{ do: 'restSkip' }, any('(skip|no|enough) (\\w+ )?(rest|break)', 'done resting', 'next set', 'keine pause', 'ohne pause', 'pause (uberspring|weg|vorbei|reicht)', 'genug pause', 'nachster satz', 'pas de (pause|repos)', 'sans pause', 'passe la pause', 'fini (la )?(pause|repos)', 'serie suivante', '(بدون|بلا|من غير|يكفي|تخطي|خلصت) (ال)?(راحه|استراحه)')],
  [{ do: 'restMore' }, any('(more|longer) (\\w+ )?(rest|break|time)', 'rest (a bit |a little )?longer', 'not ready yet', 'langere pause', 'mehr pause', 'pause (langer|verlang)', 'noch (nicht|ein bisschen|n bisschen|ne pause)', 'plus de (repos|pause|temps)', 'pas encore pret', 'repos plus long', 'راحه (اطول|اكثر|اكتر)', 'وقت اكثر', 'لسه (مش|ما)')],
  [{ do: 'stop' }, any('(end|stop|finish|quit) (the |my |this )?(workout|training|session|everything)', 'i m done( for today)?', 'going home', 'call it a day', 'training (beenden|abbrechen|vorbei)', 'schluss', 'feierabend', 'hor(e)? auf', 'aufhoren', 'arrete (tout|la seance|l entrainement)', 'j arrete', 'fini pour aujourd', 'je rentre', 'انهي? (التمرين|التدريب|الحصه)', 'خلاص (كفايه|لليوم)', 'اوقف (التمرين|التدريب|كل)', 'يكفي (لليوم|اليوم)')],
  [{ do: 'skip' }, any('skip', 'leave (this|it) out', 'next (exercise|machine|one)', 'uberspring', 'auslassen', 'weglassen', 'nachste (ubung|gerat|maschine)', 'saute', 'passe (cet|celui|a la suite|au suivant)', 'exercice suivant', 'تخط', 'التمرين (التالي|اللي بعده|الي بعده)', 'فوت')],
  [{ do: 'swap', why: 'other' }, any('(another|other|different|else) ?(machine|exercise|one)?', 'instead', 'swap', 'replace', 'don t like', 'was anderes', 'andere(s|n)? (gerat|maschine|ubung)', 'tausch', 'ersatz', 'mag ich nicht', 'autre (machine|exercice|chose)', 'remplace', 'j aime pas', '(جهاز|تمرين|شي|حاجه) (اخر|تاني|ثاني|غيره)', 'بدل', 'غير الجهاز')],
  [{ do: 'ask', about: 'muscles' }, any('(what|which) (\\w+ )?muscle', 'what does (this|it) (work|train|hit)', 'welche[rn]? muskel', 'was trainiert', 'quel(s)? muscle', 'travaille quoi', '(اي|ايش|شو|ما|شنو) (هي )?(ال)?عضل')],
  [{ do: 'ask', about: 'left' }, any('how (many|much|long) (\\w+ ){0,3}(left|more|to go|remaining)', 'wie (viele?|lange) (\\w+ )?noch', 'combien (\\w+ ){0,3}(reste|encore)', 'il reste combien', 'كم (باقي|بقي|باقى|بقى)', 'باقي كم', 'شحال (باقي|بقا)')],
  [{ do: 'ask', about: 'weight' }, any('(how much|what|which) weight', 'how (heavy|many kilos)', 'welches gewicht', 'wie ?viel (gewicht|kilo)', 'wie schwer', 'quel poids', 'combien de (kilos|poids)', '(كم|اي|شحال) (وزن|كيلو|الوزن)')],
  [{ do: 'ask', about: 'why' }, any(' why ', 'warum', 'wieso', 'weshalb', 'pourquoi', 'لماذا', ' ليش ', ' ليه ', 'علاش')],
  [{ do: 'ask', about: 'setup' }, any('seat', 'set (this|it) up', 'adjust', 'where (do|should) (\\w+ ){0,2}(feet|foot|hands)', 'sitz', 'einstell', 'wohin mit', 'siege', 'regle', 'ou (je )?mets', 'مقعد', 'الكرسي', 'اضبط', 'اين اضع', 'وين احط')],
  [{ do: 'ask', about: 'form' }, any('how (do|should) i', 'am i doing', 'correct(ly)?', 'breath', 'wie (geht|mach|muss|soll)', 'richtig so', 'mach ich das richtig', 'atmen', 'comment (on|je|faire|ca)', 'je fais bien', 'respire', 'كيف', 'ازاي', 'كيفاش', 'اتنفس')],
  [{ do: 'slower' }, any('slow', 'too fast', 'langsam', 'zu schnell', 'ralenti', 'lentement', 'trop vite', 'moins vite', 'ابط', 'بشويش', 'شوي شوي', 'سريع (جدا|اوي|بزاف)', 'بسرعه كتير')],
  [{ do: 'faster' }, any('fast(er)?', 'speed up', 'too slow', 'quick', 'schneller', 'zu langsam', 'accelere', 'plus vite', 'trop lent', 'اسرع', 'سرع')],
  [{ do: 'easier' }, any('(?<!not )too (heavy|hard|much)', 'light(er)?( |$)', 'can t (do|lift|finish)', 'no more', 'easier', '(?<!nicht )zu (schwer|hart|viel)', 'leichter', 'schaff(e)? (ich )?(das )?nicht', 'kann nicht mehr', '(?<!pas )trop (lourd|dur|difficile)', 'plus leger', 'j en peux plus', 'arrive (pas|plus)', '(?<!مش |مو |ليس )(ثقيل|تقيل|صعب)', 'اخف', 'ما اقدر', 'مش قادر')],
  [{ do: 'harder' }, any('(too|so|really) (light|easy)', 'heavier', 'harder', 'more weight', 'zu (leicht|einfach)', 'schwerer', 'mehr gewicht', 'trop (facile|leger)', 'plus lourd', 'plus de poids', 'خفيف', 'سهل', 'اثقل', 'اتقل')],
  [{ do: 'tired' }, any('tired', 'exhausted', 'knackered', 'mude', 'erschopft', 'kaputt heute', 'fertig heute', 'fatigue', 'creve', 'epuise', 'تعبان', 'مرهق', 'متعب', 'عيان')],
  [{ do: 'pause' }, any('pause', 'wait', 'hold on', 'one (moment|sec)', 'warte', 'moment', 'sekunde', 'attends', 'attendez', 'une seconde', 'minute papillon', 'استن', 'انتظر', 'لحظه', 'دقيقه بس', 'وقف')],
  [{ do: 'repeat' }, any('repeat', 'say (that|it) again', 'what did you say', 'pardon', 'wiederhol', 'nochmal bitte', 'wie bitte', 'was hast du gesagt', 'repete', 't as dit quoi', 'comment ca', 'اعد', 'عيد', 'ماذا قلت', 'ايش قلت', 'شو قلت')],
  [{ do: 'good' }, any('just right', 'perfect', 'good', 'fine', 'great', 'spot on', 'genau richtig', 'perfekt', 'passt', ' gut ', 'super', 'parfait', 'nickel', 'tres bien', 'impec', 'مناسب', 'تمام', 'ممتاز', 'مزيان', 'كويس')],
  [{ do: 'resume' }, any('ready', 'let s go', 'go on', 'continue', 'carry on', 'start', 'weiter', 'los', 'bereit', 'fertig', 'on y va', 'c est parti', 'pret', 'continue', 'reprend', 'يلا', 'جاهز', 'نكمل', 'لنبدا', 'كمل', 'واجد')],
  [{ do: 'yes' }, any('^ (yes|yeah|yep|yup|sure|ok|okay|ja|jo|jep|klar|gerne|oui|ouais|d accord|vas y|نعم|ايوه|اه|اي|موافق|اوكي|واه)( |$)')],
  [{ do: 'no' }, any('^ (no|nope|nah|nein|ne|nee|non|nan|لا|لاء|لأ)( |$)')],
]

const UNIT_REPS = any('rep', 'times', 'wiederholung', 'mal ', 'fois', 'مرات', 'مره', 'تكرار', 'عدات', 'عده')
const UNIT_SETS = any(' sets? ', 'satz', 'satze', 'serie', 'مجموع', 'جولات')
const UNIT_MIN = any('min', 'دقيقه', 'دقايق', 'دقائق')
const UNIT_SEC = any(' sec', 'second', 'sekund', 'ثاني', 'ثواني')
const RESTING = any('rest', 'break', 'pause', 'repos', 'recup', 'راحه', 'استراحه', 'ارتاح')

const COUNTED: ReadonlyArray<readonly [number, RegExp]> = [
  [15, any('lots', 'loads', 'many', 'endless', 'forever', 'tons', 'viele', 'ewig', 'locker', 'beaucoup', 'plein', 'encore longtemps', 'كثير', 'اكثر بكثير')],
  [0, any(' none ', ' zero ', ' nothing ', ' not one ', ' no more ', ' keine', ' null ', ' nichts', ' aucune? ', ' rien ', ' plus une ', ' zero ', 'ولا واحد', ' صفر ', 'ولا تكرار', 'لا شي')],
  [1, any(' (one|eine?r?s?|une?) ', 'واحد')], [2, any(' (two|zwei|deux|a couple|ein paar) ', 'اثنان', 'اثنين', 'تكرارين')], [3, any(' (three|drei|trois) ', 'ثلاث')], [4, any(' (four|vier|quatre) ', 'اربع')],
  [5, any(' (five|fuenf|funf|cinq) ', 'خمس')], [6, any(' (six|sechs) ', ' ست')], [7, any(' (seven|sieben|sept) ', 'سبع')], [8, any(' (eight|acht|huit) ', 'ثمان')], [9, any(' (nine|neun|neuf) ', 'تسع')], [10, any(' (ten|zehn|dix) ', 'عشر')],
]
/** The answer to "How many more could you have done?"; null when the sentence is about something else. */
export function howManyMore(text: string): number | null {
  const s = plain(text)
  // Longer sentences are about more than a number, and a weight is not a count.
  if (s.trim().split(' ').length > 7 || KG.test(s) || UNIT_MIN.test(s) || UNIT_SEC.test(s) || UNIT_SETS.test(s)) return null
  const digits = [...s.matchAll(/\d+/g)].map((m) => Number(m[0])).filter((n) => n <= 30)
  if (digits.length) return digits.reduce((a, b) => a + b, 0) / digits.length
  // "Two or three": the lower one is nearer the truth for the weight.
  // "One" is a count on its own ("maybe one more"), and hardly ever in "this one is taken".
  const words = s.trim().split(' ').length
  const said = COUNTED.filter(([n, re]) => (n !== 1 || words <= 3) && re.test(s)).map(([n]) => n)
  return said.length ? (said.includes(15) ? 15 : Math.min(...said)) : null
}

/** The best a list of key words can do. One action, sometimes two. */
export function byRules(text: string, asked: Asked = 'none'): Action[] {
  const warning = alarm(text)
  if (warning === 'unwell') return [{ do: 'unwell' }]
  const s = plain(text)
  const found: Action[] = warning ? [{ do: 'pain', part: warning }] : []

  const n = Number(NUMBER.exec(s)?.[1])
  if (Number.isFinite(n) && NUMBER.test(s)) {
    if (UNIT_MIN.test(s)) return [...found, RESTING.test(s) ? { do: 'rest', n: Math.round(n * 60) } : { do: 'time', n: Math.round(n) }]
    if (UNIT_SEC.test(s)) return [...found, { do: 'rest', n: Math.round(n) }]
    if (KG.test(s)) return [...found, LESS.test(s) ? { do: 'weightBy', n: -Math.abs(n) } : MORE.test(s) ? { do: 'weightBy', n: Math.abs(n) } : { do: 'weight', n }]
    if (UNIT_SETS.test(s)) return [...found, { do: 'sets', n: Math.round(n) }]
    if (UNIT_REPS.test(s)) return [...found, { do: 'reps', n: Math.round(n) }]
    if (asked === 'weight') return [...found, { do: 'weight', n }]
    if (asked === 'reps' || asked === 'more' || asked === 'effort') return [...found, { do: 'reps', n: Math.round(n) }]
  }
  for (const [action, re] of SIMPLE) if (re.test(s)) { found.push(action); break }
  return found.length ? found : [{ do: 'none' }]
}
