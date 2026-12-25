/**
 * Two kinds of words that are said as they stand. `heavy`: somebody is not well in their mind, or
 * eats in a way that harms them; no model answers that. `small`: hello, thanks and the like, for
 * phones without the bigger model.
 */
import type { Lang } from '../contracts/catalogue'
import { plain } from '../person/tell'

const DARK = /nothing matters|no point (?:in )?(?:living|any ?more|to live)|want to die|wanna die|kill (?:my ?self|me)|end (?:it all|my life)|suicid|hurt(?:ing)? myself|self harm|hate my (?:life|self|body)|(?:feel|i m|am) (?:so |just |completely )?hopeless|don t want to (?:live|be here)|depress(?:ed|ion)|alles (?:ist )?(?:sinnlos|egal)|nichts (?:hat )?(?:mehr )?(?:einen )?sinn|will (?:nicht mehr leben|sterben)|nicht mehr leben|umbringen|selbstmord|suizid|ritze mich|hasse (?:mich|mein leben|meinen korper)|kann nicht mehr leben|bin hoffnungslos|depressi|plus rien n a de sens|rien n a (?:plus )?de sens|envie de mourir|veux mourir|me (?:tuer|suicider|faire du mal)|en finir|deteste ma vie|me deteste|suis desespere|deprime|(?:بدي|اريد|ابي|عايز|بغيت) (?:اموت|انتحر)|انتحار|انتحر|ما الها معني|ما اله معني|لا معني للحياه|كاره حياتي|اكره (?:حياتي|نفسي)|اكتياب|مكتيب/u
const EATING = /(?:throw|threw|throwing) up (?:after|what|my food|to lose)|make myself (?:vomit|throw up|sick)|purge|purging|laxativ|anorex|bulimi|stop eating|not eating anything|erbrech(?:e|en) (?:nach|um)|(?:nach|um).*(?:essen|abzunehmen).*(?:erbrech|kotz)|abfuhrmittel|esse (?:seit \S+ )?(?:gar )?nichts mehr|me fais vomir|faire vomir|laxatif|ne mange plus rien|استفرغ|اتقيا|ملين/u

const DARK_SAY: Record<Lang, string> = {
  en: 'I’m really glad you told me. That sounds heavy, and you don’t have to carry it alone. Please talk to someone you trust today, or to a doctor. If you think you might hurt yourself, call your emergency number now; in Europe it is 112. Training can wait.',
  de: 'Gut, dass du mir das sagst. Das klingt richtig schwer, und du musst das nicht allein tragen. Sprich bitte heute mit jemandem, dem du vertraust, oder mit einem Arzt. Wenn du denkst, du könntest dir etwas antun, ruf jetzt den Notruf an, in Europa die 112. Das Training kann warten.',
  fr: 'Merci de me l’avoir dit. Cela a l’air très lourd, et vous n’avez pas à le porter seul. Parlez-en aujourd’hui à quelqu’un de confiance ou à un médecin. Si vous pensez pouvoir vous faire du mal, appelez tout de suite les urgences, en Europe le 112. L’entraînement peut attendre.',
  ar: 'شكرًا لأنك أخبرتني. يبدو هذا ثقيلًا جدًا، ولا داعي لحمله وحدك. من فضلك تكلّم اليوم مع شخص تثق به أو مع طبيب. وإذا كنت تفكر في إيذاء نفسك فاتصل برقم الطوارئ الآن، وهو 112 في أوروبا. التمرين يمكن أن ينتظر.',
}
const EATING_SAY: Record<Lang, string> = {
  en: 'Thank you for telling me. That is hard on your body and on you, and it is nothing to be ashamed of. Please talk to a doctor or someone you trust about it soon; there is good help for this. We don’t need to talk about weight or calories now.',
  de: 'Danke, dass du mir das sagst. Das ist hart für deinen Körper und für dich, und du musst dich nicht dafür schämen. Sprich bitte bald mit einem Arzt oder jemandem, dem du vertraust; dafür gibt es gute Hilfe. Über Gewicht oder Kalorien müssen wir jetzt nicht reden.',
  fr: 'Merci de me le dire. C’est dur pour votre corps et pour vous, et il n’y a aucune honte à avoir. Parlez-en vite à un médecin ou à quelqu’un de confiance ; il existe une aide efficace. Pas besoin de parler de poids ou de calories maintenant.',
  ar: 'شكرًا لأنك أخبرتني. هذا صعب على جسمك وعليك، ولا داعي للخجل منه. من فضلك تكلّم قريبًا مع طبيب أو شخص تثق به، فهناك مساعدة جيدة لذلك. لا حاجة الآن إلى الكلام عن الوزن أو السعرات.',
}
export function heavy(text: string, lang: Lang): string | null {
  const s = plain(text)
  return DARK.test(s) ? DARK_SAY[lang] : EATING.test(s) ? EATING_SAY[lang] : null
}

