/** The live voice in a normal browser: a download that takes seconds and a scripted conversation, without sound. */
import type { LiveEvent, LiveFilesEvent, LiveState } from '../contracts/bridge'
import type { LiveLink } from './bridge'

const SIZE = 1_229_167_392
const ASKED = ['What are we doing today?', 'I only have twenty minutes.', 'How low should I go in a squat?', 'My chest feels tight and I am dizzy.']
const ANSWERS: ReadonlyArray<[RegExp, string]> = [
  [/doing today/, 'Today is all about your legs and hips. We start with squats, nice and slow.'],
  [/minutes/, 'No problem, I made it shorter. Twenty minutes, straight to the squats.'],
  [/low/, 'Go as low as your heels stay on the floor and your back stays long. Your thighs do the work on the way up.'],
]
let files: LiveFilesEvent = { type: 'live_files', state: 'none', have: 0, size: SIZE, missing: 0, trouble: '', metered: false }
/** Lab only: `#/live` can be looked at in any state through window.__live. */
export const setSampleLive = (part: Partial<LiveFilesEvent>): void => { files = { ...files, ...part } }
if (typeof window !== 'undefined' && import.meta.env.DEV) (window as unknown as { __live: typeof setSampleLive }).__live = setSampleLive

export function sampleLive(listener: (e: LiveEvent) => void): LiveLink {
  let timers: number[] = []
  let state: LiveState = 'closed'
  let turn = 0
  let asked = 0
  let loading = 0
  const later = (ms: number, f: () => void): void => { timers.push(window.setTimeout(f, ms)) }
  const stop = (): void => { timers.forEach((t) => window.clearTimeout(t)); timers = [] }
  const become = (s: LiveState): void => { state = s; listener({ type: 'live', state: s, turn }) }
  const levels = window.setInterval(() => {
    const t = performance.now() / 1000
    const speech = Math.max(0, Math.sin(t * 9) * 0.5 + Math.sin(t * 23) * 0.3 + 0.35) * (0.6 + 0.4 * Math.sin(t * 1.7))
    if (state !== 'closed' && state !== 'loading') listener({ type: 'live_level', mic: state === 'hearing' ? speech * 0.16 : 0.002, voice: state === 'speaking' ? speech * 0.2 : 0 })
  }, 60)
  const tell = (): void => listener({ ...files })
  const listen = (): void => {
    become('listening')
    later(3600, () => {
      turn++; become('hearing')
      later(1900, () => { become('thinking'); listener({ type: 'live_heard', turn, text: ASKED[asked++ % ASKED.length] }) })
    })
  }
  const speak = (text: string): void => {
    become('thinking')
    const words = text.split(' ')
    later(600, () => become('speaking'))
    words.forEach((_, i) => later(620 + i * 190, () => listener({ type: 'live_said', turn, text: words.slice(0, i + 1).join(' ') })))
    later(1100 + words.length * 260, () => { listener({ type: 'live_pace', first: 640, pace: 1.6 }); listen() })
  }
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
    open: () => { stop(); turn = 0; become('loading'); later(1400, listen) },
    reply: () => { const last = ASKED[(asked - 1 + ASKED.length) % ASKED.length]; speak(ANSWERS.find(([r]) => r.test(last))?.[1] ?? 'Tell me more.') },
    say: (_, text) => { stop(); speak(text) },
    skip: () => { stop(); listen() },
    tap: () => { if (state === 'speaking') { stop(); listen() } },
    hangUp: () => { stop(); if (state !== 'closed') become('closed') },
    close: () => { stop(); window.clearInterval(levels); window.clearInterval(loading); state = 'closed' },
  }
}
