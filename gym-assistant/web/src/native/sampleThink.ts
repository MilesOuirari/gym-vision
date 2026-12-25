/** The bigger language model in a normal browser: a download that takes seconds, and lines for the questions the screen suggests. */
import type { ThinkEvent, ThinkFilesEvent } from '../contracts/bridge'
import type { ThinkLink } from './bridge'

const SIZE = 2_841_481_184
/** What Gemma really wrote for them; the question stands at the start of the text. */
const LINES: ReadonlyArray<[RegExp, string]> = [
  [/lat pulldown|Latzug|tirage vertical|السحب العالي/, 'howto exercise=lat pulldown'], [/knee|Knie|genou|ركبتي/, 'find muscle=legs spare=knee'], [/creatin|Kreatin|créatine|كرياتين/, 'substance creatine'], [/protein|Eiweiß|protéines|البروتين/, 'topic protein'],
  [/eat|essen|mange|آكل/, 'mine food'], [/pull-up|Klimmzug|traction|العقلة/, 'easier exercise=pull up'], [/20/, 'do minutes 20'], [/today|heute|aujourd|اليوم/, 'mine today'],
]
/** Talk that Gemma wrote for sentences like these. */
const SAID: ReadonlyArray<[RegExp, string]> = [
  [/lat pulldown/i, 'Focus on pulling with your elbows and squeezing your shoulder blades together. Don’t let your body swing; keep that core tight!'],
  [/plan/i, 'Your plan looks solid for a whole body session. Starting with the barbell squat is a great way to hit the big lifts early. Just make sure you focus on good form on those first few sets.'],
  [/schlafen|schläft/i, 'Das ist echt ärgerlich, wenn man nachts nicht schlafen kann. Versuche mal, eine entspannende Routine vor dem Schlafengehen einzuhalten, vielleicht ein Buch lesen oder etwas Beruhigendes.'],
  [/[äöüß]|\b(ich|was|und|hab|wie)\b/i, 'Du könntest dir ein großes Hähnchenbrustfilet mit viel Reis und Gemüse machen. Das passt gut zu deinen Kalorien und Proteinen.'],
  [/[\u0600-\u06ff]/, 'أنا أفهم إنك جعان، بس بما إنك محتاج بروتين، ممكن تاكل صدر دجاج أو سمك مع كمية كربوهيدرات معقولة. ركز على وجبة متوازنة عشان تستفيد من التمرين.'],
  [/\b(je|vous|pourquoi|que|mal)\b/i, 'Vous avez mal aux jambes parce que c’est normal après un effort intense, surtout avec des exercices comme le squat. Essayez de vous étirer doucement et de boire beaucoup d’eau.'],
  [/./, 'Ugh, I hear you. Dealing with a boss can be the worst. Try to focus on your training and ignore the noise when you can.'],
]
let files: ThinkFilesEvent = { type: 'think_files', state: 'none', have: 0, size: SIZE, missing: 0, trouble: '', metered: false }
/** Lab only: `#/ask` can be looked at in any state through window.__think. */
let hold = ''
const setSample = (part: Partial<ThinkFilesEvent>, stay = ''): void => { files = { ...files, ...part }; hold = stay }
if (typeof window !== 'undefined' && import.meta.env.DEV) (window as unknown as { __think: typeof setSample }).__think = setSample

export const sampleState = (): ThinkFilesEvent['state'] => files.state

export function sampleThink(listener: (e: ThinkEvent) => void): ThinkLink {
  let timers: number[] = []
  let loading = 0
  let waking: number[] = []
  const later = (ms: number, f: () => void): void => { timers.push(window.setTimeout(f, ms)) }
  const stop = (): void => { timers.forEach((t) => window.clearTimeout(t)); timers = [] }
  const tell = (): void => listener({ ...files })
  return {
    files: () => files,
    get: () => {
      window.clearInterval(loading)
      files = { ...files, state: 'loading', trouble: '' }; tell()
      loading = window.setInterval(() => {
        const have = Math.min(SIZE, files.have + SIZE / 60)
        files = { ...files, have, state: have < SIZE ? 'loading' : 'ready' }
        if (have >= SIZE) window.clearInterval(loading)
        tell()
      }, 120)
    },
    pause: () => { window.clearInterval(loading); files = { ...files, state: 'paused' }; tell() },
    remove: () => { window.clearInterval(loading); files = { ...files, state: 'none', have: 0 }; tell() },
    open: () => {
      const wake = (ms: number, f: () => void): void => { waking.push(window.setTimeout(f, ms)) }
      if (hold === 'failed') { wake(300, () => listener({ type: 'think', state: 'failed', part: 0 })); return }
      wake(hold ? 0 : 500, () => listener({ type: 'think', state: 'learning', part: hold ? 0.43 : 0 }))
      if (hold) return
      for (let i = 1; i < 10; i++) wake(500 + i * 90, () => listener({ type: 'think', state: 'learning', part: i / 10 }))
      wake(1500, () => listener({ type: 'think', state: 'ready', part: 1 }))
    },
    ask: (id, _slot, text, grammar) => {
      stop()
      if (!grammar) {
        const words = (SAID.find(([r]) => r.test(text.split('\n').at(-2) ?? ''))?.[1] ?? SAID[SAID.length - 1][1]).split(' ')
        words.forEach((_, i) => later(700 + i * 60, () => listener({ type: 'think_text', id, text: words.slice(0, i + 1).join(' ') })))
        later(800 + words.length * 60, () => listener({ type: 'think_done', id, text: words.join(' '), first: 700, ms: 800 + words.length * 60 }))
        return
      }
      const said = LINES.find(([r]) => r.test(text))?.[1] ?? 'other'
      later(600, () => listener({ type: 'think_done', id, text: said, first: 550, ms: 600 }))
    },
    stop,
    close: () => { stop(); waking.forEach((t) => window.clearTimeout(t)); waking = [] },
  }
}