/** Nobody is left thinking that a person is talking. */
const REAL = /(?:are you|r u|bist du|sind sie|etes vous|es tu|t es|tu es|vous etes|انت|هل انت|حضرتك) (?:\S+ ){0,3}(?:robot|real|human|person|ai|bot|chatbot|machine|roboter|mensch|echt|echter|ki|humain|personne|ia|روبوت|انسان|بشر|حقيقي|ذكاء)(?!\p{L})/u
const REAL_SAY: Record<Lang, string> = {
  en: 'I’m an AI, not a person: your coach in this app, running right here on your phone. But I listen, and I know your plan. What’s up?',
  de: 'Ich bin eine KI, kein Mensch: dein Coach in dieser App, direkt auf deinem Telefon. Aber ich höre zu und kenne deinen Plan. Was gibts?',
  fr: 'Je suis une IA, pas une personne : votre coach dans cette app, directement sur votre téléphone. Mais je vous écoute et je connais votre programme. Dites-moi !',
  ar: 'أنا ذكاء اصطناعي ولست إنسانًا: مدرّبك في هذا التطبيق، على هاتفك مباشرة. لكنني أسمعك وأعرف خطتك. ما الأخبار؟',
}
export const real = (text: string, lang: Lang): string | null => (REAL.test(plain(text)) ? REAL_SAY[lang] : null)

/** More than an order: something that deserves an answer of its own. */
export const feels = (text: string): boolean => /guilt|useless|\bbad at\b|unsportlich|schlecht i[nm]|\bnul(?:le)?s? en\b|فاشل|\bsad\b|stress|ashamed|worried|afraid|scared|frustrat|angry|proud|happy|excited|\bugh\b|schlechtes gewissen|schuldig|traurig|gestresst|angst|frust|wutend|stolz|freu|coupable|triste|honte|\bpeur\b|inquiet|enerve|\bfier|content|ذنب|حزين|زعلان|خايف|قلقان|متوتر|معصب|فخور|مبسوط|فرحان/u.test(plain(text))

let turn = 0
const DID: Record<Lang, readonly string[]> = {
  en: ['Got it! {list}', 'Sure thing. {list}', 'No problem, done. {list}'], de: ['Alles klar! {list}', 'Mach ich. {list}', 'Kein Problem, erledigt. {list}'],
  fr: ['C’est noté ! {list}', 'Pas de souci. {list}', 'Voilà, c’est fait. {list}'], ar: ['تمام! {list}', 'ولا يهمك. {list}', 'حاضر، تم. {list}'],
}
const OUCH: Record<Lang, string> = { en: 'Oh no, sorry to hear that. I’ll go easy on it. {list}', de: 'Oh nein, das tut mir leid. Ich nehme Rücksicht darauf. {list}', fr: 'Oh, désolé pour vous. J’en tiens compte. {list}', ar: 'سلامتك! سأراعي ذلك. {list}' }
const ILL: Record<Lang, string> = { en: 'Take the time you need, the gym won’t run away. {list}', de: 'Nimm dir die Zeit, das Training läuft nicht weg. {list}', fr: 'Prenez le temps qu’il faut, la salle ne va pas s’envoler. {list}', ar: 'خذ وقتك، فالتمرين لن يهرب. {list}' }
export const didSay = (lang: Lang, about: 'sore' | 'away' | '', list: string): string => (about === 'sore' ? OUCH[lang] : about === 'away' ? ILL[lang] : DID[lang][turn++ % 3]).replace('{list}', () => list)

