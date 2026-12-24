/** The coach in a normal browser: silent, with a sentence that is "heard" a moment after asking. No language model. */
import type { CoachEvent } from '../contracts/bridge'
import type { Lang } from '../contracts/catalogue'
import type { CoachLink } from './bridge'

const HEARD: Record<Lang, string> = {
  en: 'my knee hurts, give me something else',
  de: 'mein Knie tut weh, gib mir was anderes',
  fr: "j'ai mal au genou, donne-moi autre chose",
  ar: 'ركبتي تؤلمني أعطني جهازا آخر',
}

export function sampleCoach(listener: (e: CoachEvent) => void): CoachLink {
  let timers: number[] = []
  const later = (ms: number, e: CoachEvent): void => { timers.push(window.setTimeout(() => listener(e), ms)) }
  const stop = (): void => { timers.forEach((t) => window.clearTimeout(t)); timers = [] }
  return {
    say: (text) => { stop(); later(900 + text.length * 55, { type: 'spoke' }) },
    hush: stop,
    hasModel: false,
    ask: () => {},
    mic: 'device',
    listen: (lang) => {
      stop()
      listener({ type: 'mic', state: 'listening' })
      const words = HEARD[lang].split(' ')
      words.forEach((_, i) => later(700 + i * 160, { type: 'heard', text: words.slice(0, i + 1).join(' '), final: false }))
      later(900 + words.length * 160, { type: 'heard', text: HEARD[lang], final: true })
    },
    stopListening: stop,
    close: stop,
  }
}
