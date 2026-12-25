/**
 * Gemma for the whole app: one model, opened when a screen wants it and kept a little longer, so
 * that looking at an exercise and coming back does not load it again.
 */
import { useSyncExternalStore } from 'react'
import type { ThinkEvent, ThinkFilesEvent, ThinkState } from '../contracts/bridge'
import { bridge, type ThinkLink } from '../native/bridge'
import type { Engine } from './coach'
import { LEARN_QUERY } from './prompt'
import { LEARN_TALK } from './talk'

export interface Thinking { files: ThinkFilesEvent; state: ThinkState; part: number }

const KEEP_MS = 45_000
let link: ThinkLink | null = null
let now: Thinking | null = null
let wanted = 0
let leaving = 0
let last = 0
let open: { id: number; send: () => void; text?: (soFar: string) => void; done: (text: string) => void } | null = null
const listeners = new Set<() => void>()

const become = (part: Partial<Thinking>): void => { now = { ...now!, ...part }; listeners.forEach((f) => f()) }
const giveUp = (): void => { const o = open; open = null; o?.done('') }
const visible = (): boolean => typeof document === 'undefined' || document.visibilityState !== 'hidden'

function onEvent(e: ThinkEvent): void {
  switch (e.type) {
    case 'think_files': become({ files: e }); if (e.state === 'ready') start(); break
    case 'think':
      if (e.state === 'closed' || e.state === 'failed') giveUp()
      become({ state: e.state, part: e.part })
      // Asked while it was still waking up.
      if (e.state === 'ready') open?.send()
      // The app was out of sight and is back.
      if (e.state === 'closed') start()
      break
    case 'think_text': if (open?.id === e.id) open.text?.(e.text); break
    case 'think_done': if (open?.id === e.id) { const o = open; open = null; o.done(e.text) } break
  }
}

function init(): void {
  if (link) return
  link = bridge.think(onEvent)
  now = { files: link.files(), state: 'closed', part: 0 }
  document.addEventListener('visibilitychange', () => { if (visible()) start() })
}

/** Loads the model if somebody wants it, it is on the phone and not open yet. */
function start(): void {
  if (!link || !now || !wanted || now.state !== 'closed' || now.files.state !== 'ready' || !visible()) return
  become({ state: 'loading', part: 0 })
  link.open([LEARN_QUERY, LEARN_TALK])
}

export const thinker = {
  /** Returns what lets go of it again. */
  want(): () => void {
    init()
    window.clearTimeout(leaving)
    wanted++
    become({ files: link!.files() })
    start()
    return () => {
      wanted--
      if (wanted > 0) return
      giveUp()
      link?.stop()
      leaving = window.setTimeout(() => { if (!wanted && now?.state !== 'closed') { become({ state: 'closed' }); link?.close() } }, KEEP_MS)
    }
  },
  /** Only what is on the phone, without waking the model. */
  look(): void { init(); become({ files: link!.files() }) },
  get(title: string): void { link?.get(title) },
  pause(): void { link?.pause() },
  remove(): void { giveUp(); become({ state: 'closed', files: { ...now!.files, state: 'none', have: 0 } }); link?.remove() },
  /** Again, after it failed. */
  again(): void { if (now?.state === 'failed') { become({ state: 'closed' }); start() } },
  /** Breaks off the answer that is being written. */
  stop(): void { giveUp(); link?.stop() },
}

export const engine: Engine = {
  ask: (slot, text, grammar, most, onText) => new Promise((done) => {
    giveUp()
    if (!link || !now || now.state === 'failed') { done(''); return }
    const id = ++last
    open = { id, done, text: onText, send: () => link?.ask(id, slot, text, grammar, most) }
    if (now.state === 'ready') open.send()
  }),
}

/** To talk with, if it is on the phone. */
export const talker = (): Engine | null => (now?.files.state === 'ready' && now.state !== 'failed' && now.state !== 'closed' ? engine : null)

export function useThinker(): Thinking | null {
  return useSyncExternalStore((f) => { listeners.add(f); return () => listeners.delete(f) }, () => now)
}