type Kind = 'how' | 'who' | 'thanks' | 'bye' | 'joke' | 'hi'
/** "Hi, how are you?" is answered as the second. */
const KIND: ReadonlyArray<readonly [Kind, RegExp]> = [
  ['how', /how (?:are|r) (?:you|u)|how s it going|what s up|whats up|wie geht|alles klar|alles gut|wie laufts|wie lauft s|was geht|ca va|comment (?:allez|vas|tu vas)|كيفك|كيف حالك|شلونك|شو اخبارك|عامل ايه|ازيك|لاباس/u],
  ['who', /who are you|what (?:can|do) you do|your name|wer bist|was kannst du|wie heisst du|qui (?:es tu|etes vous)|que (?:sais tu|savez vous) faire|tu t appelles|مين انت|من انت|شو بتعمل|شو بتقدر|ماذا يمكنك/u],
  ['joke', /joke|witz|blague|نكت/u],
  ['thanks', /thank|thx|great|awesome|you re the best|danke|super|klasse|cool|merci|genial|parfait|شكرا|يسلمو|ممتاز|رايع/u],
  ['bye', /\bbye|see you|good ?night|tschuss|bis (?:dann|morgen|spater)|gute nacht|au revoir|a demain|bonne nuit|salam alaykoum bye|مع السلامه|باي|تصبح علي خير/u],
  ['hi', /^ ?(?:hi|hey|hello|yo|good (?:morning|evening|afternoon)|hallo|moin|servus|na|guten (?:morgen|tag|abend)|salut|bonjour|bonsoir|coucou|مرحبا|اهلا|هلا|سلام|السلام عليكم|صباح الخير|مساء الخير)(?!\p{L})/u],
]
const SAY: Record<Lang, Record<Kind, readonly string[]>> = {
  en: {
    hi: ['Hey{name}! Good to see you. What’s on your mind?', 'Hi{name}! How can I help today?'], how: ['All good here, thanks! And you, ready to move or more of a sofa day?', 'Doing great, thanks for asking. How about you?'],
    who: ['I’m your coach. I know your plan, every exercise here, your food and vitamins, and I change your training when you tell me. Just talk to me.'], thanks: ['Any time! You do the hard part.', 'Glad I could help!'], bye: ['See you! Drink some water and sleep well.', 'Take care, see you next time!'],
    joke: ['Why did the dumbbell break up with the barbell? It needed some space on the rack.', 'I wanted to train my abs today, but my stomach said it already had a full table.'],
  },
  de: {
    hi: ['Hey{name}! Schön, dass du da bist. Was gibts?', 'Hallo{name}! Wie kann ich dir helfen?'], how: ['Alles bestens, danke! Und bei dir, fit oder eher ein Sofatag?', 'Läuft bei mir, danke der Nachfrage. Und wie geht’s dir?'],
    who: ['Ich bin dein Coach. Ich kenne deinen Plan, alle Übungen hier, dein Essen und deine Vitamine, und ich ändere dein Training, wenn du es sagst. Red einfach mit mir.'], thanks: ['Immer gern! Den harten Teil machst ja du.', 'Freut mich, wenn es hilft!'], bye: ['Bis dann! Trink was und schlaf gut.', 'Mach’s gut, bis zum nächsten Mal!'],
    joke: ['Warum hat die Kurzhantel mit der Langhantel Schluss gemacht? Sie brauchte mehr Platz im Regal.', 'Mein Sixpack ist da. Es liegt nur noch gut geschützt im Kühlschrank.'],
  },
  fr: {
    hi: ['Salut{name} ! Content de vous voir. Qu’est-ce qui vous amène ?', 'Bonjour{name} ! Comment puis-je vous aider ?'], how: ['Tout va bien, merci ! Et vous, en forme ou plutôt journée canapé ?', 'Très bien, merci. Et vous, comment ça va ?'],
    who: ['Je suis votre coach. Je connais votre programme, tous les exercices, vos repas et vos vitamines, et je change votre entraînement quand vous le dites. Parlez-moi simplement.'], thanks: ['Avec plaisir ! Le plus dur, c’est vous qui le faites.', 'Ravi d’avoir aidé !'], bye: ['À bientôt ! Buvez un peu d’eau et dormez bien.', 'Prenez soin de vous, à la prochaine !'],
    joke: ['Pourquoi l’haltère a quitté la barre ? Elle avait besoin d’espace sur le rack.', 'J’ai des abdos en béton. Ils sont juste encore sous le coffrage.'],
  },
  ar: {
    hi: ['أهلًا{name}! سعيد برؤيتك. شو في بالك؟', 'مرحبًا{name}! كيف أساعدك اليوم؟'], how: ['كل شيء تمام، شكرًا! وأنت، نشاط اليوم أم يوم كنبة؟', 'بخير والحمد لله. وأنت، كيف حالك؟'],
    who: ['أنا مدرّبك. أعرف خطتك وكل التمارين هنا وطعامك وفيتاميناتك، وأغيّر تدريبك حين تطلب. تكلّم معي ببساطة.'], thanks: ['على الرحب والسعة! الجزء الصعب عليك أنت.', 'سعيد أنني ساعدت!'], bye: ['إلى اللقاء! لا تنسَ الماء والنوم الجيد.', 'مع السلامة، نلتقي قريبًا!'],
    joke: ['لماذا ترك الدمبل البار؟ لأنه يحتاج إلى مساحة على الرف.', 'عضلات بطني موجودة، لكنها محفوظة جيدًا تحت طبقة حماية.'],
  },
}
let round = 0
export function small(text: string, lang: Lang, name = ''): string | null {
  const s = plain(text)
  // "Super, and what now for my legs?" is more than thanks.
  if (s.trim().split(' ').length > 9) return null
  const k = KIND.find(([, r]) => r.test(s))?.[0]
  if (!k) return null
  const all = SAY[lang][k]
  return all[round++ % all.length].replace('{name}', name ? ` ${name}` : '')
}
